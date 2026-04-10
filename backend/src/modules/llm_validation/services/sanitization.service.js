/**
 * =============================================================================
 * Sanitization Service (LLM Validation Module)
 * =============================================================================
 *
 * 5-pass PII/PHI sanitization pipeline:
 *   Pass A — Known deny-list masking (vendor name, contacts, aliases)
 *   Pass B — Regex PII masking (email, phone, SSN, CC, IP, URL, domain, address)
 *   Pass C — Gemini NER discovery (catches unknown ORG/PERSON names)
 *   Pass D — Dynamic re-masking of NER-discovered entities (folded into Pass C)
 *   Pass E — Verification sweep + confidence scoring
 *
 * Single user-facing operation. All 5 passes run server-side in one call.
 */

const { patterns, luhnCheck } = require('../utils/regexPatterns');

class SanitizationService {
    /**
     * @param {object|null} llmProvider - Provider with extractEntities(text) method; null to skip Pass C
     * @param {object} config - Override config values
     */
    constructor(llmProvider = null, config = {}) {
        this.llmProvider = llmProvider;
        this.config = {
            minConfidenceAutoApprove: Number(process.env.LLM_VALIDATION_MIN_CONFIDENCE_AUTO_APPROVE) || 0.9,
            ...config
        };
    }

    // =========================================================================
    // Orchestrator
    // =========================================================================

    /**
     * Run the full 5-pass sanitization pipeline.
     * @param {string} text - Raw extracted text
     * @param {object} vendor - Vendor document (name, contactName, contactEmail, website, aliases)
     * @returns {{ text, metadata, statistics }}
     */
    async sanitize(text, vendor) {
        const allMetadata = [];

        // Pre-clean: fix common PDF encoding artifacts (mojibake)
        const cleanedText = this._cleanPdfText(text);

        // Pass A0 — Auto-extract report subject company from document text
        const reportSubjects = this._extractReportSubject(cleanedText);
        if (reportSubjects.length > 0) {
            console.log(`[Sanitization] Auto-detected report subject(s): ${reportSubjects.map(s => s.value).join(', ')}`);
        }

        // Pass A — deny-list (includes vendor info + auto-extracted report subjects)
        const a = this._passA_denyList(cleanedText, vendor, reportSubjects);
        allMetadata.push(...a.metadata);

        // Pass B — regex PII
        const b = this._passB_regex(a.text);
        allMetadata.push(...b.metadata);

        // Pass C + D — Gemini NER discovery + dynamic re-masking
        const c = await this._passC_geminiNer(b.text, allMetadata);
        if (c.metadata) allMetadata.push(...c.metadata);

        // Pass E — verification sweep
        const e = this._passE_verify(c.text, vendor);
        if (e.metadata) allMetadata.push(...e.metadata);

        return {
            text: e.text,
            metadata: allMetadata,
            statistics: {
                totalEntities: allMetadata.length,
                byType: this._countByType(allMetadata),
                confidenceScore: e.confidence,
                warnings: e.warnings
            }
        };
    }

    // =========================================================================
    // Pass A — Known deny-list masking
    // =========================================================================

    _passA_denyList(text, vendor, reportSubjects = []) {
        const terms = this._buildDenyList(vendor, reportSubjects);
        let out = text;
        const metadata = [];

        for (const { value, placeholder, type } of terms) {
            if (!value || value.length < 2) continue;
            const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(`\\b${escaped}\\b`, 'gi');
            const positions = [];
            let match;
            // Collect positions before replacing (indices shift after replace)
            const tempText = out;
            while ((match = re.exec(tempText)) !== null) {
                positions.push(match.index);
            }
            if (positions.length > 0) {
                out = out.replace(re, placeholder);
                metadata.push({ type, placeholder, source: 'deny_list', positions });
            }
        }
        return { text: out, metadata };
    }

