/**
 * =============================================================================
 * Sanitization Service (LLM Validation Module)
 * =============================================================================
 *
 * 7-layer PII/PHI sanitization pipeline with block-level processing:
 *   Pre-processing — PDF metadata stripping (in documentParser)
 *                   — Header/footer deduplication + line-break fragment rejoining
 *   Pass A   — Known deny-list masking (vendor name, contacts, aliases, report subjects,
 *              PDF metadata fields, header/footer terms)
 *   Pass B   — Regex PII masking (email, phone, SSN, CC, IP, URL, domain, address,
 *              certificate/report IDs, EIN, DUNS)
 *   Pass C   — Local NER detection (compromise.js + SOC dictionaries + product/trademark
 *              dictionary + contextual identity phrases — NO external API)
 *   Pass C.5 — Fuzzy/OCR-error matching (Levenshtein near-miss on deny-list terms)
 *   Pass D   — Span merging + unified masking of all detections from A/B/C/C.5
 *   Pass E   — Verification sweep (URL fragments, report subjects, vendor names) +
 *              confidence scoring on reassembled text
 *
 * SECURITY: Zero text is sent to any external LLM during sanitization.
 * All detection happens locally in Node.js.
 *
 * NOTE: Currently designed for SOC reports. In future, this will support
 * uploading any document type (ISO 27001, PCI DSS, custom policies, etc.)
 */

const { patterns, luhnCheck } = require('../utils/regexPatterns');
const { CLOUD_PROVIDERS } = require('../utils/socDictionary');
const { CERTIFICATE_PATTERNS } = require('../utils/certificatePatterns');
const { mergeSpans } = require('../utils/mergeSpans');
const { fuzzyMatch } = require('../utils/fuzzyMatcher');
const NerDetectorService = require('./nerDetector.service');
const BlockSegmenterService = require('./blockSegmenter.service');
const HeaderFooterDedupService = require('./headerFooterDedup.service');
const DynamicProductExtractor = require('./dynamicProductExtractor.service');

class SanitizationService {
    /**
     * @param {object} config - Override config values
     */
    constructor(config = {}) {
        this.config = {
            minConfidenceAutoApprove: Number(process.env.LLM_VALIDATION_MIN_CONFIDENCE_AUTO_APPROVE) || 0.9,
            ...config
        };
        this.nerDetector = new NerDetectorService();
        this.segmenter = new BlockSegmenterService();
        this.headerFooterDedup = new HeaderFooterDedupService();
        this.dynamicProductExtractor = new DynamicProductExtractor();
    }

    // =========================================================================
    // Orchestrator
    // =========================================================================

