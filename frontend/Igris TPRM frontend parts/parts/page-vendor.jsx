/* global React, SiteHeader, SiteFooter, SolHero, Crumb, Related, FinalCTASol, CheckS */

function VendorMgmtMock() {
  const rows = [
    { name:'Stripe',         tier:'Critical', score:82, status:'Active',   owner:'A. Mehra' },
    { name:'Acme Cloud',     tier:'High',     score:74, status:'Active',   owner:'D. Chen' },
    { name:'Sendgrid',       tier:'High',     score:78, status:'Active',   owner:'A. Mehra' },
    { name:'Datadog',        tier:'Medium',   score:88, status:'Active',   owner:'M. Khan' },
    { name:'Snowflake',      tier:'Critical', score:69, status:'Reassess', owner:'D. Chen' },
    { name:'Twilio',         tier:'Medium',   score:81, status:'Active',   owner:'M. Khan' },
  ];
  return (
    <div className="panel">
      <div className="panel-bar">
        <div className="dots"><span></span><span></span><span></span></div>
        <span>vendors / registry</span>
        <span className="path">1,284 active · 47 in onboarding</span>
      </div>
      <div className="panel-body" style={{padding:'8px 14px'}}>
        <table className="vtable">
          <thead>
            <tr>
              <th>Vendor</th><th>Tier</th><th>Score</th><th>Status</th><th>Owner</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.name}>
                <td>{r.name}</td>
                <td><span className="tier">{r.tier}</span></td>
                <td>
                  <span className="score-pill">
                    <span className="score-bar"><i style={{width:`${r.score}%`}}></i></span>
                    <span>{r.score}</span>
                  </span>
                </td>
                <td className="mono" style={{fontSize:11, color:'var(--ink-muted)'}}>{r.status}</td>
                <td className="mono" style={{fontSize:11, color:'var(--ink-muted)'}}>{r.owner}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function VendorManagementPage() {
  useReveal();
  const features = [
    { ico:'•', title:'Central registry',    body:'One source of truth for every vendor — across business units, regions, and contract owners.' },
    { ico:'•', title:'Lifecycle stages',    body:'Inherent → onboarding → active → reassess → offboarded. Each stage has its own SLAs and required artifacts.' },
    { ico:'•', title:'Bulk import',         body:'CSV/Excel import with column auto-mapping. Most teams onboard their full vendor list in under an hour.' },
    { ico:'•', title:'Custom attributes',   body:'Tag vendors by data sensitivity, regulatory scope, contract term — anything your program needs to slice on.' },
    { ico:'•', title:'Tiering rules',       body:'Auto-tier vendors by data class, criticality, spend, and integration depth — driven by your scoring model.' },
    { ico:'•', title:'Owner assignment',    body:'Internal stakeholder + vendor contact + risk owner mapped per vendor, with audit-grade change history.' },
  ];
  return (
    <>
      <div className="grid-bg" aria-hidden="true"></div>
      <SiteHeader current="vendor" />
      <main>
        <SolHero
          crumb={[{label:'Platform', href:'Landing Page.html#platform'}, {label:'Vendor Management'}]}
          eyebrow="Vendor Management · Module 01"
          title={<><span style={{color:'var(--ink-muted)'}}>One registry,</span><br/><em>every vendor.</em></>}
          lead="A purpose-built vendor lifecycle that replaces the spreadsheet, the shared drive, and the email thread — without losing the audit trail any of them gave you."
          meta={[{v:'1,284', l:'avg vendors'}, {v:'< 1 hr', l:'bulk import'}, {v:'5 stages', l:'lifecycle'}]}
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

        <section style={{paddingTop: 30}}>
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
          {num:'02', title:'Assessments',       body:'Trigger SIG/ISO/CAIQ from any lifecycle stage with one click.', href:'Assessments.html'},
          {num:'04', title:'Risk Scoring',      body:'Auto-tier vendors based on attribute weights and signals.',     href:'Risk Scoring.html'},
          {num:'08', title:'Workflow Automation', body:'Lifecycle jobs handle reassessment cadence and offboarding.', href:'Workflow Automation.html'},
        ]} />

        <FinalCTASol
          title="See your vendor portfolio in Igris."
          body="Bring a CSV of 10 vendors. We'll import, tier, and score them in a 30-minute call."
        />
      </main>
      <SiteFooter />
    </>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<VendorManagementPage />);
