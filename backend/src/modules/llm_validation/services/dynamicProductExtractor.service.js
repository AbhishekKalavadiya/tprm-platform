/**
 * =============================================================================
 * Dynamic Product Extractor (Pass D.5)
 * =============================================================================
 *
 * Scans already-masked SOC text for product/service names that survived
 * the static dictionary (Pass C) and earlier passes. Uses heuristic
 * pattern matching + frequency filtering + context exclusion to detect
 * vendor-specific product names without a static lookup table.
 *
 * Runs AFTER Passes A-D (text is already partially masked) and BEFORE
 * Pass E (verification sweep).
 *
 * Detection heuristics:
 *   1. PascalCase / CamelCase names (CloudFront, DynamoDB)
 *   2. ALL-CAPS acronyms 2-6 chars (EC2, RDS, VPC)
 *   3. Capitalized terms near infrastructure context
 *   4. Terms with trademark symbols or version numbers
 *
 * Filtering:
 *   1. Generic allowlist (~150 standard tech/compliance terms)
 *   2. Frequency threshold (3+ occurrences)
 *   3. Context-based exclusion (>50% in standard-tech context → skip)
 */

const { GENERIC_ALLOWLIST, TECH_CONTEXT_WORDS } = require('../utils/genericAllowlist');

// Regex patterns for product-like terms
const PASCAL_CASE_RE = /\b[A-Z][a-z]+(?:[A-Z][a-z0-9]*)+\b/g;
const ALL_CAPS_RE = /\b[A-Z][A-Z0-9]{1,5}\b/g;
const TRADEMARK_RE = /\b[A-Z][A-Za-z0-9]+(?:\s+v?\d+(?:\.\d+)*|\s*[™®©])/g;

// Infrastructure context words for proximity detection
const INFRA_CONTEXT_WORDS = [
    'instance', 'instances', 'service', 'services', 'deployed', 'deploy',
    'hosted', 'hosting', 'infrastructure', 'cluster', 'clusters',
    'bucket', 'buckets', 'environment', 'environments', 'platform',
    'solution', 'solutions', 'powered by', 'integrated with',
    'running on', 'managed by', 'provisioned', 'configured',
    'workload', 'workloads', 'resource', 'resources', 'node', 'nodes',
    'container', 'containers', 'serverless', 'cloud-based',
    'region', 'regions', 'zone', 'zones', 'tier',
];

class DynamicProductExtractor {
    constructor(options = {}) {
        this._minFrequency = options.minFrequency || 3;
        this._contextWindow = options.contextWindow || 200;
        this._techContextRatio = options.techContextRatio || 0.5;
    }

    /**
     * Extract product candidates from masked text.
     *
     * @param {string} text - Already-masked text (after Passes A-D)
     * @param {object} options
     * @param {number} options.existingProductCount - Number of products already masked by Pass C
     * @returns {{ maskedText: string, products: { term: string, count: number }[], detections: object[] }}
     */
    extract(text, options = {}) {
        const existingProductCount = options.existingProductCount || 0;

        // Step 1: Collect all candidates from heuristic patterns
        const candidateMap = new Map(); // term → Set of positions

        this._scanPascalCase(text, candidateMap);
        this._scanAllCaps(text, candidateMap);
        this._scanTrademark(text, candidateMap);
        this._scanInfraContext(text, candidateMap);

        // Step 2: Filter
        const filtered = this._filter(text, candidateMap);

        // Step 3: Apply masking (longest-first to prevent substring shadowing)
        const sorted = [...filtered].sort((a, b) => b.term.length - a.term.length);

        let maskedText = text;
        const detections = [];
        let productCounter = existingProductCount;

        for (const { term } of sorted) {
            productCounter++;
            const placeholder = `[PRODUCT_${productCounter}]`;
            const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(`(?<!\\[)\\b${escaped}\\b(?![A-Z0-9_]*\\])`, 'g');

            let match;
            const positions = [];
            // Collect positions first, then replace (to avoid offset issues)
            while ((match = re.exec(maskedText)) !== null) {
                positions.push(match.index);
            }

            if (positions.length > 0) {
                maskedText = maskedText.replace(re, placeholder);
                detections.push({
                    blockIndex: null,
                    entityType: 'PRODUCT',
                    detectedText: term,
                    tokenValue: placeholder,
                    startIndex: null,
                    endIndex: null,
                    confidence: 0.85,
                    detectorSource: 'dynamic_product_extractor'
                });
            }
        }

        return {
            maskedText,
            products: sorted.map(s => ({ term: s.term, count: s.count })),
            detections
        };
    }

    // =========================================================================
    // Pattern scanners
    // =========================================================================

    _scanPascalCase(text, candidateMap) {
        // Strip out placeholder tokens before scanning
        const cleanText = text.replace(/\[[A-Z_0-9]+\]/g, '   ');
        let match;
        const re = new RegExp(PASCAL_CASE_RE.source, 'g');
        while ((match = re.exec(cleanText)) !== null) {
            this._addCandidate(candidateMap, match[0], match.index);
        }
    }

    _scanAllCaps(text, candidateMap) {
        const cleanText = text.replace(/\[[A-Z_0-9]+\]/g, '   ');
        let match;
        const re = new RegExp(ALL_CAPS_RE.source, 'g');
        while ((match = re.exec(cleanText)) !== null) {
            this._addCandidate(candidateMap, match[0], match.index);
        }
    }

    _scanTrademark(text, candidateMap) {
        const cleanText = text.replace(/\[[A-Z_0-9]+\]/g, '   ');
        let match;
        const re = new RegExp(TRADEMARK_RE.source, 'g');
        while ((match = re.exec(cleanText)) !== null) {
            const term = match[0].replace(/[™®©]/g, '').trim();
            if (term.length >= 2) {
                this._addCandidate(candidateMap, term, match.index);
            }
        }
    }