    /**
     * Run the full sanitization pipeline.
     * @param {string} text - Raw extracted text
     * @param {object} vendor - Vendor document (name, contactName, contactEmail, website, aliases)
     * @param {object} options - { pageCount }
     * @returns {{ text, metadata, statistics, detections }}
     */
    async sanitize(text, vendor, options = {}) {
        // Pre-clean: fix common PDF encoding artifacts (mojibake)
        const cleanedText = this._cleanPdfText(text);

        // Detect repeated header/footer lines, extract deny-list terms, and
        // rejoin hyphen-fragmented / soft-wrapped lines introduced by PDF extraction
        const pageCount = options.pageCount || 1;
        const { dedupedText, headerFooterTerms } = this.headerFooterDedup.process(cleanedText, pageCount);
        if (headerFooterTerms.length > 0) {
            console.log(`[Sanitization] Header/footer terms detected: ${headerFooterTerms.map(t => t.value).join(', ')}`);
        }

        // Auto-extract report subject company from document header
        const reportSubjects = this._extractReportSubject(dedupedText);
        if (reportSubjects.length > 0) {
            console.log(`[Sanitization] Auto-detected report subject(s): ${reportSubjects.map(s => s.value).join(', ')}`);
        }

        // Segment into blocks
        const blocks = this.segmenter.segment(dedupedText, options);

        // If segmentation produced no blocks (very short text), treat entire text as one block
        if (blocks.length === 0) {
            blocks.push({
                blockIndex: 0,
                blockType: 'paragraph',
                text: dedupedText,
                startOffset: 0,
                endOffset: dedupedText.length,
                sectionLabel: '',
                pageHint: 1
            });
        }

        const allDetections = []; // Detection records for DB
        const allMetadata = [];   // Masking entries for SanitizedDocument

        // Build deny-list terms once (shared across blocks)
        const denyTerms = this._buildDenyList(vendor, reportSubjects, options.pdfMetadataTerms || [], headerFooterTerms);

        // Process each block through Passes A, B, C, D
        for (let i = 0; i < blocks.length; i++) {
            const block = blocks[i];
            const blockDetections = [];

            // Pass A — deny-list
            const denyDetections = this._passA_denyList(block.text, denyTerms);
            blockDetections.push(...denyDetections);

            // Pass B — regex PII
            const regexDetections = this._passB_regex(block.text);
            blockDetections.push(...regexDetections);

            // Pass C — local NER (compromise + dictionaries) — NO external API
            const nerResult = this.nerDetector.detect(block.text);
            blockDetections.push(...nerResult.entities);

            // Pass C.5 — fuzzy match for OCR-corrupted deny-list terms
            const fuzzyDetections = fuzzyMatch(block.text, denyTerms, { maxDistance: 2, minTermLength: 4 });
            blockDetections.push(...fuzzyDetections);

            // Pass D — merge overlapping spans
            const merged = mergeSpans(blockDetections);

            // Apply masking to block text (replace from end to preserve offsets)
            const counters = {};
            const sortedDesc = [...merged].sort((a, b) => b.start - a.start);

            for (const det of sortedDesc) {
                const typeKey = det.entityType;
                counters[typeKey] = (counters[typeKey] || 0) + 1;
                const placeholder = `[${typeKey}_${counters[typeKey]}]`;

                // Replace in block text
                block.text = block.text.substring(0, det.start) + placeholder + block.text.substring(det.end);

                // Record detection for audit trail
                allDetections.push({
                    blockIndex: block.blockIndex,
                    entityType: det.entityType,
                    detectedText: det.value,
                    tokenValue: placeholder,
                    startIndex: det.start,
                    endIndex: det.end,
                    confidence: det.confidence,
                    detectorSource: det.source
                });

                allMetadata.push({
                    type: det.entityType,
                    placeholder,
                    source: det.source,
                    positions: [block.startOffset + det.start]
                });
            }
        }

        // Reassemble blocks into full sanitized text
        const sanitizedText = this.segmenter.reassemble(blocks);

        // Pass D.5 — Dynamic product extraction on masked text
        const existingProductCount = allMetadata.filter(m => m.type === 'PRODUCT').length;
        const d5 = this.dynamicProductExtractor.extract(sanitizedText, { existingProductCount });
        if (d5.products.length > 0) {
            console.log(`[Sanitization] Pass D.5: detected ${d5.products.length} dynamic product(s): ${d5.products.map(p => p.term).join(', ')}`);
            allDetections.push(...d5.detections);
            for (const det of d5.detections) {
                allMetadata.push({
                    type: 'PRODUCT',
                    placeholder: det.tokenValue,
                    source: 'dynamic_product_extractor',
                    positions: []
                });
            }
        }

        // Pass E — verification sweep on full reassembled text
        const textForPassE = d5.maskedText || sanitizedText;
        const e = this._passE_verify(textForPassE, vendor, reportSubjects);
        if (e.metadata) allMetadata.push(...e.metadata);

        // Add any verification sweep detections
        if (e.extraDetections) {
            allDetections.push(...e.extraDetections);
        }

        return {
            text: e.text,
            metadata: allMetadata,
            detections: allDetections,
            statistics: {
                totalEntities: allMetadata.length,
                byType: this._countByType(allMetadata),
                confidenceScore: e.confidence,
                warnings: e.warnings
            }
        };
    }

