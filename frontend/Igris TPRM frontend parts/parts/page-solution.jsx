/* global React, SiteHeader, SiteFooter, SolHero, Related, FinalCTASol, CheckS, useReveal */

const SOLUTIONS = {
  ciso: {
    nav: 'ciso',
    crumb: 'For CISOs',
    eyebrow: 'For CISOs · executive view',
    titleA: 'Portfolio risk,',
    titleB: 'on one screen.',
    lead: "A board-ready view of every vendor your organization shares data with — with audit-grade trail underneath every score, every override, every remediation.",
    meta: [{v:'Real-time', l:'portfolio'}, {v:'Audit-grade', l:'trail'}, {v:'Board-ready', l:'reports'}],
    pains: [
      { p:'You can\'t answer "how exposed are we to third-party X" in under a week.',     s:'Live portfolio score, segmented by tier, region, data class — refreshed continuously.' },
      { p:'Audit prep eats two engineers for a month, every year.',                       s:'Every score, override, and remediation is logged. Export the audit trail as one PDF.' },
      { p:'Your GRC team still works out of a 9-tab spreadsheet.',                        s:'Replace it with a workflow your team will actually keep current.' },
      { p:'You learn about a vendor breach from the news.',                               s:'Eight monitoring connectors page you the moment a critical signal lands.' },
    ],
    outcomes: [{v:'< 5 min', l:'to answer "how exposed are we"'}, {v:'1 PDF', l:'replaces audit-prep month'}, {v:'24h', l:'breach-disclosure SLA'}],
  },
  grc: {
    nav: 'grc',
    crumb: 'For GRC teams',
    eyebrow: 'For GRC teams · day-to-day',
    titleA: 'The spreadsheet',
    titleB: 'finally retires.',
    lead: "The platform is built for the people who actually run the program — questionnaires that finish, reassessments that auto-trigger, and a registry that stays current without a human babysitting it.",
    meta: [{v:'4 frameworks', l:'pre-built'}, {v:'6 jobs', l:'on cron'}, {v:'< 1 hr', l:'bulk import'}],
    pains: [
      { p:'You spend half your week chasing vendors for SOC 2 reports.',                  s:'Auto-reminders + tenant-scoped evidence vault means vendors upload once, not three times.' },
      { p:'Reassessment cadence is "whenever someone remembers."',                        s:'Cron jobs trigger reassessments by tier, score change, contract renewal — automatically.' },
      { p:'Every assessment is a copy-paste of the last one.',                            s:'SIG, ISO 27001, CAIQ ship pre-built. Build custom questionnaires once, reuse forever.' },
      { p:'Risk register and questionnaire results live in different tools.',             s:'One tenant. Findings flow from assessments and monitoring into the register automatically.' },
    ],
    outcomes: [{v:'4.2 d', l:'avg vendor response'}, {v:'56%', l:'reminder lift'}, {v:'0', l:'tools to context-switch'}],
  },
  procure: {
    nav: 'procure',
    crumb: 'For Procurement',
    eyebrow: 'For Procurement · pre-contract',
    titleA: 'Inherent risk,',
    titleB: 'before signature.',
    lead: "Catch the high-risk vendor before legal sends the MSA. A lightweight inherent-risk questionnaire scores every prospective vendor in minutes — no security-team escalation required.",
    meta: [{v:'< 10 min', l:'inherent screen'}, {v:'Auto-tier', l:'on submit'}, {v:'No escalation', l:'for low-risk'}],
    pains: [
      { p:'Procurement signs a vendor, then security finds out at onboarding.',           s:'Inherent-risk gate runs before contract signature. Critical vendors auto-route to security.' },
      { p:'You don\'t know which vendors handle PII until well after kickoff.',           s:'Data-class questions are mandatory; tier and downstream workflow follow automatically.' },
      { p:'Low-risk vendors wait two weeks behind a security review they don\'t need.',   s:'Low-tier vendors auto-approve. Security only sees what crosses your threshold.' },
    ],
    outcomes: [{v:'90%', l:'low-risk auto-approved'}, {v:'2 weeks', l:'cycle-time saved'}, {v:'0', l:'surprise vendors'}],
  },
  fintech: {
    nav: 'fintech',
    crumb: 'Financial services',
    eyebrow: 'Financial services · regulated',
    titleA: 'NYDFS, FFIEC, OCC —',
    titleB: 'mapped on day one.',
    lead: "Vendor oversight requirements that examiners actually ask about — pre-mapped to the controls and evidence the platform collects. Walk into your next exam with a single export.",
    meta: [{v:'NYDFS 500', l:'mapped'}, {v:'FFIEC AIO', l:'aligned'}, {v:'OCC 2013-29', l:'reference'}],
    pains: [
      { p:'Your examiner asks for vendor oversight evidence three weeks out.',            s:'One export covers your full vendor population, scoring rationale, and remediation history.' },
      { p:'Critical-vendor concentration risk is a quarterly spreadsheet exercise.',      s:'Live concentration view by data class, geography, and shared subprocessor.' },
      { p:'Subprocessor-of-subprocessor visibility is impossible.',                       s:'Capture nth-party graphs as a vendor attribute; surface shared dependencies automatically.' },
    ],
    outcomes: [{v:'1 PDF', l:'examiner package'}, {v:'Live', l:'concentration view'}, {v:'nth-party', l:'graph'}],
  },
  health: {
    nav: 'health',
    crumb: 'Healthcare',
    eyebrow: 'Healthcare · HIPAA + HITECH',
    titleA: 'BAAs, attested.',
    titleB: 'PHI, accounted for.',
    lead: "A vendor program that takes the BAA seriously. Track every business associate, every PHI access path, every breach-notification SLA — and prove it at your next OCR review.",
    meta: [{v:'HIPAA', l:'mapped'}, {v:'HITECH', l:'aligned'}, {v:'BAA', l:'tracked'}],
    pains: [
      { p:'You can\'t produce a current list of business associates with PHI access.',    s:'BAA + PHI-access flags are first-class vendor attributes; export on demand.' },
      { p:'A subcontractor with PHI exposure gets discovered during a breach.',           s:'Subprocessor disclosure is required; flag and review chain becomes part of onboarding.' },
      { p:'Breach-notification windows are managed in a calendar invite.',                s:'Breach SLAs are part of the remediation workflow. Auto-escalate before the 60-day mark.' },
    ],
    outcomes: [{v:'100%', l:'BAA coverage'}, {v:'< 60 d', l:'breach-notify SLA'}, {v:'OCR-ready', l:'export'}],
  },
  saas: {
    nav: 'saas',
    crumb: 'SaaS & technology',
    eyebrow: 'SaaS & technology · supply chain',
    titleA: 'SOC 2s, aggregated.',
    titleB: 'Posture, continuous.',
    lead: "Your customers want a SOC 2 from every subprocessor in your stack. The platform aggregates them, validates them with AI, and re-runs the validation when your vendors update — so your trust report never goes stale.",
    meta: [{v:'AI-validated', l:'SOC 2s'}, {v:'Continuous', l:'posture'}, {v:'Customer-ready', l:'trust pack'}],
    pains: [
      { p:'You email vendors annually for SOC 2s and store them in a Drive folder.',     s:'Vendors upload directly. AI validates the report against questionnaire answers in ~9 min.' },
      { p:'Your trust page lists subprocessors but their posture is opaque.',             s:'Surface monitoring score per subprocessor in a customer-facing trust pack.' },
      { p:'A subprocessor renews; you don\'t notice until renewal time next year.',       s:'Continuous monitoring + workflow automation re-validate on every artifact change.' },
    ],
    outcomes: [{v:'~9 min', l:'per SOC 2 validation'}, {v:'Continuous', l:'subprocessor posture'}, {v:'1 click', l:'trust pack export'}],
  },
};

