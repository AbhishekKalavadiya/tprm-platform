/**
 * =============================================================================
 * News Monitor Connector
 * =============================================================================
 * Fetches news from security RSS feeds and creates NEWS_EVENT findings
 * when vendor-related articles matching security keywords are found.
 * 
 * Sources:
 * - BleepingComputer
 * - The Hacker News
 * - Krebs on Security
 * - SecurityWeek
 */

const Parser = require('rss-parser');
const parser = new Parser({
    timeout: 15000,
    headers: {
        'User-Agent': 'TPRM-NewsMonitor/1.0'
    }
});

// RSS Feed Sources
const RSS_FEEDS = [
    {
        name: 'BleepingComputer',
        url: 'https://www.bleepingcomputer.com/feed/',
        category: 'security_news'
    },
    {
        name: 'The Hacker News',
        url: 'https://feeds.feedburner.com/TheHackersNews',
        category: 'security_news'
    },
    {
        name: 'Krebs on Security',
        url: 'https://krebsonsecurity.com/feed/',
        category: 'breach_intelligence'
    },
    {
        name: 'SecurityWeek',
        url: 'https://feeds.feedburner.com/securityweek',
        category: 'enterprise_security'
    }
];

// Security Keywords mapped to severity
const KEYWORD_SEVERITY_MAP = {
    CRITICAL: [
        'breach', 'breached', 'data breach', 'data leak', 'leaked',
        'ransomware', 'hacked', 'compromised', 'stolen data',
        'massive leak', 'million records', 'billion records'
    ],
    HIGH: [
        'vulnerability', 'vulnerabilities', 'exploit', 'exploited',
        'malware', 'phishing', 'attacked', 'zero-day', '0-day',
        'critical flaw', 'rce', 'remote code execution'
    ],
    MEDIUM: [
        'security incident', 'cyberattack', 'cyber attack', 'threat',
        'exposed', 'data exposure', 'leaked credentials', 'attack campaign',
        'targeted attack', 'apt', 'threat actor'
    ]
};

/**
 * Determine severity based on matched keywords
 */
const determineSeverity = (text) => {
    const lowerText = text.toLowerCase();

    // Check CRITICAL first (highest priority)
    for (const keyword of KEYWORD_SEVERITY_MAP.CRITICAL) {
        if (lowerText.includes(keyword)) {
            return { severity: 'CRITICAL', matchedKeyword: keyword };
        }
    }

    // Check HIGH
    for (const keyword of KEYWORD_SEVERITY_MAP.HIGH) {
        if (lowerText.includes(keyword)) {
            return { severity: 'HIGH', matchedKeyword: keyword };
        }
    }

    // Check MEDIUM
    for (const keyword of KEYWORD_SEVERITY_MAP.MEDIUM) {
        if (lowerText.includes(keyword)) {
            return { severity: 'MEDIUM', matchedKeyword: keyword };
        }
    }

    return null; // No security keywords found
};

/**
 * Check if article mentions the vendor
 */
const mentionsVendor = (article, vendorName, domain) => {
    const searchText = `${article.title || ''} ${article.contentSnippet || ''} ${article.content || ''}`.toLowerCase();

    // Check for vendor name (case-insensitive, word boundary)
    const namePattern = new RegExp(`\\b${vendorName.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    if (namePattern.test(searchText)) {
        return { matched: true, matchType: 'name', matchValue: vendorName };
    }

    // Check for domain (without TLD for broader matching)
    const domainBase = domain.split('.')[0].toLowerCase();
    if (domainBase.length > 3) { // Only check if domain base is meaningful
        const domainPattern = new RegExp(`\\b${domainBase}\\b`, 'i');
        if (domainPattern.test(searchText)) {
            return { matched: true, matchType: 'domain', matchValue: domainBase };
        }
    }

    return { matched: false };
};

/**
 * Fetch and parse a single RSS feed
 */
const fetchFeed = async (feedInfo) => {
    try {
        console.log(`[NewsMonitor] Fetching ${feedInfo.name}...`);
        const feed = await parser.parseURL(feedInfo.url);
        return {
            source: feedInfo.name,
            category: feedInfo.category,
            items: feed.items || []
        };
    } catch (error) {
        console.warn(`[NewsMonitor] Failed to fetch ${feedInfo.name}: ${error.message}`);
        return {
            source: feedInfo.name,
            category: feedInfo.category,
            items: [],
            error: error.message
        };
    }
};

/**
 * Main connector execution function
 * @param {Object} config - Connector configuration (unused for now)
 * @param {Object} target - Target vendor info { name, domain }
 */
const execute = async (config, target) => {
    const { name: vendorName, domain } = target;
    const findings = [];
    const processedUrls = new Set(); // Dedupe articles

    console.log(`[NewsMonitor] Scanning news for "${vendorName}" (${domain})...`);

    try {
        // Fetch all feeds in parallel
        const feedResults = await Promise.allSettled(
            RSS_FEEDS.map(feed => fetchFeed(feed))
        );

        // Process each feed
        for (const result of feedResults) {
            if (result.status !== 'fulfilled') continue;

            const feedData = result.value;

            // Check each article (limit to last 20 per feed for performance)
            const recentItems = feedData.items.slice(0, 20);

            for (const article of recentItems) {
                // Skip if already processed (dedup)
                const articleUrl = article.link || article.guid;
                if (processedUrls.has(articleUrl)) continue;
                processedUrls.add(articleUrl);

                // Check if article mentions the vendor
                const vendorMatch = mentionsVendor(article, vendorName, domain);
                if (!vendorMatch.matched) continue;

                // Check for security keywords
                const articleText = `${article.title || ''} ${article.contentSnippet || ''}`;
                const severityMatch = determineSeverity(articleText);

                if (!severityMatch) continue; // No security keywords, skip

                // Create NEWS_EVENT finding
                const finding = {
                    type: 'NEWS_EVENT',
                    severity: severityMatch.severity,
                    description: `${feedData.source}: ${article.title}`,
                    status: 'OPEN',
                    technicalDetails: {
                        source: feedData.source,
                        category: feedData.category,
                        articleUrl: articleUrl,
                        publishedDate: article.pubDate || article.isoDate,
                        matchedKeyword: severityMatch.matchedKeyword,
                        vendorMatchType: vendorMatch.matchType,
                        vendorMatchValue: vendorMatch.matchValue,
                        snippet: (article.contentSnippet || '').substring(0, 300)
                    }
                };

                findings.push(finding);
                console.log(`[NewsMonitor] Found ${severityMatch.severity} news: "${article.title}"`);
            }
        }

        console.log(`[NewsMonitor] Completed. Found ${findings.length} relevant news articles for "${vendorName}"`);

    } catch (error) {
        console.error('[NewsMonitor] Scan failed:', error.message);
        // Don't create error finding for news - just log it
    }

    return findings;
};

module.exports = {
    execute
};
