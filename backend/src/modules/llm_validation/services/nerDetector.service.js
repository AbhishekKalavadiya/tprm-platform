/**
 * =============================================================================
 * Local NER Detector Service (LLM Validation Module)
 * =============================================================================
 *
 * Detects PERSON, ORG, and PLACE entities using:
 *   1. compromise.js (JavaScript NLP library — runs in-process, no external API)
 *   2. SOC-specific dictionaries (auditor firms, cloud providers, signatory titles)
 *   3. Signatory context patterns (names near "Prepared by", "Signed by", etc.)
 *   4. Title-prefixed person names ("Dr. John Smith", "CEO Jane Doe")
 *
 * This replaces the Gemini NER pass (Pass C). ZERO text is sent to any external
 * service. All detection happens locally in Node.js.
 *
 * NOTE: Currently designed for SOC reports. In future, this will support
 * uploading any document type (ISO 27001, PCI DSS, custom policies, etc.)
 */

const nlp = require('compromise');
const {
    AUDITOR_FIRMS,
    CLOUD_PROVIDERS,
    SIGNATORY_CONTEXT_PATTERNS,
    CONTEXTUAL_IDENTITY_PHRASES
} = require('../utils/socDictionary');
const { SORTED_PRODUCTS } = require('../utils/productDictionary');
const { patterns } = require('../utils/regexPatterns');

class NerDetectorService {
    constructor() {
        // Build sorted arrays for longest-first matching
        this._auditorList = [...AUDITOR_FIRMS].sort((a, b) => b.length - a.length);
        this._cloudList = [...CLOUD_PROVIDERS].sort((a, b) => b.length - a.length);
        this._productList = SORTED_PRODUCTS;
        this._contextualPhrases = [...CONTEXTUAL_IDENTITY_PHRASES].sort((a, b) => b.phrase.length - a.phrase.length);
    }

    /**
     * Run all local NER detection on a text block.
     * @param {string} text - The text to analyze (already partially masked by deny-list + regex)
     * @returns {{ entities: Detection[] }}
     *   Detection = { entityType, value, start, end, confidence, source }
     */
    detect(text) {
        if (!text || text.length < 5) return { entities: [] };

        const entities = [];

        // Layer 1: compromise.js NER
        entities.push(...this._compromiseNer(text));

        // Layer 2: Dictionary matching (auditor firms, cloud providers)
        entities.push(...this._dictionaryMatch(text));

        // Layer 2b: Product/trademark matching
        entities.push(...this._productMatch(text));

        // Layer 3: Signatory context patterns
        entities.push(...this._signatoryContextDetect(text));

        // Layer 4: Title-prefixed person names (regex)
        entities.push(...this._titlePrefixedNames(text));

        // Layer 5: Contextual identity phrases (HQ addresses, stock tickers, taglines)
        entities.push(...this._contextualPhraseMatch(text));

        return { entities };
    }

    // =========================================================================
    // Layer 1: compromise.js NER
    // =========================================================================

    _compromiseNer(text) {
        const entities = [];
        const doc = nlp(text);

        // Extract people
        const people = doc.people().out('array');
        for (const name of people) {
            if (this._isPlaceholder(name)) continue;
            const idx = text.indexOf(name);
            if (idx === -1) continue;
            entities.push({
                entityType: 'PERSON',
                value: name,
                start: idx,
                end: idx + name.length,
                confidence: 0.80,
                source: 'compromise_ner'
            });
        }

        // Extract organizations
        const orgs = doc.organizations().out('array');
        for (const org of orgs) {
            if (this._isPlaceholder(org)) continue;
            const idx = text.indexOf(org);
            if (idx === -1) continue;
            entities.push({
                entityType: 'ORG',
                value: org,
                start: idx,
                end: idx + org.length,
                confidence: 0.75,
                source: 'compromise_ner'
            });
        }

        // Extract places (GPE/LOC)
        const places = doc.places().out('array');
        for (const place of places) {
            if (this._isPlaceholder(place)) continue;
            const idx = text.indexOf(place);
            if (idx === -1) continue;
            entities.push({
                entityType: 'LOCATION',
                value: place,
                start: idx,
                end: idx + place.length,
                confidence: 0.70,
                source: 'compromise_ner'
            });
        }

        return entities;
    }

    // =========================================================================
    // Layer 2: Dictionary matching
    // =========================================================================

