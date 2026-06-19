/**
 * Returns the primary frontend URL for use in links (emails, activation, etc.).
 * 
 * Handles the comma-separated FRONTEND_URL env var by picking the first
 * non-localhost URL in production, or falling back to the first entry.
 */
function getFrontendUrl() {
    const raw = process.env.FRONTEND_URL || 'http://localhost:3000';
    const urls = raw.split(',').map(u => u.trim()).filter(Boolean);

    // In production, prefer the first non-localhost URL
    if (process.env.NODE_ENV === 'production') {
        const prodUrl = urls.find(u => !u.includes('localhost'));
        if (prodUrl) return prodUrl.replace(/\/+$/, '');
    }

    return (urls[0] || 'http://localhost:3000').replace(/\/+$/, '');
}

module.exports = getFrontendUrl;
