const SanitizationService = require('./src/modules/llm_validation/services/sanitization.service');

async function test() {
    const service = new SanitizationService();
    const vendor = {
        name: 'Amazon Web Services',
        aliases: ['AWS', 'Amazon']
    };
    
    const text = `
    This is a test of https://aws.amazon.com/compliance/shared-responsibilitymodel/
    We also use AWS and Amazon.
    `;
    
    console.log("Original Text:", text);
    const result = await service.sanitize(text, vendor);
    
    console.log("\nSanitized Text:", result.text);
    console.log("\nDetections:", result.detections);
    console.log("\nWarnings:", result.statistics.warnings);
    console.log("\nConfidence:", result.statistics.confidenceScore);
}

test().catch(console.error);