    _scanInfraContext(text, candidateMap) {
        const cleanText = text.replace(/\[[A-Z_0-9]+\]/g, '   ');
        const lowerText = cleanText.toLowerCase();

        // Find positions of infrastructure context words
        const contextPositions = [];
        for (const word of INFRA_CONTEXT_WORDS) {
            let idx = lowerText.indexOf(word);
            while (idx !== -1) {
                contextPositions.push({ start: idx, end: idx + word.length });
                idx = lowerText.indexOf(word, idx + 1);
            }
        }

        if (contextPositions.length === 0) return;

        // Find capitalized words near infrastructure context
        const capitalizedRe = /\b[A-Z][a-zA-Z0-9]{2,}\b/g;
        let match;
        while ((match = capitalizedRe.exec(cleanText)) !== null) {
            const pos = match.index;
            const nearContext = contextPositions.some(cp =>
                Math.abs(pos - cp.start) <= this._contextWindow ||
                Math.abs(pos - cp.end) <= this._contextWindow
            );
            if (nearContext) {
                this._addCandidate(candidateMap, match[0], pos);
            }
        }
    }

    _addCandidate(map, term, position) {
        if (!map.has(term)) {
            map.set(term, new Set());
        }
        map.get(term).add(position);
    }

    // =========================================================================
    // Filtering
    // =========================================================================

    _filter(text, candidateMap) {
        const results = [];
        const lowerText = text.toLowerCase();

        for (const [term, positions] of candidateMap.entries()) {
            // Filter 1: Skip allowlisted terms
            if (GENERIC_ALLOWLIST.has(term) || GENERIC_ALLOWLIST.has(term.toUpperCase())) {
                continue;
            }

            // Filter 2: Frequency threshold
            const count = positions.size;
            if (count < this._minFrequency) {
                continue;
            }

            // Filter 3: Context-based exclusion
            // If >50% of occurrences appear near tech-context words, skip
            let techContextCount = 0;
            for (const pos of positions) {
                if (this._isInTechContext(lowerText, pos, term.length)) {
                    techContextCount++;
                }
            }
            if (techContextCount / count > this._techContextRatio) {
                continue;
            }

            // Filter 4: Skip very short terms (1-2 chars) — too ambiguous
            if (term.length < 2) continue;

            // Filter 5: Skip pure numbers
            if (/^\d+$/.test(term)) continue;

            // Filter 6: Skip common English words that happen to be capitalized
            if (COMMON_WORDS.has(term.toLowerCase())) continue;

            results.push({ term, count, positions: [...positions] });
        }

        return results;
    }

    /**
     * Check if a position is near tech-context words.
     */
    _isInTechContext(lowerText, position, termLength) {
        const windowStart = Math.max(0, position - 100);
        const windowEnd = Math.min(lowerText.length, position + termLength + 100);
        const window = lowerText.substring(windowStart, windowEnd);

        return TECH_CONTEXT_WORDS.some(ctx => window.includes(ctx));
    }
}

// Common English words that may appear capitalized at sentence starts
// but are not product names
const COMMON_WORDS = new Set([
    'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'had',
    'her', 'was', 'one', 'our', 'out', 'has', 'his', 'how', 'its', 'may',
    'new', 'now', 'old', 'see', 'way', 'who', 'did', 'get', 'let', 'say',
    'she', 'too', 'use', 'when', 'where', 'which', 'while', 'with', 'will',
    'this', 'that', 'than', 'then', 'them', 'they', 'these', 'those',
    'each', 'every', 'both', 'some', 'such', 'into', 'over', 'after',
    'before', 'between', 'through', 'during', 'above', 'below',
    'also', 'been', 'being', 'does', 'done', 'from', 'have', 'here',
    'just', 'like', 'made', 'make', 'more', 'most', 'much', 'must',
    'need', 'only', 'other', 'same', 'should', 'still', 'very', 'well',
    'what', 'would', 'could', 'about', 'their', 'there', 'first',
    'based', 'upon', 'under', 'since', 'within', 'without',
    'company', 'organization', 'management', 'system', 'systems',
    'control', 'controls', 'process', 'processes', 'policy', 'policies',
    'data', 'information', 'security', 'access', 'review', 'report',
    'audit', 'risk', 'test', 'testing', 'change', 'changes', 'user',
    'users', 'service', 'services', 'network', 'application', 'server',
    'database', 'backup', 'monitor', 'monitoring', 'incident', 'response',
    'employee', 'employees', 'vendor', 'vendors', 'customer', 'customers',
    'entity', 'period', 'date', 'year', 'annual', 'quarterly', 'monthly',
    'section', 'description', 'criteria', 'objective', 'activity',
    'procedure', 'procedures', 'requirement', 'requirements',
    'environment', 'production', 'development', 'staging',
    'internal', 'external', 'physical', 'logical', 'administrative',
    'encryption', 'firewall', 'authentication', 'authorization',
    'configuration', 'deployment', 'integration', 'implementation',
    'assessment', 'evaluation', 'compliance', 'governance',
    'availability', 'confidentiality', 'integrity', 'privacy',
    'operating', 'effectiveness', 'design', 'suitable',
    'assertion', 'opinion', 'examination', 'engagement',
    'note', 'notes', 'table', 'figure', 'appendix', 'exhibit',
    'january', 'february', 'march', 'april', 'june', 'july',
    'august', 'september', 'october', 'november', 'december',
    'monday', 'tuesday', 'wednesday', 'thursday', 'friday',
    'saturday', 'sunday',
]);

module.exports = DynamicProductExtractor;