    // =========================================================================
    // Pass A — Known deny-list detection (returns detections, does NOT mutate text)
    // =========================================================================

    _passA_denyList(text, terms) {
        const detections = [];

        for (const { value, type } of terms) {
            if (!value || value.length < 2) continue;
            const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(`\\b${escaped}\\b`, 'gi');
            let match;
            while ((match = re.exec(text)) !== null) {
                // Skip matches that fall inside structured formats (Email, URL, Domain)
                // so that the regex in Pass B can handle and mask the ENTIRE string.
                if (this._isInsideStructuredFormat(text, match.index, match.index + match[0].length)) continue;

                detections.push({
                    entityType: type,
                    value: match[0],
                    start: match.index,
                    end: match.index + match[0].length,
                    confidence: 1.0,
                    source: 'deny_list'
                });
            }
        }
        return detections;
    }

    _buildDenyList(vendor, reportSubjects = [], pdfMetadataTerms = [], headerFooterTerms = []) {
        const terms = [];
        if (vendor.name) {
            terms.push({ value: vendor.name, type: 'VENDOR_NAME' });
            const words = vendor.name.split(/\s+/).filter(w => w.length > 1);
            if (words.length >= 2) {
                const acronym = words.map(w => w[0]).join('').toUpperCase();
                if (acronym.length >= 2) {
                    terms.push({ value: acronym, type: 'VENDOR_NAME' });
                }
            }
        }
        if (Array.isArray(vendor.aliases)) {
            for (const alias of vendor.aliases) {
                if (alias) terms.push({ value: alias, type: 'VENDOR_NAME' });
            }
        }

        // Auto-extracted report subject company names
        for (const subject of reportSubjects) {
            terms.push(subject);
        }

        if (vendor.contactName) {
            terms.push({ value: vendor.contactName, type: 'PERSON' });
        }
        if (vendor.contactEmail) {
            terms.push({ value: vendor.contactEmail, type: 'EMAIL' });
            const domain = vendor.contactEmail.split('@')[1];
            if (domain) terms.push({ value: domain, type: 'DOMAIN' });
        }
        if (vendor.website) {
            try {
                const host = new URL(vendor.website).hostname.replace(/^www\./, '');
                terms.push({ value: host, type: 'DOMAIN' });
            } catch { /* ignore invalid URL */ }
        }

        // PDF metadata terms (Author, Title, Subject, Creator, Producer, Keywords)
        // These are stripped by PdfMetadataStripperService and forwarded here so
        // that any identity-bearing value embedded in the file's metadata is also
        // masked in the extracted text.
        for (const term of pdfMetadataTerms) {
            if (term && term.value) terms.push(term);
        }

        // Header/footer terms extracted from repeated lines across pages
        // (company names, confidentiality notices appearing in every page header/footer)
        for (const term of headerFooterTerms) {
            if (term && term.value) terms.push(term);
        }

        // Sort longest-first to prevent sub-string masking collisions
        return terms.sort((a, b) => (b.value || '').length - (a.value || '').length);
    }

    // =========================================================================
    // Pass B — Regex PII detection (returns detections, does NOT mutate text)
    // =========================================================================

    _passB_regex(text) {
        const detections = [];

        const patternList = [
            { type: 'EMAIL',       re: patterns.EMAIL },
            { type: 'PHONE',       re: patterns.PHONE },
            { type: 'SSN',         re: patterns.SSN },
            { type: 'IP',          re: patterns.IPV4 },
            { type: 'IP',          re: patterns.IPV6 },
            { type: 'URL',         re: patterns.URL },
            { type: 'DOMAIN',      re: patterns.DOMAIN },
            { type: 'ADDRESS',     re: patterns.CITY_STATE_ZIP },
            { type: 'ADDRESS',     re: patterns.STREET },
            { type: 'ADDRESS',     re: patterns.ZIP },
            { type: 'CREDIT_CARD', re: patterns.CC_CANDIDATE, validate: luhnCheck }
        ];

        for (const { type, re, validate } of patternList) {
            let m;
            while ((m = re.exec(text)) !== null) {
                const raw = m[0];
                if (validate && !validate(raw)) continue;
                detections.push({
                    entityType: type,
                    value: raw,
                    start: m.index,
                    end: m.index + raw.length,
                    confidence: 0.99,
                    source: 'regex'
                });
            }
        }

        // Certificate / report ID patterns
        for (const { re, type } of CERTIFICATE_PATTERNS) {
            const regex = new RegExp(re.source, re.flags);
            let m;
            while ((m = regex.exec(text)) !== null) {
                const idValue = m[1] || m[0];
                const idStart = m.index + m[0].indexOf(idValue);
                const idEnd = idStart + idValue.length;
                detections.push({
                    entityType: type,
                    value: idValue,
                    start: idStart,
                    end: idEnd,
                    confidence: 0.90,
                    source: 'regex'
                });
            }
        }

        return detections;
    }

