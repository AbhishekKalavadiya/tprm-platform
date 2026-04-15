/**
 * =============================================================================
 * PDF Metadata Stripper Service (LLM Validation Module)
 * =============================================================================
 *
 * Extracts author / title / subject / creator / producer / keywords from a PDF
 * buffer via pdf-parse and returns structured deny-list terms for the
 * sanitization pipeline.
 *
 * Why this matters: PDF metadata fields (especially Author and Title) routinely
 * contain the vendor's company name, employee names, or internal project names
 * that would otherwise bypass text-layer sanitization.
 *
 * NOTE: pdf-parse is called independently here so the caller can obtain
 * metadata without coupling it to the text-extraction result.  Since the
 * buffer is in-memory the I/O overhead is negligible.
 */

const pdfParse = require('pdf-parse');

// ---------------------------------------------------------------------------
// Generic tool / application names that carry no identity signal.
// Values are compared case-insensitively after normalisation.
// ---------------------------------------------------------------------------
const GENERIC_TOOL_BLOCKLIST = new Set([
    'adobe', 'adobe acrobat', 'adobe acrobat reader', 'acrobat',
    'adobe pdf library', 'pdf library',
    'microsoft word', 'microsoft', 'word',
    'libreoffice', 'libreoffice writer', 'openoffice', 'openoffice writer',
    'openoffice.org', 'openoffice.org writer',
    'google docs', 'google',
    'nitro pdf', 'nitro',
    'foxit', 'foxit reader', 'foxit phantompdf',
    'pdfcreator', 'pdf creator', 'primopdf', 'cutepdf',
    'ghostscript', 'cairo', 'itext', 'itext 5', 'itext 7',
    'reportlab', 'wkhtmltopdf', 'pdfkit', 'puppeteer', 'chromium',
    'mac os x', 'macos', 'mac', 'windows', 'linux',
    'quartz', 'quartz pdfcontext',
    'unknown', 'n/a', 'none', ''
]);

class PdfMetadataStripperService {
    /**
     * Extract identity-bearing terms from PDF metadata fields.
     *
     * @param {Buffer} buffer - Raw PDF buffer
     * @returns {Promise<{ metadata: object|null, metadataTerms: Array<{value: string, type: string}> }>}
     */
    async extract(buffer) {
        if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
            return { metadata: null, metadataTerms: [] };
        }

        let result;
        try {
            // Disable page-render (faster; we only need info / metadata)
            result = await pdfParse(buffer, { max: 0 });
        } catch (err) {
            console.warn('[PdfMetadataStripper] pdf-parse failed — skipping metadata extraction:', err.message);
            return { metadata: null, metadataTerms: [] };
        }

        const rawInfo = result.info || {};
        const terms = [];

        // ----------------------------------------------------------------
        // XMP metadata via result.metadata (has a get() method when present)
        // ----------------------------------------------------------------
        const xmp = this._safeXmpGet(result.metadata);

        // ----------------------------------------------------------------
        // Per-field extraction
        // ----------------------------------------------------------------

        // Author — split on commas/semicolons; each fragment is a PERSON
        const authorRaw = this._coerce(rawInfo.Author) || this._coerce(xmp['dc:creator']) || this._coerce(xmp['xmp:author']);
        if (authorRaw) {
            const parts = authorRaw.split(/[,;]+/).map(s => s.trim()).filter(Boolean);
            for (const part of parts) {
                if (this._isUsableTerm(part)) {
                    terms.push({ value: part, type: 'PERSON' });
                }
            }
        }

        // Title
        const titleRaw = this._coerce(rawInfo.Title) || this._coerce(xmp['dc:title']);
        if (titleRaw && this._isUsableTerm(titleRaw)) {
            terms.push({ value: titleRaw, type: 'PDF_METADATA' });
        }

        // Subject
        const subjectRaw = this._coerce(rawInfo.Subject) || this._coerce(xmp['dc:subject']) || this._coerce(xmp['dc:description']);
        if (subjectRaw && this._isUsableTerm(subjectRaw)) {
            terms.push({ value: subjectRaw, type: 'PDF_METADATA' });
        }

        // Creator (the application that created the source document)
        const creatorRaw = this._coerce(rawInfo.Creator) || this._coerce(xmp['xmp:creatortool']);
        if (creatorRaw && !this._isGenericTool(creatorRaw) && this._isUsableTerm(creatorRaw)) {
            terms.push({ value: creatorRaw, type: 'PDF_METADATA' });
        }

