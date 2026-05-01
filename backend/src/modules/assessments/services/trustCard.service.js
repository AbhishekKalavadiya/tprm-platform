/**
 * =============================================================================
 * Trust Card Generation Service
 * =============================================================================
 *
 * Generates Vendor Trust Cards by:
 *   1. Grouping assessment responses by security domain
 *   2. Sending each domain's Q&A to LLM for comprehensive bullet-point summary
 *   3. Storing the result as a TrustCard
 *
 * Uses the same z.ai provider as LLM validation.
 */

const crypto = require('crypto');

class TrustCardService {
    constructor(db) {
        this.db = db;
        this.TrustCard = db.models.TrustCard || require('../models/TrustCard')(db);
        this.Assessment = db.models.Assessment || require('../models/Assessment')(db);
        this.Questionnaire = db.models.Questionnaire || require('../models/Questionnaire')(db);
        this.SecurityDomain = db.models.SecurityDomain || require('../models/SecurityDomain')(db);
        this.Vendor = db.models.Vendor || require('../../vendors/models/Vendor')(db);

        this.provider = null;
    }

    _getProvider() {
        if (!this.provider) {
            const { getLLMProvider } = require('../../llm_validation/services/llmProvider.service');
            this.provider = getLLMProvider();
        }
        return this.provider;
    }

    /**
     * Generate a Trust Card for a completed assessment.
     */
    async generate(assessmentId, userId, tenantName) {
        const assessment = await this.Assessment.findById(assessmentId)
            .populate('vendorId')
            .populate('questionnaireId');

        if (!assessment) throw new Error('Assessment not found');
        if (!assessment.responses || assessment.responses.length === 0) {
            throw new Error('Assessment has no responses');
        }

        const vendor = assessment.vendorId;
        const questionnaire = assessment.questionnaireId;

        if (!vendor || !questionnaire) throw new Error('Vendor or questionnaire not found');

        // Check for existing card for this assessment — update version if exists
        const existingCard = await this.TrustCard.findOne({ assessmentId }).sort({ version: -1 });

        const card = await this.TrustCard.create({
            vendorId: vendor._id,
            assessmentId: assessment._id,
            questionnaireId: questionnaire._id,
            vendorName: vendor.name,
            vendorIndustry: vendor.industry || '',
            vendorDescription: vendor.description || '',
            riskTier: assessment.riskLevel || vendor.riskTier || null,
            riskScore: assessment.riskScore || null,
            assessedBy: tenantName || 'Assessment Organization',
            assessedAt: assessment.completedDate || assessment.updatedAt || new Date(),
            questionnaireName: questionnaire.title,
            questionnaireType: questionnaire.type || 'Custom',
            completionRate: this._calcCompletionRate(assessment.responses),
            status: 'generating',
            generatedBy: userId,
            version: existingCard ? existingCard.version + 1 : 1,
            previousVersionId: existingCard ? existingCard._id : null
        });

        // Generate summaries asynchronously
        this._generateSummaries(card._id, assessment, questionnaire).catch(err => {
            console.error('[TrustCard] Generation failed:', err.message);
        });

        return card;
    }

    async _generateSummaries(cardId, assessment, questionnaire) {
        const card = await this.TrustCard.findById(cardId);
        if (!card) return;

        try {
            // Load all domains
            const domains = await this.SecurityDomain.find({ isActive: true }).sort({ order: 1 }).lean();

            // Build question map from questionnaire
            const questionMap = {};
            for (const q of questionnaire.questions) {
                questionMap[q.questionId] = q;
            }

            // Group responses by domain
            const domainGroups = {};
            const untagged = [];

            for (const response of assessment.responses) {
                if (!response.answer || String(response.answer).trim() === '') continue;

                const question = questionMap[response.questionId];
                if (!question) continue;

                const domainId = question.securityDomainId ? question.securityDomainId.toString() : null;

                if (domainId) {
                    if (!domainGroups[domainId]) domainGroups[domainId] = [];
                    domainGroups[domainId].push({ question, response });
                } else {
                    // Group untagged by category
                    const cat = question.category || 'General';
                    if (!domainGroups[`cat_${cat}`]) domainGroups[`cat_${cat}`] = [];
                    domainGroups[`cat_${cat}`].push({ question, response });
                }
            }

            // Build domain lookup
            const domainLookup = {};
            for (const d of domains) {
                domainLookup[d._id.toString()] = d;
            }

            const domainSummaries = [];
            const provider = this._getProvider();

            for (const [key, items] of Object.entries(domainGroups)) {
                let domainName, domainIcon, domainId, order;

                if (key.startsWith('cat_')) {
                    // Untagged questions grouped by category
                    domainName = key.replace('cat_', '');
                    domainIcon = 'FileText';
                    domainId = null;
                    order = 999;
                } else {
                    const domain = domainLookup[key];
                    if (!domain) continue;
                    domainName = domain.name;
                    domainIcon = domain.icon || 'Shield';
                    domainId = domain._id;
                    order = domain.order;
                }

                // Build Q&A text for LLM
                const qaText = items.map((item, i) => {
                    const answerStr = typeof item.response.answer === 'string'
                        ? item.response.answer
                        : JSON.stringify(item.response.answer);
                    return `Q${i + 1}: ${item.question.text}\nA${i + 1}: ${answerStr}`;
                }).join('\n\n');

                // Generate summary via LLM
                const summary = await this._summarizeDomain(provider, domainName, qaText, items.length);

                domainSummaries.push({
                    domainId: domainId,
                    domainName,
                    domainIcon,
                    summary,
                    questionCount: items.length,
                    order
                });
            }

            // Sort by domain order
            domainSummaries.sort((a, b) => a.order - b.order);

            card.domainSummaries = domainSummaries;
            card.status = 'completed';
            await card.save();

            console.log(`[TrustCard] Generated card ${card.cardNumber} with ${domainSummaries.length} domains`);
        } catch (err) {
            card.status = 'failed';
            card.error = err.message;
            await card.save();
            throw err;
        }
    }

