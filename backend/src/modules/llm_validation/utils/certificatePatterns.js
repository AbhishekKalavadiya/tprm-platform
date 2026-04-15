/**
 * =============================================================================
 * Certificate & Report ID Patterns (LLM Validation Module)
 * =============================================================================
 *
 * Regex patterns for detecting publicly-searchable report identifiers that can
 * be traced back to the audited company: engagement numbers, AICPA peer-review
 * numbers, ISO certificate numbers, SOC report IDs, DUNS numbers, EINs, and
 * audit reference codes.
 *
 * Each pattern targets the numeric/alphanumeric identifier value via a capture
 * group (m[1]) so that only the identifier — not the surrounding label — is
 * masked, keeping the sanitized text readable.
 */

const CERTIFICATE_PATTERNS = [
    {
        name: 'ENGAGEMENT_NUMBER',
        // "Engagement No. 12345" or "Engagement #ABC-2024-001"
        re: /(?:Engagement|Report|Reference|Certificate|Ref)\s*(?:No\.?|#|Number|ID)\s*:?\s*([A-Z0-9][\w\-/.]{3,30})/gi,
        type: 'CERTIFICATE_ID'
    },
    {
        name: 'AICPA_PEER_REVIEW',
        re: /(?:AICPA|Peer\s+Review)\s*(?:No\.?|#|Number|ID|Firm)\s*:?\s*(\d[\d\-]{3,20})/gi,
        type: 'CERTIFICATE_ID'
    },
    {
        name: 'ISO_CERTIFICATE',
        re: /(?:ISO|Certificate)\s*(?:No\.?|#|Number)\s*:?\s*([A-Z]{2,5}[\-/]\d{3,10}(?:[\-/]\d{2,4})?)/gi,
        type: 'CERTIFICATE_ID'
    },
    {
        name: 'SOC_REPORT_ID',
        re: /(?:SOC\s*[123]|Type\s*(?:I|II|1|2))\s*(?:Report)?\s*(?:ID|No\.?|#|Number)\s*:?\s*([A-Z0-9][\w\-/.]{3,30})/gi,
        type: 'CERTIFICATE_ID'
    },
    {
        name: 'DUNS_NUMBER',
        re: /(?:D-?U-?N-?S|DUNS)\s*(?:No\.?|#|Number)?\s*:?\s*(\d[\d\-]{7,12})/gi,
        type: 'CERTIFICATE_ID'
    },
    {
        name: 'EIN_TAX_ID',
        re: /(?:EIN|Tax\s*ID|Employer\s*Identification)\s*(?:No\.?|#|Number)?\s*:?\s*(\d{2}-\d{7})/gi,
        type: 'CERTIFICATE_ID'
    },
    {
        name: 'AUDIT_REFERENCE',
        re: /(?:Audit|Assessment)\s*(?:Ref|Reference|ID|No\.?|#)\s*:?\s*([A-Z]{2,5}[\-]\d{4}[\-]\d{2,6})/gi,
        type: 'CERTIFICATE_ID'
    }
];

module.exports = { CERTIFICATE_PATTERNS };
