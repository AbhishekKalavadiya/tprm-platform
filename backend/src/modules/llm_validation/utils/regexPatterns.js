/**
 * =============================================================================
 * PII Regex Patterns (LLM Validation Module)
 * =============================================================================
 *
 * Conservative, well-known patterns for detecting PII/PHI in text.
 * Each pattern returns a new RegExp instance via getter to avoid
 * stale lastIndex state when reused across multiple calls.
 */

const patterns = {
    get EMAIL() { return /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi; },

    // E.164 + common US/EU formats
    get PHONE() { return /(?<!\d)(\+?\d{1,3}[\s.-]?\(?\d{2,4}\)?[\s.-]?\d{3,4}[\s.-]?\d{3,4})(?!\d)/g; },

    get SSN() { return /\b\d{3}-\d{2}-\d{4}\b/g; },

    get IPV4() { return /\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\b/g; },

    get IPV6() { return /\b(?:[A-F0-9]{1,4}:){7}[A-F0-9]{1,4}\b/gi; },

    get URL() { return /\bhttps?:\/\/[^\s<>"']+/gi; },

    // Bare domain (not inside a URL)
    get DOMAIN() { return /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|org|net|io|co|gov|edu|info|biz|us|uk|eu|de|fr|ca|au|in)\b/gi; },

    get STREET() { return /\b\d{1,5}\s+[A-Z][A-Za-z]*(?:\s+[A-Z][A-Za-z]*)?\s+(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr|Court|Ct|Way|Place|Pl|Circle|Cir)\b/gi; },

    // City, State ZIP (e.g. "Seattle, WA 98109" or "New York, NY 10001-2345")
    get CITY_STATE_ZIP() { return /\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*,?\s+(?:AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|DC)\s+\d{5}(?:-\d{4})?\b/gi; },

    // Standalone 5+4 ZIP code
    get ZIP() { return /\b\d{5}-\d{4}\b/g; },

    // Credit card candidates — must be Luhn-validated at match time
    get CC_CANDIDATE() { return /\b(?:\d[ -]*?){13,19}\b/g; },

    // Person names preceded by a title: "CEO John Smith", "Dr. Jane Doe"
    get PERSON_TITLE() { return /\b(?:Dr|Mr|Mrs|Ms|Prof|Rev)\.?\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3})\b/g; }
};

/**
 * Luhn check for credit card number validation.
 * @param {string} numStr - Digits only (strip spaces/dashes first)
 * @returns {boolean}
 */
function luhnCheck(numStr) {
    const digits = numStr.replace(/\D/g, '');
    if (digits.length < 13 || digits.length > 19) return false;
    let sum = 0;
    let alternate = false;
    for (let i = digits.length - 1; i >= 0; i--) {
        let n = parseInt(digits[i], 10);
        if (alternate) {
            n *= 2;
            if (n > 9) n -= 9;
        }
        sum += n;
        alternate = !alternate;
    }
    return sum % 10 === 0;
}

module.exports = { patterns, luhnCheck };
