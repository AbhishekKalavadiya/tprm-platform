/**
 * =============================================================================
 * Evidence Extraction Service (Evidence Intelligence)
 * =============================================================================
 *
 * Extracts structured findings from compliance documents using LLM.
 * Routes all LLM calls through the z.ai provider's _callWithRetry method
 * (same path AI Validation uses) to avoid rate-limit issues.
 *
 * Flow:
 *   1. Detect document type from first chunks
 *   2. Extract structured findings (controls, exceptions, metadata)
 *   3. Store results in DocumentIntelligence model
 */

const fs = require('fs');
const { getLLMProvider } = require('./llmProvider.service');
const RetrievalService = require('./retrieval.service');
const { countTokens } = require('../utils/tokenCounter');
const { estimateCost } = require('../utils/costCalculator');
const {
    buildDocTypePrompt,
    buildExtractionPrompt
} = require('../utils/extractionPromptBuilder');

class EvidenceExtractionService {
    constructor(db) {
        this.db = db;
        this.DocumentIntelligence = db.models.DocumentIntelligence || require('../models/DocumentIntelligence')(db);
        this.SanitizedDocument = db.models.SanitizedDocument || require('../models/SanitizedDocument')(db);
        this.Vendor = db.models.Vendor || require('../../vendors/models/Vendor')(db);

        this.provider = null;
    }

    _getProvider() {
        if (!this.provider) this.provider = getLLMProvider();
        return this.provider;
    }

    /**
     * Make an LLM call through the provider's retry mechanism — same path as AI Validation.
     */
    async _llmCall(provider, messages, maxTokens = 4096) {
        return provider._callWithRetry(async () => {
            const response = await provider._client.chat.completions.create({
                model: provider.modelName,
                temperature: 0.1,
                max_tokens: maxTokens,
                response_format: { type: 'json_object' },
                messages
            });
            return response;
        });
    }

