/**
 * =============================================================================
 * Block Segmenter Service (LLM Validation Module)
 * =============================================================================
 *
 * Splits extracted document text into typed blocks before sanitization.
 * Each block carries metadata (type, page hint, offsets) so detection
 * passes can work on focused text units instead of one massive string.
 *
 * NOTE: Currently designed for SOC reports. In future, this will support
 * uploading any document type (ISO 27001, PCI DSS, custom policies, etc.)
 */

const { SOC_SECTION_PATTERNS } = require('../utils/socDictionary');

class BlockSegmenterService {
    /**
     * Segment extracted text into typed blocks.
     * @param {string} text - Full extracted text from documentParser
     * @param {object} options - { pageCount }
     * @returns {Block[]} Array of { blockIndex, blockType, text, startOffset, endOffset, pageHint, sectionLabel }
     */
    segment(text, options = {}) {
        if (!text || !text.trim()) return [];

        const lines = text.split('\n');
        const rawBlocks = [];
        let currentBlock = { type: 'paragraph', lines: [], sectionLabel: '', startLine: 0 };

        // Pre-compute line start offsets
        const lineOffsets = [];
        let offset = 0;
        for (const line of lines) {
            lineOffsets.push(offset);
            offset += line.length + 1; // +1 for \n
        }

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            const trimmed = line.trim();

            // Empty line — flush current block, start new paragraph
            if (!trimmed) {
                if (currentBlock.lines.length > 0) {
                    rawBlocks.push(this._finalizeBlock(currentBlock, lineOffsets, lines));
                    currentBlock = { type: 'paragraph', lines: [], sectionLabel: currentBlock.sectionLabel, startLine: i + 1 };
                }
                continue;
            }

            // Check if this line is a section heading
            const isHeading = this._isHeading(trimmed);
            if (isHeading) {
                // Flush previous block
                if (currentBlock.lines.length > 0) {
                    rawBlocks.push(this._finalizeBlock(currentBlock, lineOffsets, lines));
                }
                // Create heading block
                rawBlocks.push({
                    blockType: 'heading',
                    text: trimmed,
                    startOffset: lineOffsets[i],
                    endOffset: lineOffsets[i] + line.length,
                    sectionLabel: trimmed,
                    lineStart: i,
                    lineEnd: i
                });
                currentBlock = { type: 'paragraph', lines: [], sectionLabel: trimmed, startLine: i + 1 };
                continue;
            }

            // Check if this line looks like a table row (contains multiple | or tab separators)
            if (this._isTableRow(trimmed)) {
                if (currentBlock.type !== 'table_row' && currentBlock.lines.length > 0) {
                    rawBlocks.push(this._finalizeBlock(currentBlock, lineOffsets, lines));
                    currentBlock = { type: 'table_row', lines: [], sectionLabel: currentBlock.sectionLabel, startLine: i };
                }
                currentBlock.type = 'table_row';
                currentBlock.lines.push(i);
                continue;
            }

            // Check if this line is a list item
            if (this._isListItem(trimmed)) {
                if (currentBlock.type !== 'list_item' && currentBlock.lines.length > 0) {
                    rawBlocks.push(this._finalizeBlock(currentBlock, lineOffsets, lines));
                    currentBlock = { type: 'list_item', lines: [], sectionLabel: currentBlock.sectionLabel, startLine: i };
                }
                currentBlock.type = 'list_item';
                currentBlock.lines.push(i);
                continue;
            }

            // Default: paragraph
            if (currentBlock.type !== 'paragraph' && currentBlock.lines.length > 0) {
                rawBlocks.push(this._finalizeBlock(currentBlock, lineOffsets, lines));
                currentBlock = { type: 'paragraph', lines: [], sectionLabel: currentBlock.sectionLabel, startLine: i };
            }
            currentBlock.type = 'paragraph';
            currentBlock.lines.push(i);
        }

        // Flush last block
        if (currentBlock.lines.length > 0) {
            rawBlocks.push(this._finalizeBlock(currentBlock, lineOffsets, lines));
        }

        // Assign block indices and page hints
        const pageCount = options.pageCount || 1;
        const totalChars = text.length;

        return rawBlocks.map((block, idx) => ({
            blockIndex: idx,
            blockType: block.blockType,
            text: block.text,
            startOffset: block.startOffset,
            endOffset: block.endOffset,
            sectionLabel: block.sectionLabel || '',
            pageHint: pageCount > 1
                ? Math.min(pageCount, Math.floor((block.startOffset / totalChars) * pageCount) + 1)
                : 1
        }));
    }

    /**
     * Reassemble blocks back into full text after per-block sanitization.
     * @param {Block[]} blocks - Array of blocks with .text property (sanitized)
     * @returns {string}
     */
    reassemble(blocks) {
        return blocks.map(b => b.text).join('\n\n');
    }

    // =========================================================================
    // Internal helpers
    // =========================================================================

    _finalizeBlock(current, lineOffsets, lines) {
        const lineIndices = current.lines;
        const firstLine = lineIndices[0];
        const lastLine = lineIndices[lineIndices.length - 1];
        const blockText = lineIndices.map(i => lines[i]).join('\n');

        return {
            blockType: current.type,
            text: blockText,
            startOffset: lineOffsets[firstLine],
            endOffset: lineOffsets[lastLine] + lines[lastLine].length,
            sectionLabel: current.sectionLabel || ''
        };
    }

    _isHeading(line) {
        // SOC-specific section patterns
        for (const pattern of SOC_SECTION_PATTERNS) {
            if (pattern.test(line)) return true;
        }
        // Markdown-style heading
        if (/^#{1,4}\s+/.test(line)) return true;
        // ALL-CAPS heading (at least 4 chars, mostly uppercase letters)
        if (line.length >= 4 && line.length <= 120) {
            const upper = line.replace(/[^A-Za-z]/g, '');
            if (upper.length >= 4 && upper === upper.toUpperCase()) return true;
        }
        return false;
    }

    _isTableRow(line) {
        // Tab-separated with 2+ tabs, or pipe-separated with 2+ pipes
        const tabCount = (line.match(/\t/g) || []).length;
        const pipeCount = (line.match(/\|/g) || []).length;
        return tabCount >= 2 || pipeCount >= 2;
    }

    _isListItem(line) {
        return /^(?:[-*+]|\d+[.)]\s|[a-z][.)]\s|[ivxlcdm]+[.)]\s)/i.test(line);
    }
}

module.exports = BlockSegmenterService;