    _buildDenyList(vendor, reportSubjects = []) {
        const terms = [];
        if (vendor.name) {
            terms.push({ value: vendor.name, placeholder: '[VENDOR_NAME]', type: 'VENDOR_NAME' });
            // Simple acronym derivation for multi-word names
            const words = vendor.name.split(/\s+/).filter(w => w.length > 1);
            if (words.length >= 2) {
                const acronym = words.map(w => w[0]).join('').toUpperCase();
                if (acronym.length >= 2) {
                    terms.push({ value: acronym, placeholder: '[VENDOR_NAME]', type: 'VENDOR_NAME' });
                }
            }
        }
        if (Array.isArray(vendor.aliases)) {
            for (const alias of vendor.aliases) {
                if (alias) terms.push({ value: alias, placeholder: '[VENDOR_NAME]', type: 'VENDOR_NAME' });
            }
        }

        // Add auto-extracted report subject company names
        for (const subject of reportSubjects) {
            terms.push(subject);
        }

        if (vendor.contactName) {
            terms.push({ value: vendor.contactName, placeholder: '[CONTACT]', type: 'PERSON' });
        }
        if (vendor.contactEmail) {
            terms.push({ value: vendor.contactEmail, placeholder: '[CONTACT_EMAIL]', type: 'EMAIL' });
            const domain = vendor.contactEmail.split('@')[1];
            if (domain) terms.push({ value: domain, placeholder: '[VENDOR_DOMAIN]', type: 'DOMAIN' });
        }
        if (vendor.website) {
            try {
                const host = new URL(vendor.website).hostname.replace(/^www\./, '');
                terms.push({ value: host, placeholder: '[VENDOR_DOMAIN]', type: 'DOMAIN' });
            } catch { /* ignore invalid URL */ }
        }
        // Sort longest-first to prevent sub-string masking collisions
        return terms.sort((a, b) => (b.value || '').length - (a.value || '').length);
    }

    // =========================================================================
    // Pass B — Regex PII masking
    // =========================================================================

    _passB_regex(text) {
        let out = text;
        const metadata = [];
        const counters = {};

        const patternList = [
            { key: 'EMAIL',          type: 'EMAIL',       re: patterns.EMAIL },
            { key: 'PHONE',          type: 'PHONE',       re: patterns.PHONE },
            { key: 'SSN',            type: 'SSN',          re: patterns.SSN },
            { key: 'IPV4',           type: 'IP',           re: patterns.IPV4 },
            { key: 'IPV6',           type: 'IP',           re: patterns.IPV6 },
            { key: 'URL',            type: 'URL',          re: patterns.URL },
            { key: 'DOMAIN',         type: 'DOMAIN',       re: patterns.DOMAIN },
            { key: 'CITY_STATE_ZIP', type: 'ADDRESS',      re: patterns.CITY_STATE_ZIP },
            { key: 'STREET',         type: 'ADDRESS',      re: patterns.STREET },
            { key: 'ZIP',            type: 'ADDRESS',      re: patterns.ZIP },
            { key: 'CC',             type: 'CREDIT_CARD',  re: patterns.CC_CANDIDATE, validate: luhnCheck }
        ];

        for (const { key, type, re, validate } of patternList) {
            counters[key] = counters[key] || 0;
            // Collect all matches first
            const matches = [];
            let m;
            while ((m = re.exec(out)) !== null) {
                const raw = m[0];
                if (validate && !validate(raw)) continue;
                matches.push({ index: m.index, raw });
            }
            if (matches.length === 0) continue;

            // Replace from end to start to preserve indices
            for (let i = matches.length - 1; i >= 0; i--) {
                counters[key]++;
                const placeholder = `[${type}_${counters[key]}]`;
                const { index, raw } = matches[i];
                out = out.substring(0, index) + placeholder + out.substring(index + raw.length);
                metadata.push({ type, placeholder, source: 'regex', positions: [index] });
            }
        }
        return { text: out, metadata };
    }

    // =========================================================================
    // Pass C + D — Gemini NER discovery + dynamic re-masking
    // =========================================================================

