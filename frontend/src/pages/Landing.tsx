import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  useReveal, Counter, CheckS, IconWarn, IconX,
  SiteHeader, SiteFooter,
} from '../components/landing/LandingShared';
import '../styles/landing.css';

/* ============================================================
   HERO
   ============================================================ */
function HeroMock() {
  const points = [42, 48, 45, 52, 58, 56, 64, 62, 70, 68, 74, 78];
  const w = 260, h = 60, pad = 4;
  const max = Math.max(...points), min = Math.min(...points);
  const path = points.map((p, i) => {
    const x = pad + (i / (points.length - 1)) * (w - pad * 2);
    const y = h - pad - ((p - min) / (max - min || 1)) * (h - pad * 2);
    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');

  return (
    <div className="hero-mock">
      <div className="mock-bar">
        <div className="dots"><span></span><span></span><span></span></div>
        <div className="path">tprm.app / dashboard</div>
      </div>
      <div className="mock-body">
        <div className="mock-card">
          <div className="lbl">Active vendors</div>
          <div className="val">1,284</div>
          <div className="delta">▲ 12 this week</div>
        </div>
        <div className="mock-card">
          <div className="lbl">Open risks</div>
          <div className="val">47</div>
          <div className="delta" style={{ color: 'var(--warn)' }}>3 SLA at risk</div>
        </div>
        <div className="mock-card full">
          <div className="lbl" style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Portfolio risk score</span>
            <span style={{ color: 'var(--accent)' }}>72.4 / 100</span>
          </div>
          <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ marginTop: 8, display: 'block' }}>
            <defs>
              <linearGradient id="sparkfill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.4} />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <path d={`${path} L${w - pad},${h - pad} L${pad},${h - pad} Z`} fill="url(#sparkfill)" />
            <path d={path} fill="none" stroke="var(--accent)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <div className="mock-card full">
          <div className="lbl">Live findings</div>
          <div className="feed">
            <div className="feed-row">
              <span className="sev crit"></span>
              <span className="lbl" style={{ color: 'var(--ink)' }}>SSL cert expiring · stripe.com</span>
              <span className="ts">2m</span>
            </div>
            <div className="feed-row">
              <span className="sev high"></span>
              <span className="lbl" style={{ color: 'var(--ink)' }}>SOC 2 finding · conflict on §CC6.1</span>
              <span className="ts">14m</span>
            </div>
            <div className="feed-row">
              <span className="sev med"></span>
              <span className="lbl" style={{ color: 'var(--ink)' }}>Reassessment due · Acme Cloud</span>
              <span className="ts">1h</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Hero() {
  return (
    <header className="hero">
      <div className="container hero-grid">
        <div className="reveal">
          <span className="hero-tag">
            <span className="pulse"></span>
            <span>v1.0 — multi-tenant · SOC 2 Type II ready</span>
          </span>
          <h1>
            Third-party risk,
            <br />
            <em>continuously</em> under control.
          </h1>
          <p className="hero-sub">
            TPRM unifies vendor onboarding, assessments, AI-validated evidence,
            continuous monitoring, and remediation — in one tenant-isolated platform built for GRC teams who don't have time for spreadsheets.
          </p>
          <div className="hero-ctas">
            <Link to="/login" className="btn btn-primary">Book a demo</Link>
            <a href="#platform" className="btn btn-ghost">Explore the platform</a>
          </div>
          <div className="hero-meta">
            <span>Tenant-isolated</span>
            <span>RBAC + audit logs</span>
            <span>Deploy in hours, not quarters</span>
          </div>
        </div>
        <div className="reveal" style={{ transitionDelay: '.08s' }}>
          <HeroMock />
        </div>
      </div>
    </header>
  );
}

/* ============================================================
   STATS
   ============================================================ */
function Stats() {
  return (
    <section className="stats" style={{ padding: 0 }}>
      <div className="container">
        <div className="stats-strap">
          <span className="eyebrow">Why TPRM matters · 2025 industry data</span>
        </div>
        <div className="stats-inner">
          <div className="stat reveal">
            <div className="num"><Counter to={30} suffix="%" /></div>
            <div className="lbl">of breaches involved a third party</div>
            <div className="src">Verizon DBIR 2025</div>
          </div>
          <div className="stat reveal" style={{ transitionDelay: '.05s' }}>
            <div className="num"><em>$</em><Counter to={4.91} decimals={2} suffix="M" /></div>
            <div className="lbl">avg cost of supply-chain breach</div>
            <div className="src">IBM Cost of a Breach 2025</div>
          </div>
          <div className="stat reveal" style={{ transitionDelay: '.10s' }}>
            <div className="num"><Counter to={97} suffix="%" /></div>
            <div className="lbl">of orgs hit by ≥1 supply-chain breach</div>
            <div className="src">Atlas Systems, 2025</div>
          </div>
          <div className="stat reveal" style={{ transitionDelay: '.15s' }}>
            <div className="num"><Counter to={241} /><em> days</em></div>
            <div className="lbl">avg time to identify & contain a breach</div>
            <div className="src">IBM, 2025</div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================================================
   INDUSTRY INSIGHT
   ============================================================ */
function InsightItem({ big, label, sub }: { big: string; label: string; sub: string }) {
  return (
    <div className="insight-item">
      <div className="insight-big">{big}</div>
      <div className="insight-label">{label}</div>
      <div className="insight-sub mono">{sub}</div>
    </div>
  );
}

function IndustryInsight() {
  const yearly = [
    { y: '2020', v: 15 }, { y: '2021', v: 18 }, { y: '2022', v: 21 },
    { y: '2023', v: 29 }, { y: '2024', v: 35.5 }, { y: '2025', v: 30 },
  ];
  const max = Math.max(...yearly.map(d => d.v));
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
              {yearly.map((d, i) => (
                <div className="bar-item" key={d.y}>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ height: `${(d.v / max) * 100}%`, animationDelay: `${i * 0.06}s` }}>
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

/* ============================================================
   HOW IT WORKS
   ============================================================ */
function HowItWorks() {
  const steps = [
    { n: '01', title: 'Onboard', body: 'Bulk-import vendors with column auto-mapping. Capture contracts, data classification, and ownership in minutes.' },
    { n: '02', title: 'Assess', body: 'Send SIG, ISO 27001, CAIQ, or custom questionnaires. Track responses with a built-in workflow stepper.' },
    { n: '03', title: 'Score & Validate', body: 'Multi-factor weighted scoring with custom formulas. AI cross-checks evidence against SOC 2 reports.' },
    { n: '04', title: 'Remediate', body: 'SLA-driven remediation workflow with auto-escalation, evidence review, and risk approval chains.' },
  ];
  return (
    <section id="how">
      <div className="container">
        <div className="section-head reveal">
          <span className="eyebrow">How it works</span>
          <h2>From spreadsheet chaos to continuous control in four moves.</h2>
        </div>
        <div className="how-grid reveal">
          {steps.map(s => (
            <div className="step" key={s.n}>
              <div className="step-num">{s.n}</div>
              <h3>{s.title}</h3>
              <p>{s.body}</p>
              <div className="step-bar"><div className="step-bar-fill"></div></div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ============================================================
   PRODUCT PREVIEW
   ============================================================ */
function Pipeline() {
  const stages = [
    { name: 'Onboarding', count: 18, color: '#97a3b1' },
    { name: 'Inherent', count: 24, color: '#7df0e8' },
    { name: 'In progress', count: 41, color: '#5cf2c2' },
    { name: 'Under review', count: 12, color: '#ffb547' },
    { name: 'Risk mgmt', count: 7, color: '#ff8585' },
    { name: 'Completed', count: 96, color: '#5cf2c2' },
  ];
  const max = Math.max(...stages.map(s => s.count));
  const sample = [
    { stage: 0, name: 'Lattice HR', sla: 'on-track', ts: '2d ago' },
    { stage: 1, name: 'Cribl Cloud', sla: 'on-track', ts: '1d ago' },
    { stage: 2, name: 'Fivetran', sla: 'at-risk', ts: '4h ago' },
    { stage: 2, name: 'Segment', sla: 'on-track', ts: '8h ago' },
    { stage: 3, name: 'PagerDuty', sla: 'breached', ts: 'now' },
    { stage: 4, name: 'Vercel Analytics', sla: 'on-track', ts: '1h ago' },
  ];
  return (
    <div>
      <div className="pipe-grid">
        {stages.map((s, i) => (
          <div className="pipe-col" key={s.name}>
            <div className="pipe-head">
              <span className="pipe-name">{s.name}</span>
              <span className="pipe-count">{s.count}</span>
            </div>
            <div className="pipe-bar"><div className="pipe-fill" style={{ width: `${(s.count / max) * 100}%`, background: s.color }}></div></div>
            {sample.filter(c => c.stage === i).map(c => (
              <div className="pipe-card" key={c.name}>
                <div className="pipe-card-name">{c.name}</div>
                <div className="pipe-card-meta">
                  <span className={`sla-dot ${c.sla}`}></span>
                  <span>{c.ts}</span>
                </div>
              </div>
            ))}
            {i < stages.length - 1 && <div className="pipe-arrow">→</div>}
          </div>
        ))}
      </div>
      <div className="pipe-stats">
        <div><span className="mono lbl-tiny">Active vendors</span><strong>1,284</strong></div>
        <div><span className="mono lbl-tiny">Avg cycle time</span><strong>11.4 days</strong></div>
        <div><span className="mono lbl-tiny">Auto-archived (90d)</span><strong>62</strong></div>
        <div><span className="mono lbl-tiny">Reassessments due</span><strong style={{ color: 'var(--warn)' }}>17</strong></div>
      </div>
    </div>
  );
}

function RiskRegister() {
  const rows = [
    { id: 'RSK-1042', name: 'Encryption at rest not validated', vendor: 'Acme Cloud', sev: 'crit', sla: '2d 4h', prog: 35 },
    { id: 'RSK-1041', name: 'SSO not enforced for admin users', vendor: 'Stripe', sev: 'high', sla: '5d 12h', prog: 60 },
    { id: 'RSK-1037', name: 'Sub-processor list outdated', vendor: 'Datadog', sev: 'med', sla: '14d', prog: 80 },
    { id: 'RSK-1031', name: 'Pen-test report > 12 months old', vendor: 'Twilio', sev: 'high', sla: '7d', prog: 20 },
    { id: 'RSK-1029', name: 'No documented incident SLA', vendor: 'Snowflake', sev: 'med', sla: '21d', prog: 45 },
    { id: 'RSK-1024', name: 'GDPR DPA missing signature', vendor: 'Mailgun', sev: 'low', sla: '45d', prog: 15 },
  ];
  const counts = { crit: 9, high: 18, med: 26, low: 11 };
  return (
    <div>
      <div className="reg-summary">
        <div><span className="dot crit"></span><strong>{counts.crit}</strong><em>Critical</em></div>
        <div><span className="dot high"></span><strong>{counts.high}</strong><em>High</em></div>
        <div><span className="dot med"></span><strong>{counts.med}</strong><em>Medium</em></div>
        <div><span className="dot low"></span><strong>{counts.low}</strong><em>Low</em></div>
        <div className="reg-summary-divider"></div>
        <div><strong style={{ color: 'var(--warn)' }}>3</strong><em>SLA breached</em></div>
        <div><strong>14</strong><em>Pending approval</em></div>
      </div>
      <div className="register">
        <div className="reg-row reg-head">
          <span>ID</span><span>Risk</span><span>Vendor</span><span>Level</span><span>Progress</span><span style={{ textAlign: 'right' }}>SLA</span>
        </div>
        {rows.map(r => (
          <div className="reg-row" key={r.id}>
            <span className="id">{r.id}</span>
            <span className="name">{r.name}</span>
            <span className="vendor">{r.vendor}</span>
            <span><span className={`badge ${r.sev}`}>{r.sev === 'crit' ? 'Critical' : r.sev === 'high' ? 'High' : r.sev === 'med' ? 'Medium' : 'Low'}</span></span>
            <span className="prog-cell">
              <div className="prog-bar"><div className="prog-fill" style={{ width: `${r.prog}%` }}></div></div>
              <span className="prog-num">{r.prog}%</span>
            </span>
            <span className="sla">{r.sla}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function AssessmentView() {
  const stages = [
    { name: 'Sent', count: 24, dur: '—' },
    { name: 'Started', count: 18, dur: 'avg 2.1d' },
    { name: 'In progress', count: 41, dur: 'avg 4.6d' },
    { name: 'Submitted', count: 12, dur: 'avg 1.4d' },
    { name: 'Reviewed', count: 8, dur: 'avg 0.8d' },
  ];
  const max = Math.max(...stages.map(s => s.count));
  const recent = [
    { name: 'SIG Lite — Acme Cloud', progress: 78, q: '142 / 184', status: 'In progress' },
    { name: 'ISO 27001 — Datadog', progress: 100, q: '114 / 114', status: 'Submitted' },
    { name: 'CAIQ Lite — Stripe', progress: 45, q: '92 / 204', status: 'In progress' },
    { name: 'Custom Privacy — Mailgun', progress: 22, q: '18 / 80', status: 'Started' },
  ];
  return (
    <div>
      <div className="cm-summary">
        <div><span className="mono lbl-tiny">Active</span><strong>83</strong></div>
        <div><span className="mono lbl-tiny">Avg cycle</span><strong>11.4d</strong></div>
        <div><span className="mono lbl-tiny">Bottleneck</span><strong style={{ fontSize: 14, color: 'var(--warn)' }}>Sent → Started</strong></div>
        <div><span className="mono lbl-tiny">On-time rate</span><strong style={{ color: 'var(--accent)' }}>87%</strong></div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
        <div>
          <div className="mono lbl-tiny" style={{ marginBottom: 14 }}>Funnel · last 30 days</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {stages.map(s => (
              <div key={s.name} style={{ display: 'grid', gridTemplateColumns: '110px 1fr 80px', alignItems: 'center', gap: 14, fontSize: 12 }}>
                <span style={{ color: 'var(--ink)' }}>{s.name}</span>
                <div style={{ height: 18, background: 'rgba(255,255,255,0.04)', borderRadius: 3, overflow: 'hidden', position: 'relative' }}>
                  <div style={{ width: `${(s.count / max) * 100}%`, height: '100%', background: 'linear-gradient(90deg, var(--accent), var(--accent-2))', borderRadius: 3 }}></div>
                  <span className="mono" style={{ position: 'absolute', left: 8, top: 1, fontSize: 11, color: '#042018', fontWeight: 600 }}>{s.count}</span>
                </div>
                <span className="mono" style={{ fontSize: 10, color: 'var(--ink-dim)', textAlign: 'right' }}>{s.dur}</span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <div className="mono lbl-tiny" style={{ marginBottom: 14 }}>Recent assessments</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {recent.map(r => (
              <div key={r.name} style={{ padding: '12px 14px', border: '1px solid var(--line)', borderRadius: 8, background: 'var(--surface)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
                  <span style={{ fontSize: 13, color: 'var(--ink)' }}>{r.name}</span>
                  <span className="mono" style={{ fontSize: 10, color: 'var(--ink-dim)' }}>{r.q}</span>
                </div>
                <div className="prog-bar"><div className="prog-fill" style={{ width: `${r.progress}%` }}></div></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function ScoringView() {
  const factors = [
    { name: 'Data sensitivity', weight: 30, score: 8.4 },
    { name: 'Access criticality', weight: 25, score: 7.2 },
    { name: 'Compliance posture', weight: 20, score: 9.1 },
    { name: 'Operational impact', weight: 15, score: 6.8 },
    { name: 'Financial exposure', weight: 10, score: 5.9 },
  ];
  const composite = factors.reduce((sum, f) => sum + (f.weight / 100) * f.score, 0);
  return (
    <div>
      <div className="cm-summary">
        <div><span className="mono lbl-tiny">Composite score</span><strong style={{ color: 'var(--accent)' }}>{composite.toFixed(2)} / 10</strong></div>
        <div><span className="mono lbl-tiny">Risk tier</span><strong style={{ fontSize: 14, color: 'var(--warn)' }}>High</strong></div>
        <div><span className="mono lbl-tiny">Formula version</span><strong style={{ fontSize: 14 }}>v3.2</strong></div>
        <div><span className="mono lbl-tiny">Last recalculated</span><strong style={{ fontSize: 14 }}>2h ago</strong></div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 32 }}>
        <div>
          <div className="mono lbl-tiny" style={{ marginBottom: 14 }}>Weighted factor breakdown</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {factors.map(f => (
              <div key={f.name}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 13 }}>
                  <span style={{ color: 'var(--ink)' }}>{f.name}</span>
                  <span className="mono" style={{ color: 'var(--ink-dim)', fontSize: 11 }}>w {f.weight}% · score {f.score}</span>
                </div>
                <div style={{ height: 6, background: 'rgba(255,255,255,0.04)', borderRadius: 3, overflow: 'hidden' }}>
                  <div style={{ width: `${f.score * 10}%`, height: '100%', background: `linear-gradient(90deg, var(--accent) 0%, var(--accent-2) ${f.weight}%)`, borderRadius: 3 }}></div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div style={{ padding: 20, background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 10, fontFamily: 'var(--font-mono)', fontSize: 12, lineHeight: 1.7 }}>
          <div className="mono lbl-tiny" style={{ marginBottom: 12 }}>Custom formula · v3.2</div>
          <div style={{ color: 'var(--ink-dim)' }}>// composite_score</div>
          <div style={{ color: 'var(--ink)' }}>= 0.30 × <span style={{ color: 'var(--accent)' }}>data_sensitivity</span></div>
          <div style={{ color: 'var(--ink)' }}>+ 0.25 × <span style={{ color: 'var(--accent)' }}>access_criticality</span></div>
          <div style={{ color: 'var(--ink)' }}>+ 0.20 × <span style={{ color: 'var(--accent)' }}>compliance_posture</span></div>
          <div style={{ color: 'var(--ink)' }}>+ 0.15 × <span style={{ color: 'var(--accent)' }}>operational_impact</span></div>
          <div style={{ color: 'var(--ink)' }}>+ 0.10 × <span style={{ color: 'var(--accent)' }}>financial_exposure</span></div>
          <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--line)', color: 'var(--ink-dim)' }}>// tier mapping</div>
          <div style={{ color: 'var(--ink)' }}>0–4 <span style={{ color: 'var(--accent)' }}>Low</span> · 4–7 <span style={{ color: 'var(--warn)' }}>Med</span> · 7–9 <span style={{ color: '#ff8585' }}>High</span> · 9+ <span style={{ color: '#ff8585' }}>Critical</span></div>
        </div>
      </div>
    </div>
  );
}

function ProductPreview() {
  const [tab, setTab] = useState('pipeline');
  return (
    <section id="platform" style={{ paddingTop: 60 }}>
      <div className="container">
        <div className="section-head reveal">
          <span className="eyebrow">The platform</span>
          <h2>One workspace for the whole vendor lifecycle.</h2>
          <p>Vendor registry, assessments, risk register, scoring, and monitoring — interlocked, not bolted together.</p>
        </div>
        <div className="preview reveal">
          <div className="preview-head">
            <div className="dots" style={{ display: 'flex', gap: 6 }}>
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--line-2)', display: 'inline-block' }}></span>
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--line-2)', display: 'inline-block' }}></span>
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--line-2)', display: 'inline-block' }}></span>
            </div>
            <span style={{ marginLeft: 'auto' }}>tprm.app / workspace / acme-corp</span>
          </div>
          <div className="preview-tabs" role="tablist">
            <button className={tab === 'pipeline' ? 'active' : ''} onClick={() => setTab('pipeline')}>Vendor pipeline</button>
            <button className={tab === 'register' ? 'active' : ''} onClick={() => setTab('register')}>Risk register</button>
            <button className={tab === 'assess' ? 'active' : ''} onClick={() => setTab('assess')}>Assessment workflow</button>
            <button className={tab === 'scoring' ? 'active' : ''} onClick={() => setTab('scoring')}>Scoring engine</button>
          </div>
          <div className="preview-body">
            {tab === 'pipeline' && <Pipeline />}
            {tab === 'register' && <RiskRegister />}
            {tab === 'assess' && <AssessmentView />}
            {tab === 'scoring' && <ScoringView />}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================================================
   AI SPOTLIGHT
   ============================================================ */
function AISpotlight() {
  const pipeline = [
    { n: '01', title: 'Ingest', body: 'PDF parsed page-by-page, structure preserved, metadata stripped.', tag: 'PDFMiner' },
    { n: '02', title: 'Sanitize', body: 'NER pipeline masks emails, names, phones, addresses, IPs.', tag: 'spaCy NER' },
    { n: '03', title: 'Chunk + Embed', body: 'Semantic chunks with overlap, embedded for retrieval.', tag: 'Vector store' },
    { n: '04', title: 'Validate', body: 'Each questionnaire answer cross-checked against retrieved evidence.', tag: 'LLM Pass 1' },
    { n: '05', title: 'Audit', body: 'Second-pass auditor reviews Pass 1 findings for confidence.', tag: 'LLM Pass 2' },
    { n: '06', title: 'Verify', body: 'Fuzzy-match every quote back to the source PDF — no hallucinations.', tag: 'Quote check' },
  ];
  const findings = [
    { type: 'consistent', q: 'Q.14 — SSO enforced for admin', evidence: '§CC6.1 · pg 14', conf: 98 },
    { type: 'consistent', q: 'Q.27 — Encryption at rest', evidence: '§CC6.7 · pg 21', conf: 96 },
    { type: 'conflict', q: 'Q.42 — Pen-test cadence', evidence: '§CC4.1 · pg 33', conf: 91 },
    { type: 'consistent', q: 'Q.55 — Incident response SLA', evidence: '§CC7.3 · pg 41', conf: 94 },
    { type: 'unsupported', q: 'Q.71 — DLP coverage', evidence: 'not found', conf: 88 },
  ];
  return (
    <section id="ai" className="ai-section">
      <div className="container">
        <div className="section-head reveal" style={{ maxWidth: 760 }}>
          <span className="eyebrow">AI document validation · the headline feature</span>
          <h2>Reads your vendor's SOC&nbsp;2 so your team doesn't have to.</h2>
          <p>Upload a 50-page report. The platform parses it, sanitizes PII inside your tenant, and validates every questionnaire answer against the document — surfacing conflicts with verbatim, page-cited quotes.</p>
        </div>

        <div className="spotlight reveal">
          <div>
            <ul className="ai-features">
              <li><CheckS /><span><strong>Privacy-first pipeline.</strong> PDF metadata stripped; NER masks emails, names, phones, addresses, and IPs before any text leaves your tenant.</span></li>
              <li><CheckS /><span><strong>Hallucination guard.</strong> Every model-generated quote is fuzzy-matched against the source PDF — unverifiable claims are dropped.</span></li>
              <li><CheckS /><span><strong>Two-pass verification.</strong> Pass 2 audits Pass 1's findings, raising confidence and catching false positives.</span></li>
              <li><CheckS /><span><strong>Auto-finding generation.</strong> Conflicts become risks in your register, with severity, control mapping, and remediation owner pre-filled.</span></li>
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
          </div>
        </div>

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

        <div className="ai-findings reveal">
          <div className="ai-findings-head">
            <div>
              <h3>Validation results · live preview</h3>
              <p className="mono lbl-tiny" style={{ marginTop: 6 }}>SOC2-Type-II-AcmeCloud-2026.pdf · 184 answers cross-checked</p>
            </div>
            <div className="ai-findings-summary">
              <div><strong style={{ color: 'var(--accent)' }}>168</strong><em>consistent</em></div>
              <div><strong style={{ color: 'var(--warn)' }}>9</strong><em>conflicts</em></div>
              <div><strong style={{ color: '#ff8585' }}>7</strong><em>unsupported</em></div>
            </div>
          </div>
          <div className="ai-finding-list">
            {findings.map((f, i) => (
              <div className={`ai-finding ai-${f.type}`} key={i}>
                <span className="ai-fin-icon">
                  {f.type === 'consistent' ? <CheckS /> : f.type === 'conflict' ? <IconWarn /> : <IconX />}
                </span>
                <span className="ai-fin-q">{f.q}</span>
                <span className="ai-fin-type mono">
                  {f.type === 'consistent' ? 'Consistent' : f.type === 'conflict' ? 'Conflict' : 'Unsupported'}
                </span>
                <span className="ai-fin-evidence mono">{f.evidence}</span>
                <span className="ai-fin-conf">
                  <span className="conf-bar"><span className="conf-fill" style={{ width: `${f.conf}%` }}></span></span>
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

/* ============================================================
   MODULES
   ============================================================ */
function Modules() {
  const items = [
    { n: '01', title: 'Vendor Management', body: 'Central registry, lifecycle tracking, bulk import, custom attributes.', href: '/solutions/vendor-management' },
    { n: '02', title: 'Assessments', body: 'SIG, ISO 27001, CAIQ, custom questionnaires with workflow stepper.', href: '/solutions/assessments' },
    { n: '03', title: 'Risk Management', body: 'Identify, approve, remediate, and close risks with SLA tracking.', href: '#platform' },
    { n: '04', title: 'Risk Scoring Engine', body: 'Multi-factor weighted scoring with a visual formula builder.', href: '/solutions/risk-scoring' },
    { n: '05', title: 'Continuous Monitoring', body: '8 connectors out of the box — CRT.sh, OTX, Observatory, and more.', href: '/solutions/continuous-monitoring' },
    { n: '06', title: 'AI Document Validation', body: 'Privacy-first LLM analysis of SOC 2 reports against vendor answers.', href: '/solutions/ai-validation' },
    { n: '07', title: 'Reports & Analytics', body: 'Heatmaps, trends, bottleneck analysis, executive PDF exports.', href: '#platform' },
    { n: '08', title: 'Workflow Automation', body: 'Trigger-condition-action rules, lifecycle jobs, vendor offboarding.', href: '/solutions/workflow-automation' },
    { n: '09', title: 'Administration', body: 'Tenants, RBAC, audit logs, SLA + scoring + email configuration.', href: '#platform' },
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
            <Link className="module" to={i.href} key={i.n}>
              <div className="num">{i.n}</div>
              <h3>{i.title}</h3>
              <p>{i.body}</p>
              <div className="arr">Learn more <span>→</span></div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ============================================================
   AUTOMATION
   ============================================================ */
function Automation() {
  const jobs = [
    { schedule: 'Daily 02:00 AM', name: 'Reassessment Check', desc: 'Trigger assessments for vendors with overdue reassessment dates' },
    { schedule: 'Daily 09:00 AM', name: 'Assessment Reminders', desc: 'Send reminders for upcoming/overdue assessments' },
    { schedule: 'Daily 00:05 UTC', name: 'Remediation SLA Check', desc: 'Dispatch SLA reminders, auto-escalate overdue remediations' },
    { schedule: 'Daily 03:00 AM', name: 'Auto-Reassessment', desc: 'Auto-trigger reassessments for annual-cycle vendors' },
    { schedule: 'Daily 04:00 AM', name: 'Auto-Archive', desc: 'Archive vendors inactive 1+ year' },
    { schedule: 'Daily 05:00 AM', name: 'User-Defined Triggers', desc: 'Fire tenant-configured automation rules' },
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

/* ============================================================
   COMPLIANCE
   ============================================================ */
function Compliance() {
  const frameworks = [
    { name: 'SOC 2 Type II', desc: 'Audited' },
    { name: 'ISO 27001', desc: 'Certified' },
    { name: 'GDPR', desc: 'DPA ready' },
    { name: 'HIPAA', desc: 'BAA available' },
    { name: 'NIST CSF 2.0', desc: 'Mapped' },
    { name: 'PCI DSS 4.0', desc: 'Compatible' },
  ];
  return (
    <section style={{ paddingTop: 40 }}>
      <div className="container">
        <div className="compliance reveal">
          <div>
            <span className="eyebrow">Compliance</span>
            <h2 style={{ marginTop: 14 }}>Built on the same controls we help you assess.</h2>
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

/* ============================================================
   FAQ
   ============================================================ */
function FAQ() {
  const [open, setOpen] = useState(0);
  const qs = [
    { q: 'How is this platform different from a GRC platform like Archer or ServiceNow?', a: "This platform is purpose-built for third-party risk — not a generic GRC tool with vendor fields bolted on. Every workflow, from inherent assessment to offboarding, is modeled around the vendor lifecycle. You get continuous monitoring, AI document validation, and SLA-driven remediation out of the box." },
    { q: 'How does multi-tenancy work? Is my data isolated?', a: "Each tenant runs in a fully isolated database environment. Tenant resolution happens via request headers and is enforced on every API call. There is no shared schema between customers — your data never crosses the wire alongside another tenant's." },
    { q: 'What questionnaire frameworks are supported out of the box?', a: "SIG Lite, SIG Core, ISO 27001, CAIQ Lite, plus inherent risk and offboarding templates. You can also build custom questionnaires with text, radio, checkbox, file upload, rating, and date-picker question types." },
    { q: 'Does the AI validation send our vendor documents to a third-party model?', a: "Documents are parsed and sanitized inside your tenant before any text reaches the model. PDF metadata is stripped, and NER masks emails, phone numbers, names, and addresses. Every AI quote is fuzzy-matched back to the source — hallucinations don't ship." },
    { q: 'Which monitoring sources are included?', a: "Eight connectors out of the box: CRT.sh, OTX AlienVault, Mozilla Observatory, Google Safe Browsing, Abuse.ch, Google Dorks, a news monitor, and a generic HTML scraper. The connector framework is pluggable — add custom data sources via API keys." },
    { q: 'How long does deployment take?', a: "Hours, not quarters. Bring your vendor list as CSV or Excel, run the column auto-mapper, and you're scoring risk on day one. Most teams complete first-vendor onboarding inside their first week." },
  ];
  return (
    <section id="faq">
      <div className="container">
        <div className="section-head reveal">
          <span className="eyebrow">Frequently asked</span>
          <h2>What CISOs ask before signing.</h2>
        </div>
        <div className="faq reveal">
          {qs.map((item, i) => (
            <div className={`faq-item ${open === i ? 'open' : ''}`} key={i}>
              <button className="faq-q" onClick={() => setOpen(open === i ? -1 : i)}>
                <span>{item.q}</span>
                <span className="faq-icon">{open === i ? '−' : '+'}</span>
              </button>
              <div className="faq-a"><div className="faq-a-inner">{item.a}</div></div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ============================================================
   FINAL CTA
   ============================================================ */
function FinalCTA() {
  return (
    <section id="demo" style={{ paddingBottom: 60 }}>
      <div className="container">
        <div className="final-cta reveal">
          <span className="eyebrow">Ready when you are</span>
          <h2 style={{ marginTop: 14 }}>See it run on your vendor portfolio.</h2>
          <p>30-minute walkthrough with a GRC engineer. We'll import 10 of your real vendors, score them, and show you what's at risk by the end of the call.</p>
          <div className="cta-row">
            <Link to="/login" className="btn btn-primary">Book a demo</Link>
            <a href="#" className="btn btn-ghost">Read the docs</a>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================================================
   LANDING PAGE
   ============================================================ */
const Landing = () => {
  useReveal();
  return (
    <div className="landing-page">
      <div className="grid-bg" aria-hidden="true"></div>
      <SiteHeader current="platform" />
      <main>
        <Hero />
        <Stats />
        <IndustryInsight />
        <HowItWorks />
        <ProductPreview />
        <AISpotlight />
        <Modules />
        <Automation />
        <Compliance />
        <FAQ />
        <FinalCTA />
      </main>
      <SiteFooter />
    </div>
  );
};

export default Landing;
