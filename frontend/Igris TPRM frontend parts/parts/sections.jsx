/* global React */
const { useState } = React;

/* ============== Modules grid (9 — Notifications removed) ============== */
function Modules() {
  const items = [
    { n:'01', title:'Vendor Management',     body:'Central registry, lifecycle tracking, bulk import, custom attributes.' },
    { n:'02', title:'Assessments',           body:'SIG, ISO 27001, CAIQ, custom questionnaires with workflow stepper.' },
    { n:'03', title:'Risk Management',       body:'Identify, approve, remediate, and close risks with SLA tracking.' },
    { n:'04', title:'Risk Scoring Engine',   body:'Multi-factor weighted scoring with a visual formula builder.' },
    { n:'05', title:'Continuous Monitoring', body:'8 connectors out of the box — CRT.sh, OTX, Observatory, and more.' },
    { n:'06', title:'AI Document Validation',body:'Privacy-first LLM analysis of SOC 2 reports against vendor answers.' },
    { n:'07', title:'Reports & Analytics',   body:'Heatmaps, trends, bottleneck analysis, executive PDF exports.' },
    { n:'08', title:'Workflow Automation',   body:'Trigger-condition-action rules, lifecycle jobs, vendor offboarding.' },
    { n:'09', title:'Administration',        body:'Tenants, RBAC, audit logs, SLA + scoring + email configuration.' },
  ];
  return (
    <section id="modules">
      <div className="container">
        <div className="section-head reveal">
          <span className="eyebrow">Nine modules · one platform</span>
          <h2>Everything a GRC team needs. Nothing they don't.</h2>
          <p>The platform is built around the actual TPRM workflow — not a CRM with risk fields bolted on.</p>
        </div>
        <div className="modules reveal">
          {items.map(i => (
            <a className="module" href="#platform" key={i.n}>
              <div className="num">{i.n}</div>
              <h3>{i.title}</h3>
              <p>{i.body}</p>
              <div className="arr">Learn more <span>→</span></div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ============== Industry Insight (data-heavy section) ============== */
function IndustryInsight() {
  const yearly = [
    { y:'2020', v:15 }, { y:'2021', v:18 }, { y:'2022', v:21 },
    { y:'2023', v:29 }, { y:'2024', v:35.5 }, { y:'2025', v:30 },
  ];
  const max = Math.max(...yearly.map(d=>d.v));
  return (
    <section id="insight">
      <div className="container">
        <div className="section-head reveal">
          <span className="eyebrow">The state of third-party risk · 2025</span>
          <h2>Vendor risk is not a side workflow anymore.</h2>
          <p>Third-party involvement in breaches doubled YoY. Manual spreadsheet TPRM can't keep up.</p>
        </div>
        <div className="insight-grid reveal">
          <div className="insight-chart">
            <div className="insight-chart-head">
              <strong>% of breaches involving a third party</strong>
              <span className="mono lbl-tiny">2020 — 2025</span>
            </div>
            <div className="bar-chart">
              {yearly.map((d,i) => (
                <div className="bar-item" key={d.y}>
                  <div className="bar-track">
                    <div className="bar-fill" style={{height:`${(d.v/max)*100}%`, animationDelay:`${i*0.06}s`}}>
                      <span className="bar-val mono">{d.v}%</span>
                    </div>
                  </div>
                  <span className="bar-label mono">{d.y}</span>
                </div>
              ))}
            </div>
            <div className="insight-source mono">Source: Verizon DBIR · SecurityScorecard 2025</div>
          </div>
          <div className="insight-list">
            <InsightItem big="$60B" label="Projected cost of software supply-chain attacks in 2025" sub="Cybersecurity Ventures · projected to reach $138B by 2031" />
            <InsightItem big="79%" label="of enterprises rank vendor cyber risk as a top concern" sub="Market Growth Reports, 2025" />
            <InsightItem big="300" label="Avg vendors a single org shares confidential data with" sub="Atlas Systems, 2025" />
            <InsightItem big="63%" label="of enterprises report a cyber incident from a third party" sub="Market Reports World, 2026" />
            <InsightItem big="$20.6B" label="Global TPRM market size projected by 2030" sub="Grand View Research · 15.7% CAGR" />
          </div>
        </div>
      </div>
    </section>
  );
}
function InsightItem({ big, label, sub }) {
  return (
    <div className="insight-item">
      <div className="insight-big">{big}</div>
      <div className="insight-label">{label}</div>
      <div className="insight-sub mono">{sub}</div>
    </div>
  );
}

/* ============== AI / LLM Validation Spotlight ============== */
function AISpotlight() {
  const pipeline = [
    { n:'01', title:'Ingest', body:'PDF parsed page-by-page, structure preserved, metadata stripped.', tag:'PDFMiner' },
    { n:'02', title:'Sanitize', body:'NER pipeline masks emails, names, phones, addresses, IPs.', tag:'spaCy NER' },
    { n:'03', title:'Chunk + Embed', body:'Semantic chunks with overlap, embedded for retrieval.', tag:'Vector store' },
    { n:'04', title:'Validate', body:'Each questionnaire answer cross-checked against retrieved evidence.', tag:'LLM Pass 1' },
    { n:'05', title:'Audit', body:'Second-pass auditor reviews Pass 1 findings for confidence.', tag:'LLM Pass 2' },
    { n:'06', title:'Verify', body:'Fuzzy-match every quote back to the source PDF — no hallucinations.', tag:'Quote check' },
  ];
  const findings = [
    { type:'consistent', q:'Q.14 — SSO enforced for admin', evidence:'§CC6.1 · pg 14', conf:98 },
    { type:'consistent', q:'Q.27 — Encryption at rest', evidence:'§CC6.7 · pg 21', conf:96 },
    { type:'conflict',   q:'Q.42 — Pen-test cadence',     evidence:'§CC4.1 · pg 33', conf:91 },
    { type:'consistent', q:'Q.55 — Incident response SLA', evidence:'§CC7.3 · pg 41', conf:94 },
    { type:'unsupported',q:'Q.71 — DLP coverage',         evidence:'not found',      conf:88 },
  ];
  return (
    <section id="ai" className="ai-section">
      <div className="container">
        <div className="section-head reveal" style={{maxWidth: 760}}>
          <span className="eyebrow">AI document validation · the headline feature</span>
          <h2>Reads your vendor's SOC&nbsp;2 so your team doesn't have to.</h2>
          <p>Upload a 50-page report. The platform parses it, sanitizes PII inside your tenant, and validates every questionnaire answer against the document — surfacing conflicts with verbatim, page-cited quotes.</p>
        </div>

        <div className="spotlight reveal">
          <div>
            <ul className="ai-features">
              <li><Check /><span><strong>Privacy-first pipeline.</strong> PDF metadata stripped; NER masks emails, names, phones, addresses, and IPs before any text leaves your tenant.</span></li>
              <li><Check /><span><strong>Hallucination guard.</strong> Every model-generated quote is fuzzy-matched against the source PDF — unverifiable claims are dropped.</span></li>
              <li><Check /><span><strong>Two-pass verification.</strong> Pass 2 audits Pass 1's findings, raising confidence and catching false positives.</span></li>
              <li><Check /><span><strong>Auto-finding generation.</strong> Conflicts become risks in your register, with severity, control mapping, and remediation owner pre-filled.</span></li>
            </ul>
            <div className="ai-stats">
              <div><strong>184</strong><em>questions / SOC 2 avg</em></div>
              <div><strong>~9 min</strong><em>per validation run</em></div>
              <div><strong>0 PII</strong><em>leaves your tenant</em></div>
            </div>
          </div>
          <div>
            <div className="doc">
              <div className="doc-head">
                <span>SOC2-Type-II-AcmeCloud-2026.pdf</span>
                <span style={{color:'var(--accent)'}}>● analyzing · q.14 / 184</span>
              </div>
              <div className="doc-body">
                <p>
                  <span style={{color:'var(--ink-dim)'}}>§ CC6.1 — Logical Access</span><br/>
                  Production systems require <span className="hl">multi-factor authentication</span> for all privileged accounts. <span className="hl">SSO via SAML 2.0 is enforced</span> for administrative interfaces, with fallback restricted to break-glass accounts audited weekly.
                </p>
                <p style={{color:'var(--ink-dim)'}}>
                  Encryption at rest uses AES-256 across all data stores. Key rotation is performed every 90 days via the cloud KMS provider…
                </p>
                <div className="doc-result">
                  <div style={{color:'var(--accent)'}}><Check /></div>
                  <div className="text">
                    <div className="label">Found · consistent</div>
                    Vendor's answer "SSO is required for all admin access" is supported by §CC6.1.
                    <em>"SSO via SAML 2.0 is enforced for administrative interfaces" — page 14</em>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="ai-pipeline reveal">
          <div className="ai-pipeline-head">
            <span className="eyebrow" style={{margin:0}}>The validation pipeline</span>
            <span className="mono lbl-tiny" style={{color:'var(--accent)'}}>● tenant-isolated · zero PII egress</span>
          </div>
          <div className="ai-steps">
            {pipeline.map((s,i) => (
              <div className="ai-step" key={s.n}>
                <div className="ai-step-num mono">{s.n}</div>
                <div className="ai-step-title">{s.title}</div>
                <div className="ai-step-body">{s.body}</div>
                <div className="ai-step-tag mono">{s.tag}</div>
                {i < pipeline.length - 1 && <div className="ai-step-arrow">→</div>}
              </div>
            ))}
          </div>
        </div>

        <div className="ai-findings reveal">
          <div className="ai-findings-head">
            <div>
              <h3>Validation results · live preview</h3>
              <p className="mono lbl-tiny" style={{marginTop:6}}>SOC2-Type-II-AcmeCloud-2026.pdf · 184 answers cross-checked</p>
            </div>
            <div className="ai-findings-summary">
              <div><strong style={{color:'var(--accent)'}}>168</strong><em>consistent</em></div>
              <div><strong style={{color:'var(--warn)'}}>9</strong><em>conflicts</em></div>
              <div><strong style={{color:'#ff8585'}}>7</strong><em>unsupported</em></div>
            </div>
          </div>
          <div className="ai-finding-list">
            {findings.map((f,i) => (
              <div className={`ai-finding ai-${f.type}`} key={i}>
                <span className="ai-fin-icon">
                  {f.type === 'consistent' ? <Check /> : f.type === 'conflict' ? <IconWarn /> : <IconX />}
                </span>
                <span className="ai-fin-q">{f.q}</span>
                <span className="ai-fin-type mono">
                  {f.type === 'consistent' ? 'Consistent' : f.type === 'conflict' ? 'Conflict' : 'Unsupported'}
                </span>
                <span className="ai-fin-evidence mono">{f.evidence}</span>
                <span className="ai-fin-conf">
                  <span className="conf-bar"><span className="conf-fill" style={{width:`${f.conf}%`}}></span></span>
                  <span className="mono">{f.conf}%</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
function IconWarn() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 9v4M12 17h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
    </svg>
  );
}
function IconX() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 6 6 18M6 6l12 12"/>
    </svg>
  );
}
function Check() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6L9 17l-5-5"/>
    </svg>
  );
}

/* ============== Integrations strip ============== */
function Integrations() {
  const conns = [
    { name:'CRT.sh',           desc:'SSL/TLS certificate transparency' },
    { name:'OTX AlienVault',   desc:'Threat-intel feed lookup' },
    { name:'Observatory',      desc:'Mozilla site security grade' },
    { name:'Google Safe Browsing', desc:'Malware & phishing checks' },
    { name:'Abuse.ch',         desc:'Malware database lookup' },
    { name:'Google Dorks',     desc:'Public exposure detection' },
    { name:'News Monitor',     desc:'Media mention tracking' },
    { name:'HTML Scraper',     desc:'Custom page monitoring' },
  ];
  return (
    <section id="integrations" style={{paddingTop:60}}>
      <div className="container">
        <div className="section-head reveal">
          <span className="eyebrow">Integration marketplace</span>
          <h2>Eight monitoring sources. Pluggable framework for more.</h2>
          <p>Bring your own API keys, set sync frequency per connector, and feed real-world signal into your risk scores.</p>
        </div>
        <div className="conn-grid reveal">
          {conns.map(c => (
            <div className="conn-card" key={c.name}>
              <div className="conn-mark mono">{c.name.split(' ').map(w=>w[0]).join('').slice(0,2)}</div>
              <div>
                <div className="conn-name">{c.name}</div>
                <div className="conn-desc mono">{c.desc}</div>
              </div>
              <span className="conn-status mono">● connected</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ============== Automation jobs section ============== */
function Automation() {
  const jobs = [
    { schedule:'Daily 02:00 AM', name:'Reassessment Check',     desc:'Trigger assessments for vendors with overdue reassessment dates' },
    { schedule:'Daily 09:00 AM', name:'Assessment Reminders',   desc:'Send reminders for upcoming/overdue assessments' },
    { schedule:'Daily 00:05 UTC',name:'Remediation SLA Check',  desc:'Dispatch SLA reminders, auto-escalate overdue remediations' },
    { schedule:'Daily 03:00 AM', name:'Auto-Reassessment',      desc:'Auto-trigger reassessments for annual-cycle vendors' },
    { schedule:'Daily 04:00 AM', name:'Auto-Archive',           desc:'Archive vendors inactive 1+ year' },
    { schedule:'Daily 05:00 AM', name:'User-Defined Triggers',  desc:'Fire tenant-configured automation rules' },
  ];
  return (
    <section id="automation">
      <div className="container">
        <div className="section-head reveal">
          <span className="eyebrow">Workflow automation</span>
          <h2>Six background jobs running while your team sleeps.</h2>
          <p>Reassessment cycles, SLA escalations, and auto-archive — all on cron, all auditable.</p>
        </div>
        <div className="jobs-grid reveal">
          {jobs.map(j => (
            <div className="job-card" key={j.name}>
              <div className="job-schedule mono">{j.schedule}</div>
              <div className="job-name">{j.name}</div>
              <div className="job-desc">{j.desc}</div>
              <div className="job-tick"><span className="dot"></span><span className="mono">scheduled</span></div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ============== Compliance ============== */
function Compliance() {
  const frameworks = [
    { name:'SOC 2 Type II', desc:'Audited' },
    { name:'ISO 27001',     desc:'Certified' },
    { name:'GDPR',          desc:'DPA ready' },
    { name:'HIPAA',         desc:'BAA available' },
    { name:'NIST CSF 2.0',  desc:'Mapped' },
    { name:'PCI DSS 4.0',   desc:'Compatible' },
  ];
  return (
    <section style={{paddingTop: 40}}>
      <div className="container">
        <div className="compliance reveal">
          <div>
            <span className="eyebrow">Compliance</span>
            <h2 style={{marginTop:14}}>Built on the same controls we help you assess.</h2>
            <p>Tenant-isolated databases, audit-grade logging, RBAC with granular permissions. Your security team can read the report.</p>
          </div>
          <div className="badges">
            {frameworks.map(f => (
              <div className="badge-card" key={f.name}>
                <div className="name">{f.name}</div>
                <div className="desc">{f.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============== FAQ ============== */
function FAQ() {
  const [open, setOpen] = useState(0);
  const qs = [
    { q:'How is this platform different from a GRC platform like Archer or ServiceNow?', a:"This platform is purpose-built for third-party risk — not a generic GRC tool with vendor fields bolted on. Every workflow, from inherent assessment to offboarding, is modeled around the vendor lifecycle. You get continuous monitoring, AI document validation, and SLA-driven remediation out of the box." },
    { q:'How does multi-tenancy work? Is my data isolated?', a:"Each tenant runs in a fully isolated database environment. Tenant resolution happens via request headers and is enforced on every API call. There is no shared schema between customers — your data never crosses the wire alongside another tenant's." },
    { q:'What questionnaire frameworks are supported out of the box?', a:"SIG Lite, SIG Core, ISO 27001, CAIQ Lite, plus inherent risk and offboarding templates. You can also build custom questionnaires with text, radio, checkbox, file upload, rating, and date-picker question types." },
    { q:'Does the AI validation send our vendor documents to a third-party model?', a:"Documents are parsed and sanitized inside your tenant before any text reaches the model. PDF metadata is stripped, and NER masks emails, phone numbers, names, and addresses. Every AI quote is fuzzy-matched back to the source — hallucinations don't ship." },
    { q:'Which monitoring sources are included?', a:"Eight connectors out of the box: CRT.sh, OTX AlienVault, Mozilla Observatory, Google Safe Browsing, Abuse.ch, Google Dorks, a news monitor, and a generic HTML scraper. The connector framework is pluggable — add custom data sources via API keys." },
    { q:'How long does deployment take?', a:"Hours, not quarters. Bring your vendor list as CSV or Excel, run the column auto-mapper, and you're scoring risk on day one. Most teams complete first-vendor onboarding inside their first week." },
  ];
  return (
    <section id="faq">
      <div className="container">
        <div className="section-head reveal">
          <span className="eyebrow">Frequently asked</span>
          <h2>What CISOs ask before signing.</h2>
        </div>
        <div className="faq reveal">
          {qs.map((item,i) => (
            <div className={`faq-item ${open===i?'open':''}`} key={i}>
              <button className="faq-q" onClick={()=>setOpen(open===i?-1:i)}>
                <span>{item.q}</span>
                <span className="faq-icon">{open===i?'−':'+'}</span>
              </button>
              <div className="faq-a"><div className="faq-a-inner">{item.a}</div></div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ============== Final CTA + Footer ============== */
function FinalCTA() {
  return (
    <section id="demo" style={{paddingBottom: 60}}>
      <div className="container">
        <div className="final-cta reveal">
          <span className="eyebrow" style={{justifyContent:'center'}}>Ready when you are</span>
          <h2 style={{marginTop:14}}>See it run on your vendor portfolio.</h2>
          <p>30-minute walkthrough with a GRC engineer. We'll import 10 of your real vendors, score them, and show you what's at risk by the end of the call.</p>
          <div className="cta-row">
            <a href="#demo" className="btn btn-primary">Book a demo</a>
            <a href="#" className="btn btn-ghost">Read the docs</a>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return <SiteFooter />;
}

Object.assign(window, { Modules, IndustryInsight, AISpotlight, Integrations, Automation, Compliance, FAQ, FinalCTA, Footer });