    /**
     * Run full evidence extraction on a sanitized document.
     */
    async extract(sanitizedDocId, assessmentId, userId) {
        const sanitizedDoc = await this.SanitizedDocument.findById(sanitizedDocId);
        if (!sanitizedDoc) throw new Error('Sanitized document not found');
        if (!sanitizedDoc.approved) throw new Error('Sanitized document must be approved first');

        // Read sanitized text
        let sanitizedText = sanitizedDoc.sanitizedTextContent;
        if (!sanitizedText && sanitizedDoc.sanitizedTextPath) {
            sanitizedText = fs.readFileSync(sanitizedDoc.sanitizedTextPath, 'utf-8');
        }
        if (!sanitizedText) throw new Error('Sanitized text not available');

        // Create intelligence record
        const intel = await this.DocumentIntelligence.create({
            sanitizedDocumentId: sanitizedDocId,
            assessmentId,
            vendorId: sanitizedDoc.vendorId,
            status: 'extracting',
            extractedBy: userId
        });

        const provider = this._getProvider();
        const pricing = provider.getPricing();

        try {
            // Chunk the document
            const retrieval = new RetrievalService();
            const chunks = retrieval.chunk(sanitizedText);

            if (chunks.length === 0) {
                intel.status = 'failed';
                intel.error = 'No content to extract from';
                await intel.save();
                return intel;
            }

            // Step 1: Detect document type using first 3 chunks
            const firstChunksText = chunks.slice(0, 3).map(c => c.text).join('\n\n');
            const docTypePrompt = buildDocTypePrompt(firstChunksText);

            console.log(`[EvidenceExtraction] Detecting document type...`);
            const docTypeResult = await this._llmCall(provider, [
                { role: 'system', content: docTypePrompt.systemPrompt + '\n\nRespond with JSON:\n' + JSON.stringify(docTypePrompt.responseSchema, null, 2) },
                { role: 'user', content: docTypePrompt.userPrompt }
            ], 500);

            const docTypeUsage = docTypeResult.usage || {};
            intel.cost.inputTokens += docTypeUsage.prompt_tokens || 0;
            intel.cost.outputTokens += docTypeUsage.completion_tokens || 0;

            let docType = 'other';
            try {
                const dtParsed = JSON.parse(docTypeResult.choices[0].message.content);
                if (dtParsed.confidence >= 0.5) {
                    docType = dtParsed.document_type;
                }
            } catch { /* keep default */ }

            console.log(`[EvidenceExtraction] Detected document type: ${docType}`);
            intel.documentMeta.documentType = docType;

            // Update SanitizedDocument with detected type
            sanitizedDoc.documentType = docType;
            await sanitizedDoc.save();

            // Step 2: Extract findings in batches of chunks
            const CHUNKS_PER_BATCH = 4;
            const allFindings = [];
            let metadata = {};
            const totalBatches = Math.ceil(chunks.length / CHUNKS_PER_BATCH);

            for (let i = 0; i < chunks.length; i += CHUNKS_PER_BATCH) {
                const batchNum = Math.floor(i / CHUNKS_PER_BATCH) + 1;
                const batchChunks = chunks.slice(i, i + CHUNKS_PER_BATCH);
                const extractionPrompt = buildExtractionPrompt(docType, batchChunks);

                console.log(`[EvidenceExtraction] Extracting batch ${batchNum}/${totalBatches}...`);
                const extractResult = await this._llmCall(provider, [
                    { role: 'system', content: extractionPrompt.systemPrompt + '\n\nRespond with JSON:\n' + JSON.stringify(extractionPrompt.responseSchema, null, 2) },
                    { role: 'user', content: extractionPrompt.userPrompt }
                ], 8192);

                const batchUsage = extractResult.usage || {};
                intel.cost.inputTokens += batchUsage.prompt_tokens || 0;
                intel.cost.outputTokens += batchUsage.completion_tokens || 0;

                try {
                    const parsed = JSON.parse(extractResult.choices[0].message.content);

                    // Merge metadata (first batch wins for most fields)
                    if (parsed.metadata && Object.keys(metadata).length === 0) {
                        metadata = parsed.metadata;
                    }

                    if (Array.isArray(parsed.findings)) {
                        allFindings.push(...parsed.findings);
                    }
                } catch (parseErr) {
                    console.warn(`[EvidenceExtraction] Batch ${batchNum} parse failed: ${parseErr.message}`);
                }

                // Save progress after each batch
                await intel.save();
            }

            // Deduplicate findings by control_id
            const seen = new Set();
            const dedupedFindings = [];
            for (const f of allFindings) {
                const key = f.control_id || f.description?.substring(0, 50);
                if (!seen.has(key)) {
                    seen.add(key);
                    dedupedFindings.push(f);
                }
            }

            // Store metadata
            if (metadata.auditor_firm) intel.documentMeta.auditorFirm = metadata.auditor_firm;
            if (metadata.audit_period_start) {
                try { intel.documentMeta.auditPeriodStart = new Date(metadata.audit_period_start); } catch {}
            }
            if (metadata.audit_period_end) {
                try { intel.documentMeta.auditPeriodEnd = new Date(metadata.audit_period_end); } catch {}
            }
            if (metadata.opinion_type) intel.documentMeta.opinionType = metadata.opinion_type;
            if (Array.isArray(metadata.subservice_organizations)) {
                intel.documentMeta.subserviceOrganizations = metadata.subservice_organizations.map(s => ({
                    name: s.name || '[MASKED]',
                    method: s.method || 'carve_out'
                }));
            }
            if (Array.isArray(metadata.trust_service_categories)) {
                intel.documentMeta.trustServiceCategories = metadata.trust_service_categories;
            }
            if (metadata.total_controls_tested != null) intel.documentMeta.totalControlsTested = metadata.total_controls_tested;
            if (metadata.total_exceptions != null) intel.documentMeta.totalExceptions = metadata.total_exceptions;

            // Store normalized findings
            intel.findings = dedupedFindings.map(f => ({
                controlId: f.control_id || null,
                controlObjective: f.control_objective || null,
                result: f.result || 'not_tested',
                description: f.description || '',
                managementResponse: f.management_response || null,
                evidenceQuote: f.evidence_quote || null,
                severity: f.severity || 'Info'
            }));

            intel.cost.estimatedUsd = estimateCost({
                inputTokens: intel.cost.inputTokens,
                outputTokens: intel.cost.outputTokens,
                pricing
            });

            intel.status = 'extracted';
            await intel.save();

            console.log(`[EvidenceExtraction] Extracted ${intel.findings.length} findings from ${docType} document (cost: $${intel.cost.estimatedUsd.toFixed(4)})`);

            return intel;
        } catch (err) {
            intel.status = 'failed';
            intel.error = err.message;
            await intel.save();
            throw err;
        }
    }

    async getLatestForVendor(vendorId) {
        return this.DocumentIntelligence.findOne({ vendorId })
            .sort({ createdAt: -1 })
            .lean();
    }

    async getAllForVendor(vendorId) {
        return this.DocumentIntelligence.find({ vendorId })
            .sort({ createdAt: -1 })
            .lean();
    }

    async getForAssessment(assessmentId) {
        return this.DocumentIntelligence.findOne({ assessmentId })
            .sort({ createdAt: -1 })
            .lean();
    }
}

module.exports = EvidenceExtractionService;