    _dictionaryMatch(text) {
        const entities = [];

        // Auditor firms
        for (const firm of this._auditorList) {
            const escaped = firm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(`\\b${escaped}\\b`, 'gi');
            let match;
            while ((match = re.exec(text)) !== null) {
                if (this._isPlaceholder(match[0])) continue;
                entities.push({
                    entityType: 'AUDITOR',
                    value: match[0],
                    start: match.index,
                    end: match.index + match[0].length,
                    confidence: 0.95,
                    source: 'dictionary'
                });
            }
        }

        // Cloud providers
        for (const provider of this._cloudList) {
            const escaped = provider.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(`\\b${escaped}\\b`, 'gi');
            let match;
            while ((match = re.exec(text)) !== null) {
                if (this._isPlaceholder(match[0])) continue;
                entities.push({
                    entityType: 'ORG',
                    value: match[0],
                    start: match.index,
                    end: match.index + match[0].length,
                    confidence: 0.95,
                    source: 'dictionary'
                });
            }
        }

        return entities;
    }

    // =========================================================================
    // Layer 2b: Product / trademark matching
    // =========================================================================

    _productMatch(text) {
        const entities = [];

        // Products are sorted longest-first to prevent sub-string shadowing
        for (const { product } of this._productList) {
            const escaped = product.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(`\\b${escaped}\\b`, 'gi');
            let match;
            while ((match = re.exec(text)) !== null) {
                if (this._isPlaceholder(match[0])) continue;
                entities.push({
                    entityType: 'PRODUCT',
                    value: match[0],
                    start: match.index,
                    end: match.index + match[0].length,
                    confidence: 0.95,
                    source: 'dictionary'
                });
            }
        }

        return entities;
    }

    // =========================================================================
    // Layer 3: Signatory context patterns
    // =========================================================================

    _signatoryContextDetect(text) {
        const entities = [];

        for (const pattern of SIGNATORY_CONTEXT_PATTERNS) {
            // Clone the regex to avoid stale lastIndex
            const re = new RegExp(pattern.source, pattern.flags);
            let match;
            while ((match = re.exec(text)) !== null) {
                const captured = (match[1] || '').trim();
                if (!captured || captured.length < 3 || captured.length > 80) continue;
                if (this._isPlaceholder(captured)) continue;

                // Validate it looks like a name or company (starts with uppercase)
                if (!/^[A-Z]/.test(captured)) continue;

                const idx = text.indexOf(captured, match.index);
                if (idx === -1) continue;

                entities.push({
                    entityType: 'PERSON',
                    value: captured,
                    start: idx,
                    end: idx + captured.length,
                    confidence: 0.85,
                    source: 'dictionary'
                });
            }
        }

        return entities;
    }

    // =========================================================================
    // Layer 4: Title-prefixed person names
    // =========================================================================

    _titlePrefixedNames(text) {
        const entities = [];
        const re = patterns.PERSON_TITLE;
        let match;

        while ((match = re.exec(text)) !== null) {
            const name = match[1];
            if (!name || this._isPlaceholder(name)) continue;
            const nameStart = text.indexOf(name, match.index);
            if (nameStart === -1) continue;

            entities.push({
                entityType: 'PERSON',
                value: name,
                start: nameStart,
                end: nameStart + name.length,
                confidence: 0.90,
                source: 'compromise_ner'
            });
        }

        return entities;
    }

    // =========================================================================
    // Layer 5: Contextual identity phrase matching
    // =========================================================================

    _contextualPhraseMatch(text) {
        const entities = [];

        // Phrases are sorted longest-first to prevent sub-string shadowing
        for (const entry of this._contextualPhrases) {
            const escaped = entry.phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(`\\b${escaped}\\b`, 'gi');
            let match;
            while ((match = re.exec(text)) !== null) {
                if (this._isPlaceholder(match[0])) continue;
                entities.push({
                    entityType: entry.type,
                    value: match[0],
                    start: match.index,
                    end: match.index + match[0].length,
                    confidence: 0.90,
                    source: 'dictionary'
                });
            }
        }

        return entities;
    }

    // =========================================================================
    // Helpers
    // =========================================================================

    /** Check if a detected value is already a placeholder token like [VENDOR_NAME] */
    _isPlaceholder(value) {
        return /^\[[A-Z_]+(?:_\d+)?\]$/.test(value.trim());
    }
}

module.exports = NerDetectorService;
