import React from 'react';
import { Link } from 'react-router-dom';
import {
  useReveal, CheckS, SiteHeader, SiteFooter,
  SolHero, Related, FinalCTASol,
} from '../components/landing/LandingShared';
import '../styles/landing.css';

/* ============================================================
   VENDOR MANAGEMENT PAGE
   ============================================================ */
function VendorMgmtMock() {
  const rows = [
    { name: 'Stripe', tier: 'Critical', score: 82, status: 'Active', owner: 'A. Mehra' },
    { name: 'Acme Cloud', tier: 'High', score: 74, status: 'Active', owner: 'D. Chen' },
    { name: 'Sendgrid', tier: 'High', score: 78, status: 'Active', owner: 'A. Mehra' },
    { name: 'Datadog', tier: 'Medium', score: 88, status: 'Active', owner: 'M. Khan' },
    { name: 'Snowflake', tier: 'Critical', score: 69, status: 'Reassess', owner: 'D. Chen' },
    { name: 'Twilio', tier: 'Medium', score: 81, status: 'Active', owner: 'M. Khan' },
  ];
  return (
    <div className="panel">
      <div className="panel-bar">
        <div className="dots"><span></span><span></span><span></span></div>
        <span>vendors / registry</span>
        <span className="path">1,284 active · 47 in onboarding</span>
      </div>
      <div className="panel-body" style={{ padding: '8px 14px' }}>
        <table className="vtable">
          <thead><tr><th>Vendor</th><th>Tier</th><th>Score</th><th>Status</th><th>Owner</th></tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.name}>
                <td>{r.name}</td>
                <td><span className="tier">{r.tier}</span></td>
                <td>
                  <span className="score-pill">
                    <span className="score-bar"><i style={{ width: `${r.score}%` }}></i></span>
                    <span>{r.score}</span>
                  </span>
                </td>
                <td className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{r.status}</td>
                <td className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{r.owner}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function VendorManagementPage() {
  useReveal();
  const features = [
    { title: 'Central registry', body: 'One source of truth for every vendor — across business units, regions, and contract owners.' },
    { title: 'Lifecycle stages', body: 'Inherent → onboarding → active → reassess → offboarded. Each stage has its own SLAs and required artifacts.' },
    { title: 'Bulk import', body: 'CSV/Excel import with column auto-mapping. Most teams onboard their full vendor list in under an hour.' },
    { title: 'Custom attributes', body: 'Tag vendors by data sensitivity, regulatory scope, contract term — anything your program needs to slice on.' },
    { title: 'Tiering rules', body: 'Auto-tier vendors by data class, criticality, spend, and integration depth — driven by your scoring model.' },
    { title: 'Owner assignment', body: 'Internal stakeholder + vendor contact + risk owner mapped per vendor, with audit-grade change history.' },
  ];
  return (
    <div className="landing-page">
      <div className="grid-bg" aria-hidden="true"></div>
      <SiteHeader current="vendor" />
      <main>
        <SolHero
          crumb={[{ label: 'Platform', href: '/#platform' }, { label: 'Vendor Management' }]}
          eyebrow="Vendor Management · Module 01"
          title={<><span style={{ color: 'var(--ink-muted)' }}>One registry,</span><br /><em>every vendor.</em></>}
          lead="A purpose-built vendor lifecycle that replaces the spreadsheet, the shared drive, and the email thread — without losing the audit trail any of them gave you."
          meta={[{ v: '1,284', l: 'avg vendors' }, { v: '< 1 hr', l: 'bulk import' }, { v: '5 stages', l: 'lifecycle' }]}
          mock={<VendorMgmtMock />}
        />
        <section>
          <div className="container">
            <div className="section-head reveal">
              <span className="eyebrow">What's inside</span>
              <h2>Built for the actual vendor lifecycle.</h2>
              <p>Not a CRM with risk fields bolted on — every screen, table, and workflow models the way GRC teams operate today.</p>
            </div>
            <div className="feature-grid reveal">
              {features.map(f => (
                <div className="feature-cell" key={f.title}>
                  <div className="ico"><CheckS /></div>
                  <h3>{f.title}</h3>
                  <p>{f.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
        <section style={{ paddingTop: 30 }}>
          <div className="container">
            <div className="mock-row reveal">
              <div>
                <span className="eyebrow">Lifecycle</span>
                <h2>Stages that match how you actually work.</h2>
                <p>Each lifecycle stage carries its own required questionnaires, SLAs, and exit criteria — the platform won't let a vendor advance until the gates are met.</p>
                <ul className="bullets">
                  <li><CheckS /><span><strong>Inherent risk pre-screen</strong> before contract signature, with auto-tiering on data class.</span></li>
                  <li><CheckS /><span><strong>Onboarding workflow</strong> with a parallel security review + legal/privacy track.</span></li>
                  <li><CheckS /><span><strong>Annual / event-driven reassessment</strong> auto-triggered by scheduled jobs.</span></li>
                  <li><CheckS /><span><strong>Offboarding playbook</strong> with data-deletion attestation and access-revocation checklist.</span></li>
                </ul>
              </div>
              <div>
                <div className="panel">
                  <div className="panel-bar">
                    <div className="dots"><span></span><span></span><span></span></div>
                    <span>vendors / acme-cloud / lifecycle</span>
                  </div>
                  <div className="panel-body">
                    <div className="stepper">
                      <div className="step-cell done"><span className="num">01</span><span className="nm">Inherent</span><span className="meta mono">Mar 14 · 2.1d</span></div>
                      <div className="step-cell done"><span className="num">02</span><span className="nm">Onboarding</span><span className="meta mono">Mar 16 · 8.4d</span></div>
                      <div className="step-cell cur"><span className="num">03</span><span className="nm">Active</span><span className="meta mono">since Mar 24</span></div>
                      <div className="step-cell"><span className="num">04</span><span className="nm">Reassess</span><span className="meta mono">due Mar 24, 2027</span></div>
                      <div className="step-cell"><span className="num">05</span><span className="nm">Offboard</span><span className="meta mono">—</span></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
        <Related items={[
          { num: '02', title: 'Assessments', body: 'Trigger SIG/ISO/CAIQ from any lifecycle stage with one click.', href: '/solutions/assessments' },
          { num: '04', title: 'Risk Scoring', body: 'Auto-tier vendors based on attribute weights and signals.', href: '/solutions/risk-scoring' },
          { num: '08', title: 'Workflow Automation', body: 'Lifecycle jobs handle reassessment cadence and offboarding.', href: '/solutions/workflow-automation' },
        ]} />
        <FinalCTASol title="See your vendor portfolio in TPRM." body="Bring a CSV of 10 vendors. We'll import, tier, and score them in a 30-minute call." />
      </main>
      <SiteFooter />
    </div>
  );
}

/* ============================================================
   ASSESSMENTS PAGE
   ============================================================ */
function AssessmentsMock() {
  const sections = [
    { name: 'Governance & risk', done: 14, total: 14, status: 'done' },
    { name: 'Information security policy', done: 12, total: 12, status: 'done' },
    { name: 'Access control', done: 9, total: 11, status: 'cur' },
    { name: 'Cryptography', done: 0, total: 8, status: 'todo' },
    { name: 'Operations security', done: 0, total: 18, status: 'todo' },
  ];
  return (
    <div className="panel">
      <div className="panel-bar">
        <div className="dots"><span></span><span></span><span></span></div>
        <span>assessments / acme-cloud / iso-27001</span>
        <span className="path">35 / 63 answered</span>
      </div>
      <div className="panel-body">
        <div className="reg-summary" style={{ marginBottom: 14, paddingBottom: 14 }}>
          <div><strong>56%</strong><em>complete</em></div>
          <div className="reg-summary-divider"></div>
          <div><strong>4.2 d</strong><em>avg time-to-respond</em></div>
          <div className="reg-summary-divider"></div>
          <div><strong>2</strong><em>follow-ups open</em></div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {sections.map(s => (
            <div key={s.name} style={{ display: 'grid', gridTemplateColumns: '1fr 80px 60px', gap: 12, alignItems: 'center', padding: '10px 12px', background: 'var(--bg-1)', border: '1px solid var(--line)', borderRadius: 'var(--r-sm)' }}>
              <span style={{ fontSize: 13, color: s.status === 'todo' ? 'var(--ink-dim)' : 'var(--ink)' }}>{s.name}</span>
              <span className="prog-bar"><span className="prog-fill" style={{ width: `${(s.done / s.total) * 100}%`, background: s.status === 'cur' ? 'var(--warn)' : 'var(--accent)' }}></span></span>
              <span className="mono" style={{ fontSize: 11, color: 'var(--ink-dim)', textAlign: 'right' }}>{s.done}/{s.total}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AssessmentsPage() {
  useReveal();
  const features = [
    { title: 'Pre-built frameworks', body: 'SIG Lite, SIG Core, ISO 27001 Annex A, CAIQ Lite — ready to send on day one.' },
    { title: 'Custom questionnaires', body: 'Text, radio, checkbox, file upload, rating, and date-picker question types with conditional logic.' },
    { title: 'Workflow stepper', body: 'Draft → sent → in-progress → vendor-submitted → reviewed → approved. Each transition is logged.' },
    { title: 'Evidence requests', body: 'Vendors upload SOC 2, pen-tests, ISO certs directly into a tenant-isolated evidence vault.' },
    { title: 'Auto-reminders', body: 'Daily 9am job nudges vendors on overdue questions; configurable cadence per assessment.' },
    { title: 'Approval routing', body: 'Multi-stage approval with risk-owner, security-team, and legal sign-offs as needed.' },
  ];
  return (
    <div className="landing-page">
      <div className="grid-bg" aria-hidden="true"></div>
      <SiteHeader current="assessments" />
      <main>
        <SolHero
          crumb={[{ label: 'Platform', href: '/#platform' }, { label: 'Assessments' }]}
          eyebrow="Assessments · Module 02"
          title={<><span style={{ color: 'var(--ink-muted)' }}>Questionnaires that</span><br /><em>actually finish.</em></>}
          lead="SIG, ISO 27001, CAIQ, and custom questionnaires with a workflow stepper your security team trusts and your vendors don't ignore."
          meta={[{ v: '4 frameworks', l: 'pre-built' }, { v: '4.2 d', l: 'avg response' }, { v: '56%', l: 'reminder lift' }]}
          mock={<AssessmentsMock />}
        />
        <section>
          <div className="container">
            <div className="section-head reveal">
              <span className="eyebrow">What's inside</span>
              <h2>Every framework your auditor asks about.</h2>
              <p>Plus a question-builder for the controls only your program cares about.</p>
            </div>
            <div className="feature-grid reveal">
              {features.map(f => (
                <div className="feature-cell" key={f.title}>
                  <div className="ico"><CheckS /></div>
                  <h3>{f.title}</h3>
                  <p>{f.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
        <Related items={[
          { num: '01', title: 'Vendor Management', body: 'Send the right questionnaire to the right vendor at the right stage.', href: '/solutions/vendor-management' },
          { num: '06', title: 'AI Document Validation', body: 'Cross-check vendor answers against their uploaded SOC 2 report.', href: '/solutions/ai-validation' },
          { num: '08', title: 'Workflow Automation', body: 'Auto-trigger reassessments and reminders on schedule.', href: '/solutions/workflow-automation' },
        ]} />
        <FinalCTASol title="Send your first assessment in 30 minutes." body="We'll spin up a SIG Lite assessment against a real vendor in your portfolio during the demo." />
      </main>
      <SiteFooter />
    </div>
  );
}

/* ============================================================
   RISK SCORING PAGE
   ============================================================ */
function ScoringMock() {
  return (
    <div className="panel">
      <div className="panel-bar">
        <div className="dots"><span></span><span></span><span></span></div>
        <span>scoring / acme-cloud · weighted</span>
        <span className="path">recalc · 2s ago</span>
      </div>
      <div className="panel-body">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 18 }}>
          <div>
            <div className="mono lbl-tiny" style={{ color: 'var(--ink-dim)' }}>Composite score</div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 44, color: 'var(--accent)', letterSpacing: '-0.02em', lineHeight: 1, marginTop: 4 }}>72.4</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="mono lbl-tiny" style={{ color: 'var(--ink-dim)' }}>Auto-tier</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 13, color: 'var(--warn)', marginTop: 4, padding: '4px 10px', border: '1px solid var(--warn)', borderRadius: 999, display: 'inline-block' }}>● HIGH</div>
          </div>
        </div>
        <div className="formula" style={{ marginBottom: 14 }}>
          <div className="pill"><span className="k">Inherent</span><span className="v">68</span><span className="w">× 0.30</span></div>
          <div className="op">+</div>
          <div className="pill"><span className="k">Assessment</span><span className="v">81</span><span className="w">× 0.40</span></div>
          <div className="op">+</div>
          <div className="pill"><span className="k">Monitoring</span><span className="v">66</span><span className="w">× 0.30</span></div>
        </div>
        <div className="prog-bar" style={{ height: 8, background: 'rgba(255,255,255,0.06)' }}>
          <div className="prog-fill" style={{ width: '72.4%', background: 'linear-gradient(90deg, var(--accent), var(--accent-2))' }}></div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--ink-dim)' }}>
          <span>0</span><span>50 · MED</span><span>75 · HIGH</span><span>100</span>
        </div>
      </div>
    </div>
  );
}

export function RiskScoringPage() {
  useReveal();
  const features = [
    { title: 'Visual formula builder', body: 'Drag factors into weighted slots — inherent, assessment, monitoring, manual override.' },
    { title: 'Per-tenant weights', body: 'Configure your own model. Financial services scores differently than SaaS.' },
    { title: 'Live recalculation', body: 'Every signal change triggers a recompute, with full history of score over time.' },
    { title: 'Tier auto-assignment', body: 'Score buckets map to tiers — Critical / High / Medium / Low — with configurable thresholds.' },
    { title: 'Manual override', body: 'Risk owners can pin a score with a justification — change is logged and time-bound.' },
    { title: 'Drill-down explainer', body: 'Click any score to see exactly which factors contributed and by how much.' },
  ];
  return (
    <div className="landing-page">
      <div className="grid-bg" aria-hidden="true"></div>
      <SiteHeader current="risk" />
      <main>
        <SolHero
          crumb={[{ label: 'Platform', href: '/#platform' }, { label: 'Risk Scoring Engine' }]}
          eyebrow="Risk Scoring Engine · Module 04"
          title={<><span style={{ color: 'var(--ink-muted)' }}>Your model.</span><br /><em>Your weights.</em></>}
          lead="A multi-factor weighted scoring engine your auditors can read — every factor, every weight, every override is configurable per tenant and visible in the trail."
          meta={[{ v: '4 factors', l: 'composite' }, { v: 'Live', l: 'recalc' }, { v: 'Per-tenant', l: 'weights' }]}
          mock={<ScoringMock />}
        />
        <section>
          <div className="container">
            <div className="section-head reveal">
              <span className="eyebrow">What's inside</span>
              <h2>Scoring that doesn't fight your program.</h2>
              <p>Configure once, recompute continuously, override with audit trail.</p>
            </div>
            <div className="feature-grid reveal">
              {features.map(f => (
                <div className="feature-cell" key={f.title}>
                  <div className="ico"><CheckS /></div>
                  <h3>{f.title}</h3>
                  <p>{f.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
        <Related items={[
          { num: '01', title: 'Vendor Management', body: 'Tier assignments flow from score buckets directly into the registry.', href: '/solutions/vendor-management' },
          { num: '02', title: 'Assessments', body: 'Per-question scoring rolls into the assessment factor of the model.', href: '/solutions/assessments' },
          { num: '05', title: 'Continuous Monitoring', body: 'Live findings feed into the monitoring factor of the composite score.', href: '/solutions/continuous-monitoring' },
        ]} />
        <FinalCTASol title="Bring your scoring model. We'll wire it." body="Most teams have a working risk model in a spreadsheet. We'll port it into TPRM during the demo and show it scoring live." />
      </main>
      <SiteFooter />
    </div>
  );
}

/* ============================================================
   CONTINUOUS MONITORING PAGE
   ============================================================ */
function MonitoringMock() {
  const findings = [
    { sev: 'crit', src: 'CRT.sh', msg: 'New cert · *.acme-cloud.com', ts: '2m' },
    { sev: 'high', src: 'OTX', msg: 'IP 18.224.x.x flagged · botnet C2', ts: '14m' },
    { sev: 'med', src: 'Observatory', msg: 'CSP downgraded · was A, now B', ts: '47m' },
    { sev: 'med', src: 'Safe Browsing', msg: 'Clean · subdomain rescanned', ts: '1h' },
    { sev: 'high', src: 'Abuse.ch', msg: 'Domain registrar appears in feed', ts: '2h' },
  ];
  return (
    <div className="panel">
      <div className="panel-bar">
        <div className="dots"><span></span><span></span><span></span></div>
        <span>monitoring / live feed</span>
        <span className="path">8 connectors · 24h window</span>
      </div>
      <div className="panel-body">
        <div className="cm-summary" style={{ marginBottom: 14, paddingBottom: 14 }}>
          <div><strong>312</strong><em className="mono lbl-tiny">checks today</em></div>
          <div><strong style={{ color: 'var(--accent)' }}>289</strong><em className="mono lbl-tiny">clean</em></div>
          <div><strong style={{ color: 'var(--warn)' }}>18</strong><em className="mono lbl-tiny">advisory</em></div>
          <div><strong style={{ color: '#ff8585' }}>5</strong><em className="mono lbl-tiny">critical</em></div>
        </div>
        <div className="findings" style={{ gap: 0 }}>
          {findings.map((f, i) => (
            <div className="finding-row" key={i}>
              <span className="finding-src mono">{f.src}</span>
              <span><span className={`sev sla-dot ${f.sev === 'crit' ? 'breached' : f.sev === 'high' ? 'at-risk' : 'on-track'}`}></span></span>
              <span className="finding-vendor mono">acme-cloud.com</span>
              <span className="finding-msg">{f.msg}</span>
              <span className="finding-ts mono">{f.ts}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ContinuousMonitoringPage() {
  useReveal();
  const conns = [
    { name: 'CRT.sh', desc: 'SSL/TLS certificate transparency log lookups' },
    { name: 'OTX AlienVault', desc: 'Threat-intel feed for IPs, domains, file hashes' },
    { name: 'Observatory', desc: 'Mozilla site security headers grade (A — F)' },
    { name: 'Safe Browsing', desc: 'Google malware & phishing reputation API' },
    { name: 'Abuse.ch', desc: 'Open malware database lookup (URLhaus, MalwareBazaar)' },
    { name: 'Google Dorks', desc: 'Public exposure detection — credentials, configs' },
    { name: 'News Monitor', desc: 'Media-mention tracking for breach disclosures' },
    { name: 'HTML Scraper', desc: 'Custom page-content monitoring for arbitrary URLs' },
  ];
  return (
    <div className="landing-page">
      <div className="grid-bg" aria-hidden="true"></div>
      <SiteHeader current="monitoring" />
      <main>
        <SolHero
          crumb={[{ label: 'Platform', href: '/#platform' }, { label: 'Continuous Monitoring' }]}
          eyebrow="Continuous Monitoring · Module 05"
          title={<><span style={{ color: 'var(--ink-muted)' }}>Risk doesn't sleep.</span><br /><em>Neither does your feed.</em></>}
          lead="Eight monitoring sources stream live signal into your vendor risk scores — so a SOC 2 from 11 months ago isn't the only thing standing between you and a breach disclosure."
          meta={[{ v: '8', l: 'connectors' }, { v: '24/7', l: 'sync' }, { v: 'API-key', l: 'BYO' }]}
          mock={<MonitoringMock />}
        />
        <section>
          <div className="container">
            <div className="section-head reveal">
              <span className="eyebrow">Eight connectors · pluggable framework</span>
              <h2>Real-world signal, not a vanity score.</h2>
              <p>Bring your own API keys, set sync frequency per connector, and feed every finding into the scoring engine.</p>
            </div>
            <div className="conn-grid reveal">
              {conns.map(c => (
                <div className="conn-card" key={c.name}>
                  <div className="conn-mark mono">{c.name.split(' ').map(w => w[0]).join('').slice(0, 2)}</div>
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
        <Related items={[
          { num: '04', title: 'Risk Scoring', body: 'Findings flow directly into your weighted score with configurable impact.', href: '/solutions/risk-scoring' },
          { num: '03', title: 'Risk Management', body: 'Auto-generated findings land in your register with SLAs attached.', href: '/#platform' },
          { num: '08', title: 'Workflow Automation', body: 'Trigger remediation playbooks when monitoring crosses your threshold.', href: '/solutions/workflow-automation' },
        ]} />
        <FinalCTASol title="Plug in 3 connectors during the demo." body="We'll wire CRT.sh, Observatory, and Safe Browsing against your top 5 vendors live." />
      </main>
      <SiteFooter />
    </div>
  );
}

/* ============================================================
   AI VALIDATION PAGE
   ============================================================ */
function AIMock() {
  return (
    <div className="doc">
      <div className="doc-head">
        <span>SOC2-Type-II-AcmeCloud-2026.pdf</span>
        <span style={{ color: 'var(--accent)' }}>● analyzing · q.14 / 184</span>
      </div>
      <div className="doc-body">
        <p>
          <span style={{ color: 'var(--ink-dim)' }}>§ CC6.1 — Logical Access</span><br />
          Production systems require <span className="hl">multi-factor authentication</span> for all privileged accounts. <span className="hl">SSO via SAML 2.0 is enforced</span> for administrative interfaces, with fallback restricted to break-glass accounts audited weekly.
        </p>
        <p style={{ color: 'var(--ink-dim)' }}>
          Encryption at rest uses AES-256 across all data stores. Key rotation is performed every 90 days via the cloud KMS provider…
        </p>
        <div className="doc-result">
          <div style={{ color: 'var(--accent)' }}><CheckS /></div>
          <div className="text">
            <div className="label">Found · consistent</div>
            Vendor's answer "SSO is required for all admin access" is supported by §CC6.1.
            <em>"SSO via SAML 2.0 is enforced for administrative interfaces" — page 14</em>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AIValidationPage() {
  useReveal();
  const features = [
    { title: 'Privacy-first pipeline', body: 'PDF metadata stripped; NER masks emails, names, phones, addresses before any text leaves your tenant.' },
    { title: 'Hallucination guard', body: 'Every model-generated quote is fuzzy-matched against the source PDF — unverifiable claims are dropped.' },
    { title: 'Two-pass verification', body: 'Pass 2 audits Pass 1 findings, raising confidence and catching false positives.' },
    { title: 'Auto-finding generation', body: 'Conflicts become risks in your register, with severity, control mapping, and remediation owner pre-filled.' },
    { title: 'Page-cited evidence', body: 'Every finding ships with the verbatim quote and the page number it came from.' },
    { title: 'Tenant-isolated', body: 'Document content never crosses tenant boundaries; embedding store is per-tenant.' },
  ];
  const pipeline = [
    { n: '01', title: 'Ingest', body: 'PDF parsed page-by-page, structure preserved, metadata stripped.', tag: 'PDFMiner' },
    { n: '02', title: 'Sanitize', body: 'NER pipeline masks emails, names, phones, addresses, IPs.', tag: 'spaCy NER' },
    { n: '03', title: 'Chunk + Embed', body: 'Semantic chunks with overlap, embedded for retrieval.', tag: 'Vector store' },
    { n: '04', title: 'Validate', body: 'Each questionnaire answer cross-checked against retrieved evidence.', tag: 'LLM Pass 1' },
    { n: '05', title: 'Audit', body: 'Second-pass auditor reviews Pass 1 findings for confidence.', tag: 'LLM Pass 2' },
    { n: '06', title: 'Verify', body: 'Fuzzy-match every quote back to the source PDF — no hallucinations.', tag: 'Quote check' },
  ];
  return (
    <div className="landing-page">
      <div className="grid-bg" aria-hidden="true"></div>
      <SiteHeader current="ai" />
      <main>
        <SolHero
          crumb={[{ label: 'Platform', href: '/#platform' }, { label: 'AI Document Validation' }]}
          eyebrow="AI Document Validation · Module 06"
          title={<><span style={{ color: 'var(--ink-muted)' }}>Reads your vendor's SOC 2</span><br /><em>so your team doesn't have to.</em></>}
          lead="Upload a 50-page report. The platform parses it, sanitizes PII inside your tenant, and validates every questionnaire answer against the document — surfacing conflicts with verbatim, page-cited quotes."
          meta={[{ v: '~9 min', l: 'per run' }, { v: '184', l: 'questions / SOC 2' }, { v: '0 PII', l: 'leaves tenant' }]}
          mock={<AIMock />}
        />
        <section>
          <div className="container">
            <div className="section-head reveal">
              <span className="eyebrow">Why it works</span>
              <h2>Audit-grade AI, with the receipts.</h2>
              <p>Hallucinations don't ship. Every claim is bounded, page-cited, and re-verified.</p>
            </div>
            <div className="feature-grid reveal">
              {features.map(f => (
                <div className="feature-cell" key={f.title}>
                  <div className="ico"><CheckS /></div>
                  <h3>{f.title}</h3>
                  <p>{f.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
        <section style={{ paddingTop: 40 }}>
          <div className="container">
            <div className="ai-pipeline reveal">
              <div className="ai-pipeline-head">
                <span className="eyebrow" style={{ margin: 0 }}>The validation pipeline</span>
                <span className="mono lbl-tiny" style={{ color: 'var(--accent)' }}>● tenant-isolated · zero PII egress</span>
              </div>
              <div className="ai-steps">
                {pipeline.map((s, i) => (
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
          </div>
        </section>
        <Related items={[
          { num: '02', title: 'Assessments', body: 'Cross-checked answers come from your existing questionnaires.', href: '/solutions/assessments' },
          { num: '03', title: 'Risk Management', body: 'Conflicts become risks with control mapping and severity.', href: '/#platform' },
          { num: '07', title: 'Reports & Analytics', body: 'Validation findings roll into your executive PDF exports.', href: '/#platform' },
        ]} />
        <FinalCTASol title="Bring a real SOC 2. We'll validate it live." body="Send a vendor's report ahead of the call. We'll run it through the pipeline and show every finding with quotes." />
      </main>
      <SiteFooter />
    </div>
  );
}

/* ============================================================
   WORKFLOW AUTOMATION PAGE
   ============================================================ */
function AutomationMock() {
  const jobs = [
    { time: '02:00', name: 'Reassessment Check', state: 'ran', result: '12 vendors flagged' },
    { time: '03:00', name: 'Auto-Reassessment', state: 'ran', result: '8 questionnaires sent' },
    { time: '04:00', name: 'Auto-Archive', state: 'ran', result: '3 vendors archived' },
    { time: '05:00', name: 'User Triggers', state: 'ran', result: '14 rules evaluated' },
    { time: '09:00', name: 'Assessment Reminders', state: 'cur', result: 'in progress · 47/63' },
    { time: '00:05', name: 'Remediation SLA Check', state: 'queue', result: 'next run in 14h' },
  ];
  return (
    <div className="panel">
      <div className="panel-bar">
        <div className="dots"><span></span><span></span><span></span></div>
        <span>automation / scheduler</span>
        <span className="path">cron · UTC</span>
      </div>
      <div className="panel-body" style={{ padding: '8px 14px' }}>
        <table className="vtable">
          <thead><tr><th>Time</th><th>Job</th><th>State</th><th>Result</th></tr></thead>
          <tbody>
            {jobs.map(j => (
              <tr key={j.name}>
                <td className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{j.time}</td>
                <td>{j.name}</td>
                <td>
                  <span className="mono" style={{
                    fontSize: 10, padding: '2px 8px', borderRadius: 999,
                    background: j.state === 'cur' ? 'var(--accent-soft)' : 'var(--surface)',
                    color: j.state === 'cur' ? 'var(--accent)' : j.state === 'queue' ? 'var(--ink-dim)' : 'var(--ink-muted)',
                    border: '1px solid var(--line)'
                  }}>
                    {j.state === 'cur' ? '● running' : j.state === 'queue' ? 'queued' : '✓ ok'}
                  </span>
                </td>
                <td className="mono" style={{ fontSize: 11, color: 'var(--ink-dim)' }}>{j.result}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function WorkflowAutomationPage() {
  useReveal();
  const jobs = [
    { schedule: 'Daily 02:00 AM', name: 'Reassessment Check', desc: 'Trigger assessments for vendors with overdue reassessment dates.' },
    { schedule: 'Daily 09:00 AM', name: 'Assessment Reminders', desc: 'Send reminders for upcoming and overdue assessment responses.' },
    { schedule: 'Daily 00:05 UTC', name: 'Remediation SLA Check', desc: 'Dispatch SLA reminders, auto-escalate overdue remediations to risk owners.' },
    { schedule: 'Daily 03:00 AM', name: 'Auto-Reassessment', desc: 'Auto-trigger reassessments for annual-cycle vendors.' },
    { schedule: 'Daily 04:00 AM', name: 'Auto-Archive', desc: 'Archive vendors inactive for 1+ year, with deletion attestation.' },
    { schedule: 'Daily 05:00 AM', name: 'User-Defined Triggers', desc: 'Fire tenant-configured automation rules across vendors and assessments.' },
  ];
  return (
    <div className="landing-page">
      <div className="grid-bg" aria-hidden="true"></div>
      <SiteHeader current="automation" />
      <main>
        <SolHero
          crumb={[{ label: 'Platform', href: '/#platform' }, { label: 'Workflow Automation' }]}
          eyebrow="Workflow Automation · Module 08"
          title={<><span style={{ color: 'var(--ink-muted)' }}>Six jobs running</span><br /><em>while you sleep.</em></>}
          lead="Reassessment cycles, SLA escalations, auto-archive, and your own rules — all on cron, all auditable, all enforced by the platform instead of a Slack reminder."
          meta={[{ v: '6', l: 'core jobs' }, { v: 'Cron', l: 'scheduled' }, { v: 'Audit-grade', l: 'log' }]}
          mock={<AutomationMock />}
        />
        <section>
          <div className="container">
            <div className="section-head reveal">
              <span className="eyebrow">Six lifecycle jobs</span>
              <h2>The work that keeps your program honest.</h2>
              <p>Cadence, reminders, escalation, archive — automated to the point your team only sees what needs a human.</p>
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
        <Related items={[
          { num: '02', title: 'Assessments', body: 'Auto-send reassessments on schedule or on score change.', href: '/solutions/assessments' },
          { num: '05', title: 'Continuous Monitoring', body: 'Wire monitoring findings into trigger rules.', href: '/solutions/continuous-monitoring' },
          { num: '09', title: 'Administration', body: 'Audit log and RBAC make every automation traceable to a human.', href: '/#platform' },
        ]} />
        <FinalCTASol title="Replace one Slack reminder during the demo." body="Tell us your most painful manual workflow. We'll build the rule live and dry-run it against your vendor list." />
      </main>
      <SiteFooter />
    </div>
  );
}

/* ============================================================
   SOLUTION PAGES (CISO, GRC, Procurement, Financial, Healthcare, SaaS)
   ============================================================ */
const SOLUTIONS: Record<string, any> = {
  ciso: {
    nav: 'ciso', crumb: 'For CISOs', eyebrow: 'For CISOs · executive view',
    titleA: 'Portfolio risk,', titleB: 'on one screen.',
    lead: "A board-ready view of every vendor your organization shares data with — with audit-grade trail underneath every score, every override, every remediation.",
    meta: [{ v: 'Real-time', l: 'portfolio' }, { v: 'Audit-grade', l: 'trail' }, { v: 'Board-ready', l: 'reports' }],
    pains: [
      { p: 'You can\'t answer "how exposed are we to third-party X" in under a week.', s: 'Live portfolio score, segmented by tier, region, data class — refreshed continuously.' },
      { p: 'Audit prep eats two engineers for a month, every year.', s: 'Every score, override, and remediation is logged. Export the audit trail as one PDF.' },
      { p: 'Your GRC team still works out of a 9-tab spreadsheet.', s: 'Replace it with a workflow your team will actually keep current.' },
      { p: 'You learn about a vendor breach from the news.', s: 'Eight monitoring connectors page you the moment a critical signal lands.' },
    ],
    outcomes: [{ v: '< 5 min', l: 'to answer "how exposed are we"' }, { v: '1 PDF', l: 'replaces audit-prep month' }, { v: '24h', l: 'breach-disclosure SLA' }],
  },
  grc: {
    nav: 'grc', crumb: 'For GRC teams', eyebrow: 'For GRC teams · day-to-day',
    titleA: 'The spreadsheet', titleB: 'finally retires.',
    lead: "The platform is built for the people who actually run the program — questionnaires that finish, reassessments that auto-trigger, and a registry that stays current without a human babysitting it.",
    meta: [{ v: '4 frameworks', l: 'pre-built' }, { v: '6 jobs', l: 'on cron' }, { v: '< 1 hr', l: 'bulk import' }],
    pains: [
      { p: 'You spend half your week chasing vendors for SOC 2 reports.', s: 'Auto-reminders + tenant-scoped evidence vault means vendors upload once, not three times.' },
      { p: 'Reassessment cadence is "whenever someone remembers."', s: 'Cron jobs trigger reassessments by tier, score change, contract renewal — automatically.' },
      { p: 'Every assessment is a copy-paste of the last one.', s: 'SIG, ISO 27001, CAIQ ship pre-built. Build custom questionnaires once, reuse forever.' },
      { p: 'Risk register and questionnaire results live in different tools.', s: 'One tenant. Findings flow from assessments and monitoring into the register automatically.' },
    ],
    outcomes: [{ v: '4.2 d', l: 'avg vendor response' }, { v: '56%', l: 'reminder lift' }, { v: '0', l: 'tools to context-switch' }],
  },
  procure: {
    nav: 'procure', crumb: 'For Procurement', eyebrow: 'For Procurement · pre-contract',
    titleA: 'Inherent risk,', titleB: 'before signature.',
    lead: "Catch the high-risk vendor before legal sends the MSA. A lightweight inherent-risk questionnaire scores every prospective vendor in minutes — no security-team escalation required.",
    meta: [{ v: '< 10 min', l: 'inherent screen' }, { v: 'Auto-tier', l: 'on submit' }, { v: 'No escalation', l: 'for low-risk' }],
    pains: [
      { p: 'Procurement signs a vendor, then security finds out at onboarding.', s: 'Inherent-risk gate runs before contract signature. Critical vendors auto-route to security.' },
      { p: "You don't know which vendors handle PII until well after kickoff.", s: 'Data-class questions are mandatory; tier and downstream workflow follow automatically.' },
      { p: "Low-risk vendors wait two weeks behind a security review they don't need.", s: 'Low-tier vendors auto-approve. Security only sees what crosses your threshold.' },
    ],
    outcomes: [{ v: '90%', l: 'low-risk auto-approved' }, { v: '2 weeks', l: 'cycle-time saved' }, { v: '0', l: 'surprise vendors' }],
  },
  fintech: {
    nav: 'fintech', crumb: 'Financial services', eyebrow: 'Financial services · regulated',
    titleA: 'NYDFS, FFIEC, OCC —', titleB: 'mapped on day one.',
    lead: "Vendor oversight requirements that examiners actually ask about — pre-mapped to the controls and evidence the platform collects. Walk into your next exam with a single export.",
    meta: [{ v: 'NYDFS 500', l: 'mapped' }, { v: 'FFIEC AIO', l: 'aligned' }, { v: 'OCC 2013-29', l: 'reference' }],
    pains: [
      { p: 'Your examiner asks for vendor oversight evidence three weeks out.', s: 'One export covers your full vendor population, scoring rationale, and remediation history.' },
      { p: 'Critical-vendor concentration risk is a quarterly spreadsheet exercise.', s: 'Live concentration view by data class, geography, and shared subprocessor.' },
      { p: 'Subprocessor-of-subprocessor visibility is impossible.', s: 'Capture nth-party graphs as a vendor attribute; surface shared dependencies automatically.' },
    ],
    outcomes: [{ v: '1 PDF', l: 'examiner package' }, { v: 'Live', l: 'concentration view' }, { v: 'nth-party', l: 'graph' }],
  },
  health: {
    nav: 'health', crumb: 'Healthcare', eyebrow: 'Healthcare · HIPAA + HITECH',
    titleA: 'BAAs, attested.', titleB: 'PHI, accounted for.',
    lead: "A vendor program that takes the BAA seriously. Track every business associate, every PHI access path, every breach-notification SLA — and prove it at your next OCR review.",
    meta: [{ v: 'HIPAA', l: 'mapped' }, { v: 'HITECH', l: 'aligned' }, { v: 'BAA', l: 'tracked' }],
    pains: [
      { p: "You can't produce a current list of business associates with PHI access.", s: 'BAA + PHI-access flags are first-class vendor attributes; export on demand.' },
      { p: 'A subcontractor with PHI exposure gets discovered during a breach.', s: 'Subprocessor disclosure is required; flag and review chain becomes part of onboarding.' },
      { p: 'Breach-notification windows are managed in a calendar invite.', s: 'Breach SLAs are part of the remediation workflow. Auto-escalate before the 60-day mark.' },
    ],
    outcomes: [{ v: '100%', l: 'BAA coverage' }, { v: '< 60 d', l: 'breach-notify SLA' }, { v: 'OCR-ready', l: 'export' }],
  },
  saas: {
    nav: 'saas', crumb: 'SaaS & technology', eyebrow: 'SaaS & technology · supply chain',
    titleA: 'SOC 2s, aggregated.', titleB: 'Posture, continuous.',
    lead: "Your customers want a SOC 2 from every subprocessor in your stack. The platform aggregates them, validates them with AI, and re-runs the validation when your vendors update — so your trust report never goes stale.",
    meta: [{ v: 'AI-validated', l: 'SOC 2s' }, { v: 'Continuous', l: 'posture' }, { v: 'Customer-ready', l: 'trust pack' }],
    pains: [
      { p: "You email vendors annually for SOC 2s and store them in a Drive folder.", s: 'Vendors upload directly. AI validates the report against questionnaire answers in ~9 min.' },
      { p: "Your trust page lists subprocessors but their posture is opaque.", s: 'Surface monitoring score per subprocessor in a customer-facing trust pack.' },
      { p: "A subprocessor renews; you don't notice until renewal time next year.", s: 'Continuous monitoring + workflow automation re-validate on every artifact change.' },
    ],
    outcomes: [{ v: '~9 min', l: 'per SOC 2 validation' }, { v: 'Continuous', l: 'subprocessor posture' }, { v: '1 click', l: 'trust pack export' }],
  },
};

function PainTable({ rows }: { rows: { p: string; s: string }[] }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 0, border: '1px solid var(--line)', borderRadius: 'var(--r-lg)', overflow: 'hidden', background: 'var(--bg-1)' }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 0, padding: '14px 24px', borderBottom: '1px solid var(--line)', fontFamily: 'var(--font-mono)', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--ink-dim)' }}>
        <span>The pain</span>
        <span style={{ color: 'var(--accent)' }}>What we do</span>
      </div>
      {rows.map((r, i) => (
        <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 32, padding: '22px 24px', borderBottom: i < rows.length - 1 ? '1px solid var(--line)' : 'none', alignItems: 'start' }}>
          <span style={{ fontSize: 14.5, color: 'var(--ink-muted)', lineHeight: 1.55 }}>{r.p}</span>
          <span style={{ fontSize: 14.5, color: 'var(--ink)', lineHeight: 1.55, display: 'grid', gridTemplateColumns: '18px 1fr', gap: 12 }}>
            <span style={{ color: 'var(--accent)', marginTop: 3 }}><CheckS /></span>
            <span>{r.s}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

function SolutionMock({ outcomes }: { outcomes: { v: string; l: string }[] }) {
  return (
    <div className="panel">
      <div className="panel-bar">
        <div className="dots"><span></span><span></span><span></span></div>
        <span>outcomes / measured · 90d window</span>
      </div>
      <div className="panel-body">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {outcomes.map((o, i) => (
            <div key={i} style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: 18, padding: '18px 4px', borderBottom: i < outcomes.length - 1 ? '1px solid var(--line)' : 'none', alignItems: 'center' }}>
              <span style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 500, letterSpacing: '-0.03em', color: 'var(--accent)', lineHeight: 1 }}>{o.v}</span>
              <span style={{ fontSize: 14, color: 'var(--ink)', lineHeight: 1.45 }}>{o.l}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SolutionPage({ slug }: { slug: string }) {
  useReveal();
  const s = SOLUTIONS[slug];
  if (!s) return <div className="landing-page"><div className="container" style={{ padding: '100px 28px', textAlign: 'center' }}>Unknown solution.</div></div>;
  return (
    <div className="landing-page">
      <div className="grid-bg" aria-hidden="true"></div>
      <SiteHeader current={s.nav} />
      <main>
        <SolHero
          crumb={[{ label: 'Solutions', href: '/' }, { label: s.crumb }]}
          eyebrow={s.eyebrow}
          title={<><span style={{ color: 'var(--ink-muted)' }}>{s.titleA}</span><br /><em>{s.titleB}</em></>}
          lead={s.lead}
          meta={s.meta}
          mock={<SolutionMock outcomes={s.outcomes} />}
        />
        <section>
          <div className="container">
            <div className="section-head reveal">
              <span className="eyebrow">Where it hurts · what we do</span>
              <h2>The pattern we see — and the mechanism that fixes it.</h2>
              <p>Every feature exists because a real GRC team was bleeding time on the left column.</p>
            </div>
            <div className="reveal">
              <PainTable rows={s.pains} />
            </div>
          </div>
        </section>
        <section style={{ paddingTop: 30 }}>
          <div className="container">
            <div className="section-head reveal" style={{ marginBottom: 28 }}>
              <span className="eyebrow">Built on the platform</span>
              <h2 style={{ fontSize: 28, marginTop: 12 }}>The modules behind this solution</h2>
            </div>
            <div className="related reveal">
              <Link className="related-card" to="/solutions/vendor-management"><div className="num">01</div><h3>Vendor Management</h3><p>Central registry and lifecycle stages tailored to your workflow.</p><div className="arr">Open module →</div></Link>
              <Link className="related-card" to="/solutions/assessments"><div className="num">02</div><h3>Assessments</h3><p>SIG, ISO 27001, CAIQ, custom — with workflow + reminders.</p><div className="arr">Open module →</div></Link>
              <Link className="related-card" to="/solutions/risk-scoring"><div className="num">04</div><h3>Risk Scoring</h3><p>Multi-factor weighted scoring tuned to your tenant.</p><div className="arr">Open module →</div></Link>
              <Link className="related-card" to="/solutions/continuous-monitoring"><div className="num">05</div><h3>Continuous Monitoring</h3><p>8 connectors feeding live signal into your scores.</p><div className="arr">Open module →</div></Link>
              <Link className="related-card" to="/solutions/ai-validation"><div className="num">06</div><h3>AI Validation</h3><p>SOC 2s read by AI, cross-checked, page-cited.</p><div className="arr">Open module →</div></Link>
              <Link className="related-card" to="/solutions/workflow-automation"><div className="num">08</div><h3>Workflow Automation</h3><p>Trigger-condition-action rules + 6 lifecycle jobs on cron.</p><div className="arr">Open module →</div></Link>
            </div>
          </div>
        </section>
        <FinalCTASol title="See it on your portfolio." body="30-minute walkthrough — bring 10 of your real vendors and we'll show outcomes against the table above." />
      </main>
      <SiteFooter />
    </div>
  );
}