        // Producer (the PDF conversion tool)
        const producerRaw = this._coerce(rawInfo.Producer) || this._coerce(xmp['pdf:producer']);
        if (producerRaw && !this._isGenericTool(producerRaw) && this._isUsableTerm(producerRaw)) {
            terms.push({ value: producerRaw, type: 'PDF_METADATA' });
        }

        // Keywords — split on commas/semicolons; each fragment is PDF_METADATA
        const keywordsRaw = this._coerce(rawInfo.Keywords) || this._coerce(xmp['pdf:keywords']) || this._coerce(xmp['dc:subject']);
        if (keywordsRaw) {
            const parts = keywordsRaw.split(/[,;]+/).map(s => s.trim()).filter(Boolean);
            for (const part of parts) {
                if (this._isUsableTerm(part)) {
                    terms.push({ value: part, type: 'PDF_METADATA' });
                }
            }
        }

        // De-duplicate by value (case-insensitive)
        const seen = new Set();
        const dedupedTerms = [];
        for (const term of terms) {
            const key = term.value.toLowerCase();
            if (!seen.has(key)) {
                seen.add(key);
                dedupedTerms.push(term);
            }
        }

        console.log(`[PdfMetadataStripper] Extracted ${dedupedTerms.length} metadata term(s) from PDF`);
        if (dedupedTerms.length > 0) {
            console.log('[PdfMetadataStripper] Terms:', dedupedTerms.map(t => `${t.type}:"${t.value}"`).join(', '));
        }

        return {
            metadata: Object.keys(rawInfo).length > 0 ? rawInfo : null,
            metadataTerms: dedupedTerms
        };
    }

    // =========================================================================
    // Helpers
    // =========================================================================

    /**
     * Safely read keys from the XMP metadata object.
     * pdf-parse exposes it as an object with a `get()` method, or it may be null.
     * @param {object|null} xmpObj
     * @returns {object} Plain key→value map (keys lowercased)
     */
    _safeXmpGet(xmpObj) {
        if (!xmpObj) return {};
        const out = {};
        try {
            // If it has a get() method (pdf.js-style)
            if (typeof xmpObj.get === 'function') {
                const keys = ['dc:creator', 'dc:title', 'dc:subject', 'dc:description',
                              'xmp:author', 'xmp:creatortool', 'pdf:producer', 'pdf:keywords'];
                for (const k of keys) {
                    try {
                        const v = xmpObj.get(k);
                        if (v != null) out[k] = String(v);
                    } catch { /* ignore individual key errors */ }
                }
                return out;
            }
            // Plain object fallback
            if (typeof xmpObj === 'object') {
                for (const [k, v] of Object.entries(xmpObj)) {
                    if (v != null) out[k.toLowerCase()] = String(v);
                }
            }
        } catch { /* ignore entire XMP on error */ }
        return out;
    }

    /**
     * Coerce a value to a trimmed string, or null if empty.
     * @param {*} val
     * @returns {string|null}
     */
    _coerce(val) {
        if (val == null) return null;
        const s = String(val).trim();
        return s.length > 0 ? s : null;
    }

    /**
     * Return true if a term passes length guards and is not a placeholder value.
     * Rejects strings shorter than 3 chars or longer than 200 chars.
     * @param {string} value
     * @returns {boolean}
     */
    _isUsableTerm(value) {
        if (!value || typeof value !== 'string') return false;
        const v = value.trim();
        return v.length >= 3 && v.length <= 200;
    }

    /**
     * Return true if the value is a well-known generic PDF tool name.
     * @param {string} value
     * @returns {boolean}
     */
    _isGenericTool(value) {
        if (!value) return true;
        const normalised = value.trim().toLowerCase();
        // Exact match
        if (GENERIC_TOOL_BLOCKLIST.has(normalised)) return true;
        // Prefix match — e.g. "Adobe Acrobat 23.0" → starts with "adobe acrobat"
        for (const blocked of GENERIC_TOOL_BLOCKLIST) {
            if (blocked.length >= 4 && normalised.startsWith(blocked)) return true;
        }
        return false;
    }
}

module.exports = PdfMetadataStripperService;
