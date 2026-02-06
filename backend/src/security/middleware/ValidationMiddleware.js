/**
 * =============================================================================
 * Validation Middleware (Security Gate 3)
 * =============================================================================
 * 
 * Responsibilities:
 * 1. Validate req.body against a Joi schema
 * 2. Strip unknown fields (Mass Assignment Protection)
 * 3. Standardize validation error responses
 */

const validateRequest = (schema) => {
    return (req, res, next) => {
        if (!schema) {
            return next();
        }

        const options = {
            abortEarly: false, // Include all errors
            allowUnknown: false, // STRIP unknown fields (Security)
            stripUnknown: true // Remove unknown fields from validated value
        };

        const { error, value } = schema.validate(req.body, options);

        if (error) {
            const errorDetails = error.details.map((x) => ({
                field: x.path.join('.'),
                message: x.message.replace(/"/g, '')
            }));

            // Log validation failure (optional, helps with debugging)
            // console.warn(`[Validation] Failed for ${req.originalUrl}:`, errorDetails);

            return res.status(400).json({
                success: false,
                message: 'Validation Error',
                errors: errorDetails
            });
        }

        // Replace req.body with the sanitized/validated value
        req.body = value;
        next();
    };
};

module.exports = validateRequest;
