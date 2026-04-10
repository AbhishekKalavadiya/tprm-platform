/**
 * =============================================================================
 * Document Parser Service (LLM Validation Module)
 * =============================================================================
 *
 * Extracts plain text from uploaded compliance documents (PDF, DOCX).
 * Returns { text, pageCount, warnings }.
 */

const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');

class DocumentParseError extends Error {
    constructor(message, code) {
        super(message);
        this.name = 'DocumentParseError';
        this.code = code;
    }
}

class DocumentParserService {
    /**
     * Parse a file buffer into plain text.
     * @param {Buffer} buffer - Raw file contents
     * @param {string} mimeType - MIME type of the file
     * @returns {{ text: string, pageCount: number, warnings: string[] }}
     */
    async parse(buffer, mimeType) {
        if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
            throw new DocumentParseError('Empty or invalid file buffer', 'EMPTY_FILE');
        }

        try {
            switch (mimeType) {
                case 'application/pdf':
                    return await this._parsePdf(buffer);
                case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
                    return await this._parseDocx(buffer);
                default:
                    throw new DocumentParseError(
                        `Unsupported file type: ${mimeType}. Supported: PDF, DOCX.`,
                        'UNSUPPORTED_TYPE'
                    );
            }
        } catch (err) {
            if (err instanceof DocumentParseError) throw err;
            throw new DocumentParseError(`Parse failed: ${err.message}`, 'PARSE_FAILED');
        }
    }

    async _parsePdf(buffer) {
        const result = await pdfParse(buffer);
        return this._wrapResult(result.text, result.numpages);
    }

    async _parseDocx(buffer) {
        const result = await mammoth.extractRawText({ buffer });
        return this._wrapResult(result.value, 1);
    }

    _wrapResult(rawText, pageCount) {
        const warnings = [];
        const text = (rawText || '').replace(/\r\n/g, '\n').trim();

        if (text.length < 500) {
            warnings.push(
                'Document appears to be scanned or contains very little text. ' +
                'Text extraction yielded < 500 characters. Consider re-uploading a text-based PDF.'
            );
        }

        return { text, pageCount: pageCount || 1, warnings };
    }
}

module.exports = { DocumentParserService, DocumentParseError };
