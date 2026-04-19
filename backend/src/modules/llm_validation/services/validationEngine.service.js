/**
 * =============================================================================
 * Validation Engine Service (LLM Validation Module)
 * =============================================================================
 *
 * Orchestrates the full validation pipeline:
 *   upload → parse → sanitize → (user approves) → retrieve → LLM validate → write suggestions
 *
 * Handles: budget cap, status change mid-run, reassessment lock,
 *          preserve accepted suggestions, stale job reaping.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { DocumentParserService, DocumentParseError } = require('./documentParser.service');
const SanitizationService = require('./sanitization.service');
const RetrievalService = require('./retrieval.service');
const { getLLMProvider } = require('./llmProvider.service');
const { countTokens } = require('../utils/tokenCounter');
const { estimateCost, projectCallCost } = require('../utils/costCalculator');

class ValidationEngineService {
    constructor(db) {
        this.db = db;
        this.ValidationJob = db.models.ValidationJob || require('../models/ValidationJob')(db);
        this.SanitizedDocument = db.models.SanitizedDocument || require('../models/SanitizedDocument')(db);
        this.Assessment = db.models.Assessment || require('../../assessments/models/Assessment')(db);
        this.Vendor = db.models.Vendor || require('../../vendors/models/Vendor')(db);

        this.Detection = db.models.Detection || require('../models/Detection')(db);

        this.parser = new DocumentParserService();
        this.provider = null; // initialized lazily on first use

        // Rate-limiting: default 15 RPM for z.ai (higher limits than Gemini free-tier)
        this._rpmLimit = Number(process.env.LLM_VALIDATION_RPM_LIMIT) || 15;
        this._minDelayMs = Math.ceil(60000 / this._rpmLimit); // e.g. 4000ms for 15 RPM
        this._lastCallTime = 0;
        this._pass2Enabled = process.env.LLM_VALIDATION_PASS2_ENABLED !== 'false';
    }

    _getProvider() {
        if (!this.provider) {
            this.provider = getLLMProvider();
        }
        return this.provider;
    }

    /** Sleep helper */
    _sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Rate-limited LLM call with retry + exponential backoff.
     * Respects RPM quota and automatically retries 429 / 503 errors.
     */
    async _rateLimitedCall(fn, questionLabel = '') {
        const maxRetries = Number(process.env.LLM_VALIDATION_MAX_RETRIES) || 3;

        // Enforce minimum delay between calls
        const now = Date.now();
        const elapsed = now - this._lastCallTime;
        if (elapsed < this._minDelayMs) {
            const waitMs = this._minDelayMs - elapsed;
            console.log(`[ValidationEngine] Rate limit: waiting ${(waitMs / 1000).toFixed(1)}s before next call${questionLabel ? ` (${questionLabel})` : ''}`);
            await this._sleep(waitMs);
        }

        let lastErr;
        for (let attempt = 0; attempt <= maxRetries; attempt++) {
            try {
                this._lastCallTime = Date.now();
                return await fn();
            } catch (err) {
                lastErr = err;
                const msg = err.message || '';
                const isRetryable = msg.includes('429') || msg.includes('503') || msg.includes('Too Many Requests') || msg.includes('Service Unavailable');

                if (!isRetryable || attempt === maxRetries) {
                    throw err;
                }

                // Parse retryDelay from error if available, otherwise use exponential backoff
                let backoffMs;
                const retryMatch = msg.match(/retryDelay.*?(\d+)s/i) || msg.match(/retry in (\d+(?:\.\d+)?)s/i);
                if (retryMatch) {
                    backoffMs = Math.ceil(parseFloat(retryMatch[1]) * 1000) + 1000; // add 1s buffer
                } else {
                    backoffMs = Math.min(15000 * Math.pow(2, attempt), 120000); // 15s, 30s, 60s, cap 120s
                }

                console.warn(`[ValidationEngine] Retryable error for ${questionLabel} (attempt ${attempt + 1}/${maxRetries}), waiting ${(backoffMs / 1000).toFixed(0)}s: ${msg.substring(0, 120)}`);
                await this._sleep(backoffMs);
            }
        }
        throw lastErr;
    }

    // =========================================================================
    // Step 1: Upload + Sanitize
    // =========================================================================

    /**
     * Process an uploaded file: parse → sanitize → store sanitized text → create SanitizedDocument.
     * Deletes original upload after successful sanitization.
     *
     * @param {Object} assessment - Mongoose assessment document
     * @param {Object} vendor - Mongoose vendor document (or lean)
     * @param {Object} file - Multer file object { path, originalname, mimetype, size }
     * @param {string} userId - User who triggered the upload
     * @returns {{ job, sanitizedDoc }}
     */
    async uploadAndSanitize(assessment, vendor, file, userId) {
        // Create the validation job
        const job = await this.ValidationJob.create({
            assessmentId: assessment._id,
            vendorId: vendor._id,
            status: 'sanitizing',
            assessmentStatusAtStart: assessment.status,
            cost: {
                budgetCapUsd: Number(process.env.LLM_VALIDATION_BUDGET_USD_PER_JOB) || 1.0
            },
            startedBy: userId
        });

        try {
            // Parse
            const fileBuffer = fs.readFileSync(file.path);
            const parsed = await this.parser.parse(fileBuffer, file.mimetype);

            // Sanitize (fully local — no LLM calls, no external API)
            // Pass PDF metadata terms so author/title/keywords are added to deny-list
            const sanitizer = new SanitizationService();
            const sanitized = await sanitizer.sanitize(parsed.text, vendor, {
                pageCount: parsed.pageCount,
                pdfMetadataTerms: parsed.pdfMetadataTerms || []
            });

            // Store sanitized text to disk
            const tenantId = this.db.name || 'default';
            const docDir = path.join(
                os.tmpdir(), 'uploads', 'llm-validation', tenantId, assessment._id.toString()
            );
            fs.mkdirSync(docDir, { recursive: true });
            const docId = job._id.toString();
            const txtPath = path.join(docDir, `${docId}.txt`);
            fs.writeFileSync(txtPath, sanitized.text, 'utf-8');

            // Delete original upload
            try { fs.unlinkSync(file.path); } catch { /* best effort */ }

            // Retention
            const retentionDays = Number(process.env.LLM_VALIDATION_SANITIZED_RETENTION_DAYS) || 15;

            // Create SanitizedDocument record
            const sanitizedDoc = await this.SanitizedDocument.create({
                assessmentId: assessment._id,
                vendorId: vendor._id,
                originalFileName: file.originalname,
                originalMimeType: file.mimetype,
                originalSizeBytes: file.size,
                sanitizedTextPath: txtPath,
                sanitizedTextContent: sanitized.text,
                maskingMetadata: sanitized.metadata,
                statistics: sanitized.statistics,
                expiresAt: new Date(Date.now() + retentionDays * 24 * 60 * 60 * 1000)
            });

            // Store individual detection records for audit trail
            if (sanitized.detections && sanitized.detections.length > 0) {
                const detectionDocs = sanitized.detections.map(d => ({
                    sanitizedDocumentId: sanitizedDoc._id,
                    ...d
                }));
                await this.Detection.insertMany(detectionDocs).catch(err => {
                    console.warn('[ValidationEngine] Detection record insert failed (non-fatal):', err.message);
                });
            }

            // Update job
            job.sanitizedDocumentId = sanitizedDoc._id;
            job.status = 'awaiting_approval';
            await job.save();

            return { job, sanitizedDoc, parseWarnings: parsed.warnings };
        } catch (err) {
            job.status = 'failed';
            job.error = err.message;
            await job.save();
            // Clean up original if still present
            try { fs.unlinkSync(file.path); } catch { /* ignore */ }
            throw err;
        }
    }

    // =========================================================================
    // Step 2: Approve Sanitization
    // =========================================================================

    async approveSanitization(docId, userId) {
        const doc = await this.SanitizedDocument.findById(docId);
        if (!doc) throw new Error('SanitizedDocument not found');
        if (doc.approved) throw new Error('Already approved');

        const minConf = Number(process.env.LLM_VALIDATION_MIN_CONFIDENCE_AUTO_APPROVE) || 0.9;
        if (doc.statistics.confidenceScore < minConf) {
            // Still allow if user explicitly approves — they've seen the warnings
        }

        doc.approved = true;
        doc.approvedBy = userId;
        doc.approvedAt = new Date();
        await doc.save();

        return doc;
    }

    // =========================================================================
    // Step 3: Run Validation
    // =========================================================================

    /**
     * Run LLM validation against all assessment responses.
     * This is the long-running operation — each question triggers one LLM call.
     */
    async runValidation(jobId, userId) {
        const job = await this.ValidationJob.findById(jobId);
        if (!job) throw new Error('ValidationJob not found');
        if (job.status === 'running') throw new Error('Job is already running');

        // Concurrency check
        const maxConcurrent = Number(process.env.LLM_VALIDATION_MAX_CONCURRENT_JOBS_PER_TENANT) || 3;
        const runningCount = await this.ValidationJob.countDocuments({ status: 'running' });
        if (runningCount >= maxConcurrent) {
            throw new Error(`Max concurrent jobs reached (${maxConcurrent}). Please wait.`);
        }

        // Load sanitized document
        const sanitizedDoc = await this.SanitizedDocument.findById(job.sanitizedDocumentId);
        if (!sanitizedDoc || !sanitizedDoc.approved) {
            throw new Error('Sanitized document not found or not approved');
        }

        // Read sanitized text
        let sanitizedText;
        try {
            sanitizedText = sanitizedDoc.sanitizedTextContent || fs.readFileSync(sanitizedDoc.sanitizedTextPath, 'utf-8');
        } catch {
            throw new Error('Sanitized text file not found or not accessible');
        }

        // Load assessment fresh
        const assessment = await this.Assessment.findById(job.assessmentId);
        if (!assessment) throw new Error('Assessment not found');

        // Status gate
        const allowedStatuses = ['Submitted', 'Under Review'];
        if (!allowedStatuses.includes(assessment.status)) {
            throw new Error(`Assessment status "${assessment.status}" not valid for validation`);
        }

        // Load vendor for open-risk lock check
        const FindingPromotionService = require('../../risks/services/findingPromotion.service');
        const findingPromotion = new FindingPromotionService(this.db);

        // Get provider
        const provider = this._getProvider();
        const pricing = provider.getPricing();

        // Build BM25 index
        const retrieval = new RetrievalService();
        const chunks = retrieval.chunk(sanitizedText);
        retrieval.buildIndex(chunks);

        // Load questionnaire for question text
        const Questionnaire = this.db.models.Questionnaire || require('../../assessments/models/Questionnaire')(this.db);
        const questionnaire = await Questionnaire.findById(assessment.questionnaireId).lean();
        const questionTextMap = {};
        if (questionnaire && Array.isArray(questionnaire.questions)) {
            for (const q of questionnaire.questions) {
                const key = q.questionId || (q._id && q._id.toString());
                if (key) questionTextMap[key] = q.text || q.questionText || q.label || 'Question';
            }
        }

        // Build category map for section-aware retrieval (v3)
        const questionCategoryMap = {};
        if (questionnaire && Array.isArray(questionnaire.questions)) {
            for (const q of questionnaire.questions) {
                const key = q.questionId || (q._id && q._id.toString());
                if (key) questionCategoryMap[key] = q.category || 'General';
            }
        }

        // Mark running
        job.status = 'running';
        job.progress.questionsTotal = assessment.responses.length;
        job.progress.questionsDone = 0;
        await job.save();

        // Get open risks for dedup lock
        const vendorId = assessment.vendorId._id || assessment.vendorId;
        const questionIds = assessment.responses.map(r => r.questionId);
        const openRisksMap = await findingPromotion.getOpenRisksByQuestion(vendorId, questionIds);

        // =====================================================================
        // Group questions into batches by category for efficient LLM calls
        // =====================================================================

        const MAX_BATCH_SIZE = Number(process.env.LLM_VALIDATION_BATCH_SIZE) || 4;

        // Filter eligible questions (skip accepted, open-risk)
        const eligible = [];
        for (let i = 0; i < assessment.responses.length; i++) {
            const resp = assessment.responses[i];
            if (resp.llmSuggestion && resp.llmSuggestion.status === 'accepted') {
                job.progress.questionsDone++;
                continue;
            }
            if (openRisksMap[resp.questionId]) {
                job.progress.questionsDone++;
                continue;
            }
            eligible.push({ index: i, resp });
        }
        await job.save();

        // Group eligible questions by category
        const categoryGroups = {};
        for (const item of eligible) {
            const cat = questionCategoryMap[item.resp.questionId] || 'General';
            if (!categoryGroups[cat]) categoryGroups[cat] = [];
            categoryGroups[cat].push(item);
        }

        // Build batches (max MAX_BATCH_SIZE per batch, same category)
        const batches = [];
        for (const [category, items] of Object.entries(categoryGroups)) {
            for (let b = 0; b < items.length; b += MAX_BATCH_SIZE) {
                batches.push({
                    category,
                    items: items.slice(b, b + MAX_BATCH_SIZE)
                });
            }
        }

        console.log(`[ValidationEngine] ${eligible.length} questions → ${batches.length} batches (max ${MAX_BATCH_SIZE}/batch)`);

        // Process batches
        let aborted = false;
        let questionsProcessed = 0;

        for (const batch of batches) {
            // Re-check assessment status periodically
            if (questionsProcessed > 0 && questionsProcessed % 5 === 0) {
                const freshAssessment = await this.Assessment.findById(assessment._id).select('status').lean();
                if (!freshAssessment || !allowedStatuses.includes(freshAssessment.status)) {
                    job.status = 'completed_partial';
                    job.error = `Assessment status changed to "${freshAssessment?.status}" during validation`;
                    aborted = true;
                    break;
                }
            }

            // Budget cap check for the batch
            const batchTokenEstimate = batch.items.reduce((sum, item) => {
                const qText = questionTextMap[item.resp.questionId] || '';
                const aText = typeof item.resp.answer === 'string' ? item.resp.answer : JSON.stringify(item.resp.answer || '');
                return sum + countTokens(qText + aText);
            }, 0) + (this.topKChunkTokens(chunks) || 3500);
            const passMultiplier = this._pass2Enabled ? 1.5 : 1; // Batching reduces Pass 2 overhead
            const estimatedBatchCost = projectCallCost({
                estimatedInputTokens: batchTokenEstimate * passMultiplier,
                estimatedOutputTokens: 500 * batch.items.length * passMultiplier,
                pricing
            });
            if (job.cost.estimatedUsd + estimatedBatchCost > job.cost.budgetCapUsd) {
                job.status = 'aborted_budget';
                job.error = `Budget cap $${job.cost.budgetCapUsd} reached at batch (${questionsProcessed}/${eligible.length} questions done)`;
                aborted = true;
                break;
            }

            // Retrieve chunks once for the batch (combined query from all questions)
            const combinedQuery = batch.items.map(item => {
                const qText = questionTextMap[item.resp.questionId] || item.resp.questionId;
                const aText = typeof item.resp.answer === 'string' ? item.resp.answer : JSON.stringify(item.resp.answer || '');
                return qText + ' ' + aText;
            }).join(' ');
            const topChunks = retrieval.retrieveTopK(combinedQuery, { questionCategory: batch.category });

            // No-match fallback — if no chunks found, mark all questions in batch as not_found
            if (topChunks.length === 0) {
                for (const item of batch.items) {
                    assessment.responses[item.index].llmSuggestion = {
                        jobId: job._id,
                        socStatus: 'not_found',
                        findingType: 'none',
                        severity: 'None',
                        description: 'No relevant sections found in the SOC report for this question.',
                        evidenceQuote: null, socSection: null, conflictDetail: null,
                        status: 'pending', createdAt: new Date()
                    };
                    job.progress.questionsDone++;
                    questionsProcessed++;
                }
                await job.save();
                continue;
            }

            // Build batch questions array
            const batchQuestions = batch.items.map(item => ({
                id: item.resp.questionId,
                text: questionTextMap[item.resp.questionId] || item.resp.questionId,
                vendorAnswer: typeof item.resp.answer === 'string' ? item.resp.answer : JSON.stringify(item.resp.answer || '')
            }));

            // ---- LLM Call: Batch or Single ----
            const useBatch = batch.items.length > 1 && typeof provider.analyzeBatch === 'function';

            try {
                let pass1Results = {}; // questionId → { finding, analysis, hallucinated, error }

                if (useBatch) {
                    // Batch call
                    const batchResult = await this._rateLimitedCall(
                        () => provider.analyzeBatch({
                            questions: batchQuestions,
                            chunks: topChunks,
                            assessmentId: assessment._id.toString(),
                            sanitizedText
                        }),
                        `Batch[${batch.category}] ${batchQuestions.map(q => q.id).join(',')}`
                    );

                    job.cost.inputTokens += batchResult.inputTokens || 0;
                    job.cost.outputTokens += batchResult.outputTokens || 0;
                    job.cost.estimatedUsd = estimateCost({
                        inputTokens: job.cost.inputTokens,
                        outputTokens: job.cost.outputTokens,
                        pricing
                    });

                    if (batchResult.results) {
                        pass1Results = batchResult.results;
                        console.log(`[ValidationEngine] Batch[${batch.category}] → ${Object.keys(pass1Results).length}/${batchQuestions.length} results`);
                    }

                    if (batchResult.error) {
                        console.warn(`[ValidationEngine] Batch[${batch.category}] error: ${batchResult.error}, falling back to individual calls`);
                        pass1Results = {};
                    }
                }

                // Process each question (individual call if not batched or missing from batch)
                for (const item of batch.items) {
                    const resp = item.resp;
                    const questionText = questionTextMap[resp.questionId] || resp.questionId;
                    const answerText = typeof resp.answer === 'string' ? resp.answer : JSON.stringify(resp.answer || '');

                    let pass1Result = pass1Results[resp.questionId];

                    // Fallback: individual call if batch didn't return this question
                    if (!pass1Result) {
                        try {
                            pass1Result = await this._rateLimitedCall(
                                () => provider.analyze({
                                    question: questionText,
                                    vendorAnswer: answerText,
                                    chunks: topChunks,
                                    assessmentId: assessment._id.toString(),
                                    sanitizedText
                                }),
                                `Q ${resp.questionId} P1`
                            );
                            job.cost.inputTokens += pass1Result.inputTokens || 0;
                            job.cost.outputTokens += pass1Result.outputTokens || 0;
                            job.cost.estimatedUsd = estimateCost({
                                inputTokens: job.cost.inputTokens,
                                outputTokens: job.cost.outputTokens,
                                pricing
                            });
                        } catch (err) {
                            console.error(`[ValidationEngine] Individual call failed for Q ${resp.questionId}:`, err.message);
                            pass1Result = { finding: null, analysis: null, inputTokens: 0, outputTokens: 0, error: 'call_failed' };
                        }
                    }

                    console.log(`[ValidationEngine] Q ${resp.questionId} P1 → finding=${pass1Result.finding ? pass1Result.finding.findingType + '/' + pass1Result.finding.severity : 'null'}, hallucinated=${!!pass1Result.hallucinated}, error=${pass1Result.error || 'none'}`);

                    const warnUsd = Number(process.env.LLM_VALIDATION_BUDGET_WARN_USD) || 0.50;
                    if (job.cost.estimatedUsd >= warnUsd) {
                        console.warn(`[ValidationEngine] Job ${job._id} cost warning: $${job.cost.estimatedUsd.toFixed(4)}`);
                    }

                    // ---- Pass 2: Verification (smart targeting) ----
                    let finalAnalysis = pass1Result.analysis || {};
                    let finalFinding = pass1Result.finding;
                    let pass2Used = false;

                    const pass1Status = (pass1Result.analysis || {}).socStatus;
                    const pass1Confidence = (pass1Result.analysis || {}).confidence || 0;
                    const needsVerification = pass1Status === 'found_conflicting'
                        || pass1Status === 'not_found'
                        || (pass1Status === 'found_consistent' && pass1Confidence < 0.85);

                    const shouldRunPass2 = this._pass2Enabled
                        && !pass1Result.error
                        && pass1Result.analysis
                        && typeof provider.verify === 'function'
                        && needsVerification;

                    if (!shouldRunPass2 && this._pass2Enabled && !pass1Result.error && pass1Result.analysis) {
                        console.log(`[ValidationEngine] Q ${resp.questionId} P2 skipped (${pass1Status}, confidence=${pass1Confidence})`);
                    }

                    if (shouldRunPass2) {
                        const pass2EstCost = projectCallCost({
                            estimatedInputTokens: (pass1Result.inputTokens || 500) + 200,
                            estimatedOutputTokens: 500,
                            pricing
                        });
                        const canAffordPass2 = (job.cost.estimatedUsd + pass2EstCost) <= job.cost.budgetCapUsd;

                        if (canAffordPass2) {
                            try {
                                const pass1ForVerification = {
                                    soc_status: finalAnalysis.socStatus,
                                    severity: finalFinding ? finalFinding.severity : 'None',
                                    description: finalAnalysis.description,
                                    evidence_quote: finalAnalysis.evidenceQuote,
                                    soc_section: finalAnalysis.socSection,
                                    conflict_detail: finalAnalysis.conflictDetail,
                                    controls_mapped: finalAnalysis.controlsMapped,
                                    confidence: finalAnalysis.confidence
                                };

                                const pass2Result = await this._rateLimitedCall(
                                    () => provider.verify({
                                        question: questionText,
                                        vendorAnswer: answerText,
                                        chunks: topChunks,
                                        pass1Result: pass1ForVerification,
                                        sanitizedText
                                    }),
                                    `Q ${resp.questionId} P2`
                                );

                                job.cost.inputTokens += pass2Result.inputTokens || 0;
                                job.cost.outputTokens += pass2Result.outputTokens || 0;
                                job.cost.estimatedUsd = estimateCost({
                                    inputTokens: job.cost.inputTokens,
                                    outputTokens: job.cost.outputTokens,
                                    pricing
                                });

                                if (pass2Result.verification && !pass2Result.error) {
                                    const v = pass2Result.verification;
                                    finalAnalysis = {
                                        socStatus: v.revised_soc_status || finalAnalysis.socStatus,
                                        description: v.revised_description || finalAnalysis.description,
                                        evidenceQuote: v.revised_evidence_quote !== undefined ? v.revised_evidence_quote : finalAnalysis.evidenceQuote,
                                        socSection: v.revised_soc_section !== undefined ? v.revised_soc_section : finalAnalysis.socSection,
                                        conflictDetail: v.revised_conflict_detail !== undefined ? v.revised_conflict_detail : finalAnalysis.conflictDetail,
                                        controlsMapped: v.revised_controls_mapped || finalAnalysis.controlsMapped || [],
                                        confidence: v.revised_confidence !== undefined ? v.revised_confidence : finalAnalysis.confidence
                                    };

                                    const revisedSeverity = v.revised_severity || 'None';
                                    if (v.revised_soc_status === 'found_conflicting' && revisedSeverity !== 'None') {
                                        finalFinding = {
                                            findingType: v.revised_finding_type || 'contradiction',
                                            severity: revisedSeverity,
                                            description: finalAnalysis.description,
                                            evidenceQuote: finalAnalysis.evidenceQuote,
                                            conflictDetail: finalAnalysis.conflictDetail,
                                            controlsMapped: finalAnalysis.controlsMapped,
                                            confidence: finalAnalysis.confidence
                                        };
                                    } else {
                                        finalFinding = null;
                                    }

                                    pass2Used = true;
                                    console.log(`[ValidationEngine] Q ${resp.questionId} P2 → verified=${v.verified}, revised_status=${v.revised_soc_status}`);
                                }

                                if (pass2Result.hallucinated) {
                                    job.suggestionsDropped++;
                                    console.warn(`[ValidationEngine] Q ${resp.questionId} P2: revised quote hallucinated, using P1 result`);
                                    finalAnalysis = pass1Result.analysis || {};
                                    finalFinding = pass1Result.finding;
                                    pass2Used = false;
                                }
                            } catch (pass2Err) {
                                console.warn(`[ValidationEngine] Q ${resp.questionId} P2 failed, using P1: ${pass2Err.message}`);
                            }
                        }
                    }

                    // Handle Pass 1 hallucination (only if Pass 2 didn't override)
                    if (pass1Result.hallucinated && !pass2Used) {
                        job.suggestionsDropped++;
                        console.warn(`[ValidationEngine] Q ${resp.questionId}: finding dropped (hallucinated quote)`);
                    }

                    if (finalFinding) {
                        job.suggestionsCreated++;
                        console.log(`[ValidationEngine] Q ${resp.questionId}: FINDING → ${finalFinding.findingType} / ${finalFinding.severity}`);
                    }

                    const socStatus = finalAnalysis.socStatus || 'not_found';
                    console.log(`[ValidationEngine] Q ${resp.questionId}: socStatus=${socStatus}, pass2=${pass2Used}`);

                    assessment.responses[item.index].llmSuggestion = {
                        jobId: job._id,
                        socStatus,
                        description: finalAnalysis.description || (pass1Result.error === 'empty_response'
                            ? 'Validation unavailable — please review manually.'
                            : 'No relevant information found in the SOC report for this question.'),
                        evidenceQuote: finalAnalysis.evidenceQuote || null,
                        socSection: finalAnalysis.socSection || null,
                        conflictDetail: finalAnalysis.conflictDetail || null,
                        findingType: finalFinding ? finalFinding.findingType : 'none',
                        severity: finalFinding ? finalFinding.severity : 'None',
                        controlsMapped: finalAnalysis.controlsMapped || [],
                        confidence: finalAnalysis.confidence || null,
                        status: 'pending',
                        createdAt: new Date()
                    };

                    job.progress.questionsDone++;
                    questionsProcessed++;
                } // end per-question in batch

            } catch (err) {
                console.error(`[ValidationEngine] Batch[${batch.category}] LLM call failed:`, err.message);

                const msg = (err.message || '').toLowerCase();
                if (msg.includes('429') || msg.includes('rate limit') || msg.includes('too many') || msg.includes('503') || msg.includes('unavailable') || msg.includes('timeout') || msg.includes('fetch failed')) {
                    job.status = 'failed';
                    job.error = `Validation stopped: zai provider is not working (${err.message}). Please wait or check your provider API limits.`;
                    aborted = true;
                    break;
                }

                // Per-question error fallback for the batch
                for (const item of batch.items) {
                    if (!assessment.responses[item.index].llmSuggestion) {
                        assessment.responses[item.index].llmSuggestion = {
                            jobId: job._id,
                            socStatus: 'not_found',
                            findingType: 'none',
                            severity: 'None',
                            description: 'Validation unavailable — please review manually.',
                            evidenceQuote: null, socSection: null, conflictDetail: null,
                            status: 'pending', createdAt: new Date()
                        };
                        job.progress.questionsDone++;
                        questionsProcessed++;
                    }
                }
            }

            await job.save();
        } // end batch loop

        // Save assessment with all suggestions
        await assessment.save();

        // Final job status
        if (!aborted) {
            job.status = job.progress.questionsDone === job.progress.questionsTotal
                ? 'completed'
                : 'completed_partial';
        }
        job.completedAt = new Date();
        await job.save();

        return job;
    }

    /**
     * Estimate total tokens in top-K chunks for budget pre-check.
     */
    topKChunkTokens(chunks) {
        const k = Number(process.env.LLM_VALIDATION_TOP_K_CHUNKS) || 10;
        return chunks.slice(0, k).reduce((sum, c) => sum + (c.tokens || countTokens(c.text)), 0);
    }

    // =========================================================================
    // Accept / Dismiss suggestions
    // =========================================================================

    async acceptSuggestion(assessmentId, questionId, userId) {
        const assessment = await this.Assessment.findById(assessmentId);
        if (!assessment) throw new Error('Assessment not found');

        const resp = assessment.responses.find(r => r.questionId === questionId);
        if (!resp) throw new Error('Response not found');
        if (!resp.llmSuggestion || !resp.llmSuggestion.findingType) throw new Error('No suggestion to accept');

        resp.llmSuggestion.status = 'accepted';
        resp.llmSuggestion.acceptedBy = userId;

        // Pre-fill severity from suggestion if assessor hasn't set one yet
        if (!resp.severity && resp.llmSuggestion.severity && resp.llmSuggestion.severity !== 'None') {
            resp.severity = resp.llmSuggestion.severity;
        }

        // Append AI note to internal comments
        const aiComment = `[AI] ${resp.llmSuggestion.description}`;
        const quote = resp.llmSuggestion.evidenceQuote
            ? ` — quote: \u00AB${resp.llmSuggestion.evidenceQuote}\u00BB`
            : '';
        resp.internalComments.push({
            userId,
            comment: aiComment + quote,
            createdAt: new Date()
        });

        await assessment.save();
        return resp;
    }

    async dismissSuggestion(assessmentId, questionId, userId, reason) {
        const assessment = await this.Assessment.findById(assessmentId);
        if (!assessment) throw new Error('Assessment not found');

        const resp = assessment.responses.find(r => r.questionId === questionId);
        if (!resp) throw new Error('Response not found');
        if (!resp.llmSuggestion) throw new Error('No suggestion to dismiss');

        resp.llmSuggestion.status = 'dismissed';
        resp.llmSuggestion.dismissedBy = userId;
        resp.llmSuggestion.dismissedReason = reason || 'No reason provided';

        await assessment.save();
        return resp;
    }

    // =========================================================================
    // Stale job reaper (called on startup)
    // =========================================================================

    static async reapStaleJobs(db) {
        const ValidationJob = db.models.ValidationJob || require('../models/ValidationJob')(db);
        const thirtyMinAgo = new Date(Date.now() - 30 * 60 * 1000);

        const result = await ValidationJob.updateMany(
            { status: 'running', updatedAt: { $lt: thirtyMinAgo } },
            { $set: { status: 'failed', error: 'Reaped as stale — backend may have restarted mid-job' } }
        );

        if (result.modifiedCount > 0) {
            console.log(`[ValidationEngine] Reaped ${result.modifiedCount} stale running job(s)`);
        }
    }

    // =========================================================================
    // Status / Queries
    // =========================================================================

    async getLatestJob(assessmentId) {
        return this.ValidationJob.findOne({ assessmentId })
            .sort({ createdAt: -1 })
            .lean();
    }

    async getSanitizedDocument(docId) {
        const doc = await this.SanitizedDocument.findById(docId).lean();
        if (!doc) return null;

        // Read sanitized text
        let sanitizedText = doc.sanitizedTextContent;
        if (!sanitizedText && doc.sanitizedTextPath) {
            try {
                sanitizedText = fs.readFileSync(doc.sanitizedTextPath, 'utf-8');
            } catch { /* file may have expired */ }
        }

        return { ...doc, sanitizedText };
    }

    async deleteDocument(docId) {
        const doc = await this.SanitizedDocument.findById(docId);
        if (!doc) throw new Error('Document not found');

        // Delete file from disk
        try { if (doc.sanitizedTextPath) fs.unlinkSync(doc.sanitizedTextPath); } catch { /* ok if already gone */ }

        await this.SanitizedDocument.deleteOne({ _id: docId });
        return true;
    }
}

module.exports = ValidationEngineService;
