/**
 * =============================================================================
 * Continuous Monitoring (CM) Configuration
 * =============================================================================
 * Central configuration for CM module limits and settings.
 * Adjust these values to change limits across the platform.
 */

const cmConfig = {
    // Vendor Limits per Tier
    vendorLimits: {
        starter: 5,
        growth: 20,
        enterprise: Infinity // Unlimited
    },

    // Feature Flags per Tier (Future Use)
    features: {
        starter: {
            alerts: false,
            history: false,
            apiAccess: false
        },
        growth: {
            alerts: true,
            history: true, // 30 days
            apiAccess: true
        },
        enterprise: {
            alerts: true,
            history: true, // Unlimited
            apiAccess: true
        }
    }
};

module.exports = cmConfig;