    // =========================================================================
    // Pass E — Verification sweep + confidence scoring
    // =========================================================================

    _passE_verify(text, vendor, reportSubjects = []) {
        let out = text;
        const warnings = [];
        const metadata = [];
        const extraDetections = [];
        let leakCounts = { email: 0, phone: 0, pii: 0, vendorName: 0, contactName: 0, vendorDomain: 0, reportSubject: 0 };

        // Re-run regex checks for leftover leaks
        const emailLeaks = (out.match(patterns.EMAIL) || []).filter(e => !e.startsWith('['));
        if (emailLeaks.length > 0) {
            leakCounts.email += emailLeaks.length;
            leakCounts.pii += emailLeaks.length;
            for (const leak of emailLeaks) {
                out = out.replace(new RegExp(leak.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '[LEAKED_EMAIL]');
                metadata.push({ type: 'EMAIL', placeholder: '[LEAKED_EMAIL]', source: 'verification_sweep', positions: [] });
                extraDetections.push({ blockIndex: null, entityType: 'EMAIL', detectedText: leak, tokenValue: '[LEAKED_EMAIL]', startIndex: null, endIndex: null, confidence: 0.95, detectorSource: 'verification_sweep' });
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
                extraDetections.push({ blockIndex: null, entityType: 'PHONE', detectedText: leak, tokenValue: '[LEAKED_PHONE]', startIndex: null, endIndex: null, confidence: 0.95, detectorSource: 'verification_sweep' });
            }
            warnings.push(`Verification sweep caught ${phoneLeaks.length} leaked phone(s)`);
        }

        // Address leaks
        const addressLeaks = (out.match(patterns.CITY_STATE_ZIP) || []).filter(a => !a.startsWith('['));
        if (addressLeaks.length > 0) {
            leakCounts.pii += addressLeaks.length;
            for (const leak of addressLeaks) {
                out = out.replace(new RegExp(leak.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '[LEAKED_ADDRESS]');
                metadata.push({ type: 'ADDRESS', placeholder: '[LEAKED_ADDRESS]', source: 'verification_sweep', positions: [] });
                extraDetections.push({ blockIndex: null, entityType: 'ADDRESS', detectedText: leak, tokenValue: '[LEAKED_ADDRESS]', startIndex: null, endIndex: null, confidence: 0.95, detectorSource: 'verification_sweep' });
            }
            warnings.push(`Verification sweep caught ${addressLeaks.length} leaked address(es)`);
        }

        // Vendor-name check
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

        // Contact-name check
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

        // Vendor domain check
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

        // URL fragment leak check — catch org names inside partial/broken URLs
        // e.g. "oracle.com", "docs.oracle.com/en/cloud"
        const allOrgValues = [
            ...(vendor.name ? [vendor.name] : []),
            ...(Array.isArray(vendor.aliases) ? vendor.aliases : []),
            ...reportSubjects.map(s => s.value)
        ].filter(v => v && v.length >= 3 && !v.startsWith('['));
        const seenFragments = new Set();
        for (const orgName of allOrgValues) {
            const escaped = orgName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const domainRe = new RegExp(
                `(?:[a-z0-9.-]*\\.)?${escaped.toLowerCase()}\\.(?:com|org|net|io|co|cloud|dev|ai)(?:\\/[^\\s]*)?`,
                'gi'
            );
            const domainMatches = out.match(domainRe) || [];
            for (const frag of domainMatches) {
                if (seenFragments.has(frag.toLowerCase())) continue;
                seenFragments.add(frag.toLowerCase());
                out = out.replace(new RegExp(frag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), '[VENDOR_DOMAIN]');
                metadata.push({ type: 'DOMAIN', placeholder: '[VENDOR_DOMAIN]', source: 'verification_sweep', positions: [] });
                extraDetections.push({ blockIndex: null, entityType: 'DOMAIN', detectedText: frag, tokenValue: '[VENDOR_DOMAIN]', startIndex: null, endIndex: null, confidence: 0.90, detectorSource: 'verification_sweep' });
            }
            if (domainMatches.length > 0) {
                leakCounts.vendorDomain += domainMatches.length;
                leakCounts.pii += domainMatches.length;
                warnings.push(`Verification sweep caught ${domainMatches.length} URL fragment(s) containing "${orgName}"`);
            }
        }

        // Report-subject leak check (covers auto-extracted org names + variations)
        for (const subject of reportSubjects) {
            if (!subject.value || subject.value.length < 3) continue;
            // Skip values that look like placeholders already
            if (subject.value.startsWith('[')) continue;
            const escaped = subject.value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(`\\b${escaped}\\b`, 'gi');
            const matches = out.match(re) || [];
            if (matches.length > 0) {
                leakCounts.reportSubject += matches.length;
                out = out.replace(re, '[ORG]');
                metadata.push({ type: 'ORG', placeholder: '[ORG]', source: 'verification_sweep', positions: [] });
                extraDetections.push({ blockIndex: null, entityType: 'ORG', detectedText: subject.value, tokenValue: '[ORG]', startIndex: null, endIndex: null, confidence: 0.95, detectorSource: 'verification_sweep' });
                warnings.push(`Verification sweep caught ${matches.length} leaked report subject "${subject.value}"`);
            }
        }

        // Cloud-provider residual sweep — catch provider abbreviations (AWS, GCP,
        // Azure, etc.) that survived because the deny-list/URL span merge discarded
        // the overlapping cloud-dictionary detection.
        const cloudProvidersSorted = [...CLOUD_PROVIDERS].sort((a, b) => b.length - a.length);
        for (const provider of cloudProvidersSorted) {
            if (provider.length < 2) continue;
            const escaped = provider.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(`(?<!\\[)\\b${escaped}\\b(?![A-Z_]*\\])`, 'gi');
            const matches = out.match(re) || [];
            if (matches.length > 0) {
                out = out.replace(re, '[ORG]');
                metadata.push({ type: 'ORG', placeholder: '[ORG]', source: 'verification_sweep', positions: [] });
                for (const m of matches) {
                    extraDetections.push({ blockIndex: null, entityType: 'ORG', detectedText: m, tokenValue: '[ORG]', startIndex: null, endIndex: null, confidence: 0.95, detectorSource: 'verification_sweep' });
                }
                leakCounts.pii += matches.length;
                warnings.push(`Verification sweep caught ${matches.length} leaked cloud provider "${provider}"`);
            }
        }

        // Confidence math — these leaks were CAUGHT and masked by the sweep,
        // so the final text is clean. Penalty reflects risk that more may have
        // been missed, not the severity of what was found.
        let confidence = 1.0;
        confidence -= leakCounts.pii * 0.02;           // was 0.10 — caught PII is low risk
        confidence -= leakCounts.vendorName * 0.04;     // was 0.15 — caught vendor names
        confidence -= leakCounts.contactName * 0.02;    // was 0.05
        confidence -= leakCounts.reportSubject * 0.03;  // was 0.10
        // Cap only when many leaks caught — suggests systematic gaps in earlier passes
        if ((leakCounts.vendorName + leakCounts.reportSubject) >= 5) confidence = Math.min(confidence, 0.85);
        if (leakCounts.pii >= 10) confidence = Math.min(confidence, 0.75);
        confidence = Math.max(0, Math.min(1, confidence));

        return { text: out, confidence, warnings, metadata: metadata.length > 0 ? metadata : null, extraDetections, leakCounts };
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

    /**
     * Check if a text range (start..end) falls inside a structured format (Email, URL, Domain).
     * If so, Pass A should skip the match and let the regex (Pass B) handle the full string.
     */
    _isInsideStructuredFormat(text, start, end) {
        // Look at a window around the match
        const windowStart = Math.max(0, start - 80);
        const windowEnd = Math.min(text.length, end + 80);
        const window = text.substring(windowStart, windowEnd);

        // We use fresh instances of the patterns to avoid lastIndex state issues
        const emailRe = /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g;
        const urlRe = /\bhttps?:\/\/[^\s<>"']+/gi;
        const domainRe = /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|org|net|io|co|gov|edu|info|biz|us|uk|eu|de|fr|ca|au|in)\b/gi;

        const checkOverlap = (re) => {
            let m;
            while ((m = re.exec(window)) !== null) {
                const matchStart = windowStart + m.index;
                const matchEnd = windowStart + m.index + m[0].length;
                if (start < matchEnd && end > matchStart) {
                    return true;
                }
            }
            return false;
        };

        return checkOverlap(emailRe) || checkOverlap(urlRe) || checkOverlap(domainRe);
    }

    _countByType(metadata) {
        const counts = {};
        for (const m of metadata) {
            counts[m.type] = (counts[m.type] || 0) + 1;
        }
        return counts;
    }

    /**
     * Fix common PDF-to-text encoding artifacts (mojibake).
     */
    _cleanPdfText(text) {
        let out = text;
        const replacements = [
            [/\u00e2\u0080\u0099/g, "'"],
            [/\u00e2\u0080\u009c/g, '"'],
            [/\u00e2\u0080\u009d/g, '"'],
            [/\u00e2\u0080\u0098/g, "'"],
            [/\u00e2\u0080\u0093/g, '\u2013'],
            [/\u00e2\u0080\u0094/g, '\u2014'],
            [/\u00e2\u0080\u00a2/g, '\u2022'],
            [/\u00e2\u0080\u00a6/g, '\u2026'],
            [/\u00c2\u00a0/g, ' '],
            [/\u00c3\u00a9/g, '\u00e9'],
            [/\u00c3\u00a8/g, '\u00e8'],
            [/\ufffd\?T/g, "'"],
            [/\ufffd/g, "'"],
            [/[\u2022\u00b7]/g, '\u2022'],
        ];
        for (const [pattern, replacement] of replacements) {
            out = out.replace(pattern, replacement);
        }
        out = out.replace(/[ \t]+/g, ' ');
        out = out.replace(/\n{3,}/g, '\n\n');
        return out.trim();
    }

    /**
     * Scan the first portion of the document for SOC report subject patterns.
     */
    _extractReportSubject(text) {
        const header = text.substring(0, 5000);
        const subjects = new Set();

        const p1 = /Report\s+on\s+the\s+(.+?)\s+System/gi;
        let m;
        while ((m = p1.exec(header)) !== null) {
            const name = m[1].trim();
            if (name.length >= 3 && name.length <= 80) subjects.add(name);
        }

        const p2 = /management\s+of\s+([A-Z][A-Za-z\s]+(?:,\s*Inc\.?|,\s*LLC\.?|,\s*Corp\.?|,\s*Ltd\.?)?)/gi;
        while ((m = p2.exec(header)) !== null) {
            let name = m[1].trim().replace(/,?\s*$/, '');
            if (name.length >= 3 && name.length <= 80) subjects.add(name);
        }

        const p3 = /Controls?\s+Over\s+the\s+(.+?)\s+System/gi;
        while ((m = p3.exec(header)) !== null) {
            const name = m[1].trim();
            if (name.length >= 3 && name.length <= 80) subjects.add(name);
        }

        const p4 = /SOC\s*[123]\s*(?:Type\s*(?:I|II|1|2))?\s*Report\s+(?:for|on)\s+(.+?)(?:\s*-|\s*\n|\s*For\s+the)/gi;
        while ((m = p4.exec(header)) !== null) {
            const name = m[1].trim();
            if (name.length >= 3 && name.length <= 80) subjects.add(name);
        }

        // Copyright line: "Copyright © 2024, Oracle and/or its affiliates"
        const p5 = /Copyright\s+(?:©|\(c\))?\s*\d{4},?\s*([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+)*)(?:\s+and\/or|\s*\.\s|\s*All\s+Rights)/gi;
        while ((m = p5.exec(header)) !== null) {
            const name = m[1].trim();
            if (name.length >= 3 && name.length <= 80) subjects.add(name);
        }

        // "Proprietary and Confidential — <Company>" or "<Company> Confidential"
        const p6 = /(?:^|\n)\s*([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+)*)\s+(?:Proprietary|Confidential)/gm;
        while ((m = p6.exec(header)) !== null) {
            const name = m[1].trim();
            if (name.length >= 3 && name.length <= 80) subjects.add(name);
        }

        const result = [];
        for (const subjectName of subjects) {
            const variations = this._buildOrgVariations(subjectName);
            for (const v of variations) {
                if (v.length >= 2) {
                    result.push({ value: v, type: 'REPORT_SUBJECT' });
                }
            }
        }
        return result;
    }

    /**
     * Build org-name variations for fuzzy matching.
     */
    _buildOrgVariations(orgName) {
        if (!orgName || orgName.length < 2) return [orgName];
        const trimmed = orgName.trim();
        const variations = new Set();
        variations.add(trimmed);

        const suffixes = [
            ', Inc.', ', Inc', ', LLC', ', LLC.', ', Corp.', ', Corp',
            ', Ltd.', ', Ltd', ', L.P.', ' Inc.', ' Inc', ' LLC', ' Corp.'
        ];

        let baseName = trimmed;
        for (const suffix of suffixes) {
            if (trimmed.toLowerCase().endsWith(suffix.toLowerCase())) {
                baseName = trimmed.substring(0, trimmed.length - suffix.length).trim();
                break;
            }
        }
        variations.add(baseName);
        variations.add(`${baseName}, Inc.`);
        variations.add(`${baseName}, Inc`);
        variations.add(`${baseName} Inc.`);
        variations.add(`${baseName} System`);

        const words = baseName.split(/\s+/).filter(w => w.length > 0 && /^[A-Z]/.test(w));
        if (words.length >= 2) {
            const acronym = words.map(w => w[0]).join('').toUpperCase();
            if (acronym.length >= 2 && acronym.length <= 6) {
                variations.add(acronym);
            }

            // Extract individual brand/company words from multi-word org names.
            // Generic infrastructure words are skipped; the remaining capitalized
            // words (e.g. "Oracle" from "Oracle Cloud Infrastructure") are added.
            const genericWords = new Set([
                'cloud', 'infrastructure', 'system', 'systems', 'services',
                'solutions', 'technology', 'technologies', 'platform', 'platforms',
                'group', 'global', 'international', 'digital', 'network', 'networks',
                'software', 'computing', 'data', 'management', 'security', 'hosting',
                'enterprise', 'operations', 'financial', 'health', 'healthcare',
                'information', 'consulting', 'analytics', 'corporation', 'company'
            ]);

            for (const word of words) {
                if (word.length >= 3 && !genericWords.has(word.toLowerCase())) {
                    variations.add(word);
                }
            }

            // Also add progressive sub-phrases from the start
            // e.g. "Oracle Cloud Infrastructure" → "Oracle Cloud"
            for (let i = 2; i < words.length; i++) {
                variations.add(words.slice(0, i).join(' '));
            }
        }

        return Array.from(variations).sort((a, b) => b.length - a.length);
    }
}

module.exports = SanitizationService;