function PainTable({ rows }) {
  return (
    <div style={{display:'grid', gridTemplateColumns:'1fr', gap:0, border:'1px solid var(--line)', borderRadius:'var(--r-lg)', overflow:'hidden', background:'var(--bg-1)'}}>
      <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:0, padding:'14px 24px', borderBottom:'1px solid var(--line)', fontFamily:'var(--font-mono)', fontSize:11, textTransform:'uppercase', letterSpacing:'0.1em', color:'var(--ink-dim)'}}>
        <span>The pain</span>
        <span style={{color:'var(--accent)'}}>What we do</span>
      </div>
      {rows.map((r,i) => (
        <div key={i} style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:32, padding:'22px 24px', borderBottom: i<rows.length-1?'1px solid var(--line)':'none', alignItems:'start'}}>
          <span style={{fontSize:14.5, color:'var(--ink-muted)', lineHeight:1.55}}>{r.p}</span>
          <span style={{fontSize:14.5, color:'var(--ink)', lineHeight:1.55, display:'grid', gridTemplateColumns:'18px 1fr', gap:12}}>
            <span style={{color:'var(--accent)', marginTop:3}}><CheckS /></span>
            <span>{r.s}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

function SolutionMock({ outcomes }) {
  return (
    <div className="panel">
      <div className="panel-bar">
        <div className="dots"><span></span><span></span><span></span></div>
        <span>outcomes / measured · 90d window</span>
      </div>
      <div className="panel-body">
        <div style={{display:'flex', flexDirection:'column', gap:14}}>
          {outcomes.map((o,i) => (
            <div key={i} style={{display:'grid', gridTemplateColumns:'120px 1fr', gap:18, padding:'18px 4px', borderBottom: i<outcomes.length-1?'1px solid var(--line)':'none', alignItems:'center'}}>
              <span style={{fontFamily:'var(--font-display)', fontSize:30, fontWeight:500, letterSpacing:'-0.03em', color:'var(--accent)', lineHeight:1}}>{o.v}</span>
              <span style={{fontSize:14, color:'var(--ink)', lineHeight:1.45}}>{o.l}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SolutionPage({ slug }) {
  useReveal();
  const s = SOLUTIONS[slug];
  if (!s) return <div>Unknown solution.</div>;
  return (
    <>
      <div className="grid-bg" aria-hidden="true"></div>
      <SiteHeader current={s.nav} />
      <main>
        <SolHero
          crumb={[{label:'Solutions', href:'#'}, {label: s.crumb}]}
          eyebrow={s.eyebrow}
          title={<><span style={{color:'var(--ink-muted)'}}>{s.titleA}</span><br/><em>{s.titleB}</em></>}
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

        <section style={{paddingTop: 30}}>
          <div className="container">
            <div className="section-head reveal" style={{marginBottom:28}}>
              <span className="eyebrow">Built on the platform</span>
              <h2 style={{fontSize:28, marginTop:12}}>The modules behind this solution</h2>
            </div>
            <div className="related reveal">
              <a className="related-card" href="Vendor Management.html"><div className="num">01</div><h3>Vendor Management</h3><p>Central registry and lifecycle stages tailored to your workflow.</p><div className="arr">Open module →</div></a>
              <a className="related-card" href="Assessments.html"><div className="num">02</div><h3>Assessments</h3><p>SIG, ISO 27001, CAIQ, custom — with workflow + reminders.</p><div className="arr">Open module →</div></a>
              <a className="related-card" href="Risk Scoring.html"><div className="num">04</div><h3>Risk Scoring</h3><p>Multi-factor weighted scoring tuned to your tenant.</p><div className="arr">Open module →</div></a>
              <a className="related-card" href="Continuous Monitoring.html"><div className="num">05</div><h3>Continuous Monitoring</h3><p>8 connectors feeding live signal into your scores.</p><div className="arr">Open module →</div></a>
              <a className="related-card" href="AI Validation.html"><div className="num">06</div><h3>AI Validation</h3><p>SOC 2s read by AI, cross-checked, page-cited.</p><div className="arr">Open module →</div></a>
              <a className="related-card" href="Workflow Automation.html"><div className="num">08</div><h3>Workflow Automation</h3><p>Trigger-condition-action rules + 6 lifecycle jobs on cron.</p><div className="arr">Open module →</div></a>
            </div>
          </div>
        </section>

        <FinalCTASol
          title="See it on your portfolio."
          body="30-minute walkthrough — bring 10 of your real vendors and we'll show outcomes against the table above."
        />
      </main>
      <SiteFooter />
    </>
  );
}

Object.assign(window, { SolutionPage });