    async _passC_geminiNer(text, existingMetadata) {
        if (!this.llmProvider || typeof this.llmProvider.extractEntities !== 'function') {
            return { text, metadata: null, skipped: true, reason: 'no_provider' };
        }

        try {
            const timeoutMs = Number(process.env.LLM_VALIDATION_LLM_CALL_TIMEOUT_MS) || 30000;
            const result = await Promise.race([
                this.llmProvider.extractEntities(text),
                new Promise((_, reject) => setTimeout(() => reject(new Error('NER timeout')), timeoutMs))
            ]);

            const metadata = [];
            let out = text;
            let orgCount = 0;
            let personCount = 0;

            // Collect all existing placeholders to filter them out
            const placeholderRe = /^\[[A-Z_]+(_\d+)?\]$/;

            const orgs = (result.organizations || []).filter(e => e && e.trim() && !placeholderRe.test(e.trim()));
            const persons = (result.persons || []).filter(e => e && e.trim() && !placeholderRe.test(e.trim()));

            for (const org of orgs) {
                orgCount++;
                const placeholder = `[ORG_${orgCount}]`;

                // Build variations: "Amazon Web Services" → also match
                // "Amazon Web Services, Inc.", "Amazon Web Services System", "AWS"
                const variations = this._buildOrgVariations(org);

                for (const variant of variations) {
                    if (variant.length < 2) continue;
                    const escaped = variant.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                    const re = new RegExp(`\\b${escaped}\\b`, 'gi');
                    const positions = [];
                    let match;
                    const temp = out;
                    while ((match = re.exec(temp)) !== null) positions.push(match.index);
                    if (positions.length > 0) {
                        out = out.replace(re, placeholder);
                        metadata.push({ type: 'ORG', placeholder, source: 'gemini_ner', positions });
                    }
                }
            }

            for (const person of persons) {
                const escaped = person.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                const re = new RegExp(`\\b${escaped}\\b`, 'gi');
                const positions = [];
                let match;
                const temp = out;
                while ((match = re.exec(temp)) !== null) positions.push(match.index);
                if (positions.length > 0) {
                    personCount++;
                    const placeholder = `[PERSON_${personCount}]`;
                    out = out.replace(re, placeholder);
                    metadata.push({ type: 'PERSON', placeholder, source: 'gemini_ner', positions });
                }
            }

            return { text: out, metadata };
        } catch (err) {
            console.warn('[Sanitization] Pass C NER failed, continuing without:', err.message);
            return { text, metadata: null, skipped: true, reason: err.message };
        }
    }

    // =========================================================================
    // Pass E — Verification sweep + confidence scoring
    // =========================================================================

