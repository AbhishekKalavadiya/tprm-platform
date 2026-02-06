# Competitor Research: CM Automation & Data Sources

## 1. Update Frequency & Automation

| Vendor | Score Updates | Data Collection | Algorithm Recalibration |
|--------|--------------|-----------------|------------------------|
| **SecurityScorecard** | Daily | Continuous (every 10 days full IPv4 scan) | Monthly |
| **Bitsight** | Near real-time | Continuous (proprietary Groma scanner) | Ongoing |
| **Black Kite** | Real-time | Continuous (1B+ IPs monitored) | Ongoing with ML |

### Key Insight
All three platforms run **automated background jobs** that continuously scan the internet. There is no manual "Scan" button for users - it's always-on.

---

## 2. Data Sources (What They Collect)

### SecurityScorecard (10 Risk Factors)
| Factor | Data Source |
|--------|-------------|
| DNS Health | DNS records, DNSSEC config |
| IP Reputation | Malware, botnet, spam lists |
| Web Application Security | OWASP vulnerabilities, headers |
| Network Security | Open ports, exposed services |
| Leaked Information | Paste sites, dark web |
| Hacker Chatter | Dark web forums, threat intel |
| Endpoint Security | Malware detections |
| Patching Cadence | CVE response times |
| Application Security | Software vulnerabilities |
| Cubit Score | ML-derived composite |

### Bitsight (120+ Data Feeds)
| Category | Examples |
|----------|----------|
| **Active Scanning** | Port scans, TLS/SSL checks, web crawling |
| **Passive DNS** | DNS lookups, subdomain discovery |
| **Sinkholing** | Botnet traffic interception (largest infrastructure) |
| **Certificate Transparency** | CT logs, expired/misconfigured certs |
| **Dark Web** | Credential leaks, threat actor mentions |
| **Spam Traps** | Email reputation |
| **Honeypots** | Attack traffic analysis |

### Black Kite (1000+ Sources)
| Category | Details |
|----------|---------|
| OSINT | Public records, WHOIS, domain registries |
| Dark Web | 100s of forums, criminal sites, hacktivist sites |
| Certificates | SSL/TLS analysis |
| Subdomains | Passive enumeration |
| 20 Risk Categories | Graded per MITRE CTSA and NIST |

---

## 3. Comparison: Us vs. Competitors

| Capability | Bitsight/SSC/BlackKite | Our Current State |
|------------|------------------------|-------------------|
| **Automation** | Continuous background jobs | ❌ Manual trigger only |
| **Update Frequency** | Daily/Real-time | ❌ On-demand |
| **Active Scanning** | Full IPv4 every 10 days | ⚠️ Limited (crt.sh only) |
| **Passive DNS** | Yes | ❌ No |
| **Dark Web Monitoring** | Yes | ❌ No (mock only) |
| **Sinkholing/Honeypots** | Yes (proprietary infra) | ❌ No |
| **News/OSINT** | Yes | ✅ Yes (RSS feeds) |
| **Certificate Monitoring** | Yes | ✅ Yes (crt.sh) |

---

## 4. What We Can Implement

### Immediately Feasible (Free/Low-Cost)
| Feature | Implementation |
|---------|----------------|
| **Scheduled Scans** | `node-cron` or Bull queue - run every 24h |
| **Passive DNS** | Free APIs: ViewDNS, HackerTarget |
| **Shodan Integration** | Free tier: 100 queries/month |
| **CVE Monitoring** | NVD API (free) |
| **WHOIS Lookups** | Free APIs available |
| **More News Sources** | Add Reuters, AP cybersecurity feeds |

### Requires Paid APIs
| Feature | Provider | Cost |
|---------|----------|------|
| Dark Web Monitoring | SpyCloud, FlashPoint | $$$ |
| Full Port Scanning | Shodan Enterprise | ~$499/mo |
| Threat Intelligence | AlienVault OTX, VirusTotal | Varies |
| Breach Database | HaveIBeenPwned Pro | ~$3.50/lookup |

---

## 5. Recommended Roadmap

### Phase 1: Automation (Immediate)
- Add `node-cron` scheduler to run scans every 24 hours
- Add webhook/email notifications for alerts

### Phase 2: Free Data Sources
- Integrate Shodan (free tier)
- Add passive DNS via ViewDNS
- Add NVD CVE monitoring

### Phase 3: Paid Premium (Future)
- Dark web monitoring API
- HaveIBeenPwned integration
- Full threat intelligence feed

---

## Summary

> **The main gap is automation, not features.** We have the architecture and most capabilities. Adding a scheduler turns our "on-demand" system into "continuous monitoring" matching ~70% of competitor functionality at zero cost.