    async _summarizeDomain(provider, domainName, qaText, questionCount) {
        const systemPrompt = `You are a security posture analyst. Given a set of security questionnaire questions and vendor answers for the "${domainName}" domain, create a comprehensive bullet-point summary of the vendor's security posture for this domain.

Rules:
- Create one bullet point for EACH question/answer pair — do not skip any
- Each bullet point should be a concise, factual statement about what the vendor does or has in place
- Use professional, third-person language (e.g., "Uses AES-256 encryption" not "We use AES-256")
- If the answer is "Yes", extract what the question was about and state it as a positive fact
- If the answer is "No" or "N/A", state what is NOT in place or not applicable
- Do not add opinions, scores, or judgments — just facts
- Keep each bullet point to 1-2 sentences maximum
- Return ONLY a JSON array of strings, one per bullet point`;

        const result = await provider._callWithRetry(async () => {
            const response = await provider._client.chat.completions.create({
                model: provider.modelName,
                temperature: 0.1,
                max_tokens: 4096,
                response_format: { type: 'json_object' },
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: `Domain: ${domainName}\nTotal Questions: ${questionCount}\n\n${qaText}\n\nReturn JSON: { "bullets": ["point 1", "point 2", ...] }` }
                ]
            });
            return response;
        });

        try {
            const parsed = JSON.parse(result.choices[0].message.content);
            return Array.isArray(parsed.bullets) ? parsed.bullets : [];
        } catch {
            return [`Summary generation failed for ${domainName}`];
        }
    }

    _calcCompletionRate(responses) {
        if (!responses || responses.length === 0) return 0;
        const answered = responses.filter(r => r.answer && String(r.answer).trim() !== '').length;
        return Math.round((answered / responses.length) * 100);
    }

    /**
     * Share a trust card with an email address.
     */
    async shareWithEmail(cardId, email, sharedByUserId) {
        const card = await this.TrustCard.findById(cardId);
        if (!card) throw new Error('Trust card not found');

        // Check if already shared with this email
        const existing = card.sharedAccess.find(s => s.email === email);
        if (existing) return existing;

        const accessToken = crypto.randomBytes(24).toString('hex');
        card.sharedAccess.push({
            email,
            accessToken,
            sharedBy: sharedByUserId
        });
        await card.save();

        return { email, accessToken, shareUrl: `/trust-cards/public/${card.publicToken}?token=${accessToken}` };
    }

    /**
     * Revoke access for an email.
     */
    async revokeAccess(cardId, accessId) {
        const card = await this.TrustCard.findById(cardId);
        if (!card) throw new Error('Trust card not found');
        card.sharedAccess.id(accessId).deleteOne();
        await card.save();
    }

    /**
     * Verify access token for public card view.
     */
    async verifyAccess(publicToken, accessToken, email) {
        const card = await this.TrustCard.findOne({ publicToken, status: 'completed' });
        if (!card) return null;

        if (card.isPublic) {
            return card;
        }

        const access = card.sharedAccess.find(s => s.accessToken === accessToken && s.email === email);
        if (!access) return null;

        // Update last accessed
        access.lastAccessedAt = new Date();
        await card.save();

        return card;
    }
}

module.exports = TrustCardService;