    _passE_verify(text, vendor) {
        let out = text;
        const warnings = [];
        const metadata = [];
        let leakCounts = { email: 0, phone: 0, pii: 0, vendorName: 0, contactName: 0, vendorDomain: 0 };

        // Re-run regex checks for leftover leaks
        const emailLeaks = (out.match(patterns.EMAIL) || []).filter(e => !e.startsWith('['));
        if (emailLeaks.length > 0) {
            leakCounts.email += emailLeaks.length;
            leakCounts.pii += emailLeaks.length;
            for (const leak of emailLeaks) {
                out = out.replace(new RegExp(leak.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '[LEAKED_EMAIL]');
                metadata.push({ type: 'EMAIL', placeholder: '[LEAKED_EMAIL]', source: 'verification_sweep', positions: [] });
            }
            warnings.push(`Verification sweep caught ${emailLeaks.length} leaked email(s)`);
        }

        const phoneLeaks = (out.match(patterns.PHONE) || []).filter(p => !p.startsWith('['));
        if (phoneLeaks.length > 0) {
            leakCounts.phone += phoneLeaks.length;
            leakCounts.pii += phoneLeaks.length;
            for (const leak of phoneLeaks) {
                out = out.replace(new RegExp(leak.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), '[LEAKED_PHONE]');
                metadata.push({ type: 'PHONE', placeholder: '[LEAKED_PHONE]', source: 'verification_sweep', positions: [] });
            }
            warnings.push(`Verification sweep caught ${phoneLeaks.length} leaked phone(s)`);
        }

        // Address leaks (City, State ZIP)
        const addressLeaks = (out.match(patterns.CITY_STATE_ZIP) || []).filter(a => !a.startsWith('['));
        if (addressLeaks.length > 0) {
            leakCounts.pii += addressLeaks.length;
            for (const leak of addressLeaks) {
                out = out.replace(new RegExp(leak.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '[LEAKED_ADDRESS]');
                metadata.push({ type: 'ADDRESS', placeholder: '[LEAKED_ADDRESS]', source: 'verification_sweep', positions: [] });
            }
            warnings.push(`Verification sweep caught ${addressLeaks.length} leaked address(es)`);
        }

        // Vendor-name substring check (case-insensitive)
        if (vendor.name && vendor.name.length >= 3) {
            const escaped = vendor.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(`\\b${escaped}\\b`, 'gi');
            const matches = out.match(re) || [];
            if (matches.length > 0) {
                leakCounts.vendorName += matches.length;
                out = out.replace(re, '[VENDOR_NAME]');
                metadata.push({ type: 'VENDOR_NAME', placeholder: '[VENDOR_NAME]', source: 'verification_sweep', positions: [] });
                warnings.push(`Verification sweep caught ${matches.length} vendor name leak(s)`);
            }
        }

        // Contact-name substring check
        if (vendor.contactName && vendor.contactName.length >= 3) {
            const escaped = vendor.contactName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(`\\b${escaped}\\b`, 'gi');
            const matches = out.match(re) || [];
            if (matches.length > 0) {
                leakCounts.contactName += matches.length;
                out = out.replace(re, '[CONTACT]');
                metadata.push({ type: 'PERSON', placeholder: '[CONTACT]', source: 'verification_sweep', positions: [] });
                warnings.push(`Verification sweep caught ${matches.length} contact name leak(s)`);
            }
        }

        // Vendor domain hostname check
        const domains = this._extractDomains(vendor);
        for (const domain of domains) {
            if (domain.length < 4) continue;
            const escaped = domain.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(`\\b${escaped}\\b`, 'gi');
            const matches = out.match(re) || [];
            if (matches.length > 0) {
                leakCounts.vendorDomain += matches.length;
                leakCounts.pii += matches.length;
                out = out.replace(re, '[VENDOR_DOMAIN]');
                metadata.push({ type: 'DOMAIN', placeholder: '[VENDOR_DOMAIN]', source: 'verification_sweep', positions: [] });
                warnings.push(`Verification sweep caught ${matches.length} vendor domain leak(s)`);
            }
        }

        // Confidence math (from spec §4)
        let confidence = 1.0;
        confidence -= leakCounts.pii * 0.10;
        confidence -= leakCounts.vendorName * 0.15;
        confidence -= leakCounts.contactName * 0.05;
        if (leakCounts.vendorName > 0) confidence = Math.min(confidence, 0.85);
        if (leakCounts.pii >= 3) confidence = Math.min(confidence, 0.70);
        confidence = Math.max(0, Math.min(1, confidence));

        return { text: out, confidence, warnings, metadata: metadata.length > 0 ? metadata : null, leakCounts };
    }

    _extractDomains(vendor) {
        const domains = [];
        if (vendor.contactEmail) {
            const d = vendor.contactEmail.split('@')[1];
            if (d) domains.push(d);
        }
        if (vendor.website) {
            try { domains.push(new URL(vendor.website).hostname.replace(/^www\./, '')); } catch { /* skip */ }
        }
        return [...new Set(domains)];
    }

    // =========================================================================
    // Helpers
    // =========================================================================

    _countByType(metadata) {
        const counts = {};
        for (const m of metadata) {
            counts[m.type] = (counts[m.type] || 0) + 1;
        }
        return counts;
    }

    /**
     * Fix common PDF-to-text encoding artifacts (mojibake).
     * These are typically caused by incorrect charset handling during PDF extraction.
     */
    _cleanPdfText(text) {
        let out = text;

        // Fix common mojibake sequences
        const replacements = [
            // Smart quotes and apostrophes
            [/\u00e2\u0080\u0099/g, "'"],       // â€™ → '
            [/\u00e2\u0080\u009c/g, '"'],       // â€œ → "
            [/\u00e2\u0080\u009d/g, '"'],       // â€ → "
            [/\u00e2\u0080\u0098/g, "'"],       // â€˜ → '
            [/\u00e2\u0080\u0093/g, '–'],       // â€" → –
            [/\u00e2\u0080\u0094/g, '—'],       // â€" → —
            [/\u00e2\u0080\u00a2/g, '•'],       // â€¢ → •
            [/\u00e2\u0080\u00a6/g, '…'],       // â€¦ → …
            [/\u00c2\u00a0/g, ' '],             // Â  → space (NBSP)
            [/\u00c3\u00a9/g, 'é'],             // Ã© → é
            [/\u00c3\u00a8/g, 'è'],             // Ã¨ → è

            // Common PDF question-mark artifacts
            [/\ufffd\?T/g, "'"],                 // �?T → '  (common 's pattern)
            [/\ufffd/g, "'"],                    // Replacement character → '

            // Bullet-like artifacts from PDF
            [/[•·]/g, '•'],                      // Normalize bullets
        ];

        for (const [pattern, replacement] of replacements) {
            out = out.replace(pattern, replacement);
        }

        // Normalize whitespace: collapse runs of spaces but keep line breaks
        out = out.replace(/[ \t]+/g, ' ');
        out = out.replace(/\n{3,}/g, '\n\n');

        return out.trim();
    }

    // =========================================================================
    // Auto-extract SOC report subject company
    // =========================================================================

    /**
     * Scan the first portion of the document for SOC report subject patterns.
     * SOC reports always name the subject company in their title/intro, e.g.:
     *   - "Report on the Amazon Web Services System"
     *   - "management of Amazon Web Services, Inc."
     *   - "controls over the Google Cloud Platform System"
     *
     * Returns an array of deny-list entries to feed into _buildDenyList.
     */
    _extractReportSubject(text) {
        // Only scan the first ~3000 chars (title page + intro)
        const header = text.substring(0, 3000);
        const subjects = new Set();

        // Pattern 1: "Report on the X System"
        const p1 = /Report\s+on\s+the\s+(.+?)\s+System/gi;
        let m;
        while ((m = p1.exec(header)) !== null) {
            const name = m[1].trim();
            if (name.length >= 3 && name.length <= 80) subjects.add(name);
        }

        // Pattern 2: "management of X, Inc." or "management of X"
        const p2 = /management\s+of\s+([A-Z][A-Za-z\s]+(?:,\s*Inc\.?|,\s*LLC\.?|,\s*Corp\.?|,\s*Ltd\.?)?)/gi;
        while ((m = p2.exec(header)) !== null) {
            let name = m[1].trim().replace(/,?\s*$/, '');
            if (name.length >= 3 && name.length <= 80) subjects.add(name);
        }

        // Pattern 3: "Controls Over the X System" or "controls over the X"
        const p3 = /Controls?\s+Over\s+the\s+(.+?)\s+System/gi;
        while ((m = p3.exec(header)) !== null) {
            const name = m[1].trim();
            if (name.length >= 3 && name.length <= 80) subjects.add(name);
        }

        // Pattern 4: "SOC [123] Report.*for X" (common in SOC report titles)
        const p4 = /SOC\s*[123]\s*(?:Type\s*(?:I|II|1|2))?\s*Report\s+(?:for|on)\s+(.+?)(?:\s*-|\s*\n|\s*For\s+the)/gi;
        while ((m = p4.exec(header)) !== null) {
            const name = m[1].trim();
            if (name.length >= 3 && name.length <= 80) subjects.add(name);
        }

        // Build deny-list entries with variations for each subject
        const result = [];
        for (const subjectName of subjects) {
            const variations = this._buildOrgVariations(subjectName);
            for (const v of variations) {
                if (v.length >= 2) {
                    result.push({
                        value: v,
                        placeholder: '[REPORT_SUBJECT]',
                        type: 'REPORT_SUBJECT'
                    });
                }
            }
        }

        return result;
    }

    // =========================================================================
    // Build org-name variations for fuzzy matching
    // =========================================================================

    /**
     * Given an org name like "Amazon Web Services", produce variations:
     *   - "Amazon Web Services"          (original)
     *   - "Amazon Web Services, Inc."    (with common suffixes)
     *   - "Amazon Web Services, Inc"     (without trailing dot)
     *   - "Amazon Web Services System"   (SOC report pattern)
     *   - "AWS"                          (acronym for multi-word names)
     *   - Base name without suffix       (e.g. strip ", Inc." from input)
     */
    _buildOrgVariations(orgName) {
        if (!orgName || orgName.length < 2) return [orgName];

        const trimmed = orgName.trim();
        const variations = new Set();
        variations.add(trimmed);

        // Common legal suffixes to add/remove
        const suffixes = [
            ', Inc.', ', Inc', ', LLC', ', LLC.', ', Corp.', ', Corp',
            ', Ltd.', ', Ltd', ', L.P.', ' Inc.', ' Inc', ' LLC', ' Corp.'
        ];

        // Strip existing suffix to get the base name
        let baseName = trimmed;
        for (const suffix of suffixes) {
            if (trimmed.toLowerCase().endsWith(suffix.toLowerCase())) {
                baseName = trimmed.substring(0, trimmed.length - suffix.length).trim();
                break;
            }
        }
        variations.add(baseName);

        // Add common suffix variations of the base name
        variations.add(`${baseName}, Inc.`);
        variations.add(`${baseName}, Inc`);
        variations.add(`${baseName} Inc.`);
        variations.add(`${baseName} System`);

        // Acronym for multi-word names (e.g., "Amazon Web Services" → "AWS")
        const words = baseName.split(/\s+/).filter(w => w.length > 0 && /^[A-Z]/.test(w));
        if (words.length >= 2) {
            const acronym = words.map(w => w[0]).join('').toUpperCase();
            if (acronym.length >= 2 && acronym.length <= 6) {
                variations.add(acronym);
            }
        }

        // Return as array, longest-first for priority matching
        return Array.from(variations).sort((a, b) => b.length - a.length);
    }
}

module.exports = SanitizationService;
