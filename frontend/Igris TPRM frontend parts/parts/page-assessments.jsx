/* global React, SiteHeader, SiteFooter, SolHero, Related, FinalCTASol, CheckS, useReveal */

function AssessmentsMock() {
  const sections = [
    { name:'Governance & risk',          done:14, total:14, status:'done' },
    { name:'Information security policy',done:12, total:12, status:'done' },
    { name:'Access control',             done:9,  total:11, status:'cur'  },
    { name:'Cryptography',               done:0,  total:8,  status:'todo' },
    { name:'Operations security',        done:0,  total:18, status:'todo' },
  ];
  return (
    <div className="panel">
      <div className="panel-bar">
        <div className="dots"><span></span><span></span><span></span></div>
        <span>assessments / acme-cloud / iso-27001</span>
        <span className="path">35 / 63 answered</span>
      </div>
      <div className="panel-body">
        <div className="reg-summary" style={{marginBottom:14, paddingBottom:14}}>
          <div><strong>56%</strong><em>complete</em></div>
          <div className="reg-summary-divider"></div>
          <div><strong>4.2 d</strong><em>avg time-to-respond</em></div>
          <div className="reg-summary-divider"></div>
          <div><strong>2</strong><em>follow-ups open</em></div>
        </div>
        <div style={{display:'flex', flexDirection:'column', gap:8}}>
          {sections.map(s => (
            <div key={s.name} style={{display:'grid', gridTemplateColumns:'1fr 80px 60px', gap:12, alignItems:'center', padding:'10px 12px', background:'var(--bg-1)', border:'1px solid var(--line)', borderRadius:'var(--r-sm)'}}>
              <span style={{fontSize:13, color: s.status==='todo'?'var(--ink-dim)':'var(--ink)'}}>{s.name}</span>
              <span className="prog-bar"><span className="prog-fill" style={{width:`${(s.done/s.total)*100}%`, background: s.status==='cur'?'var(--warn)':'var(--accent)'}}></span></span>
              <span className="mono" style={{fontSize:11, color:'var(--ink-dim)', textAlign:'right'}}>{s.done}/{s.total}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function AssessmentsPage() {
  useReveal();
  const features = [
    { title:'Pre-built frameworks', body:'SIG Lite, SIG Core, ISO 27001 Annex A, CAIQ Lite — ready to send on day one.' },
    { title:'Custom questionnaires', body:'Text, radio, checkbox, file upload, rating, and date-picker question types with conditional logic.' },
    { title:'Workflow stepper',     body:'Draft → sent → in-progress → vendor-submitted → reviewed → approved. Each transition is logged.' },
    { title:'Evidence requests',    body:'Vendors upload SOC 2, pen-tests, ISO certs directly into a tenant-isolated evidence vault.' },
    { title:'Auto-reminders',       body:'Daily 9am job nudges vendors on overdue questions; configurable cadence per assessment.' },
    { title:'Approval routing',     body:'Multi-stage approval with risk-owner, security-team, and legal sign-offs as needed.' },
  ];
  return (
    <>
      <div className="grid-bg" aria-hidden="true"></div>
      <SiteHeader current="assessments" />
      <main>
        <SolHero
          crumb={[{label:'Platform', href:'Landing Page.html#platform'}, {label:'Assessments'}]}
          eyebrow="Assessments · Module 02"
          title={<><span style={{color:'var(--ink-muted)'}}>Questionnaires that</span><br/><em>actually finish.</em></>}
          lead="SIG, ISO 27001, CAIQ, and custom questionnaires with a workflow stepper your security team trusts and your vendors don't ignore."
          meta={[{v:'4 frameworks', l:'pre-built'}, {v:'4.2 d', l:'avg response'}, {v:'56%', l:'reminder lift'}]}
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

        <section style={{paddingTop: 30}}>
          <div className="container">
            <div className="mock-row flip reveal">
              <div>
                <div className="panel">
                  <div className="panel-bar">
                    <div className="dots"><span></span><span></span><span></span></div>
                    <span>assessments / question · q.27</span>
                  </div>
                  <div className="panel-body">
                    <div style={{fontFamily:'var(--font-mono)', fontSize:11, color:'var(--ink-dim)', marginBottom:8}}>§ A.10 — Cryptography</div>
                    <div style={{fontSize:14.5, color:'var(--ink)', marginBottom:18}}>Q.27 — Is data at rest encrypted using a key managed by a hardware security module?</div>
                    <div style={{display:'flex', flexDirection:'column', gap:8}}>
                      <div style={{padding:'10px 12px', background:'var(--surface)', border:'1px solid var(--accent-line)', borderRadius:'var(--r-sm)', fontSize:13}}>
                        <span style={{color:'var(--accent)', fontFamily:'var(--font-mono)', fontSize:11, marginRight:10}}>● selected</span>
                        Yes — AES-256 with cloud KMS HSM
                      </div>
                      <div style={{padding:'10px 12px', background:'var(--bg-1)', border:'1px solid var(--line)', borderRadius:'var(--r-sm)', fontSize:13, color:'var(--ink-muted)'}}>Yes — software-managed keys</div>
                      <div style={{padding:'10px 12px', background:'var(--bg-1)', border:'1px solid var(--line)', borderRadius:'var(--r-sm)', fontSize:13, color:'var(--ink-muted)'}}>No</div>
                    </div>
                    <div style={{marginTop:14, padding:12, background:'var(--bg-1)', border:'1px dashed var(--line-2)', borderRadius:'var(--r-sm)', fontSize:12, fontFamily:'var(--font-mono)', color:'var(--ink-dim)'}}>
                      📎 evidence/soc2-acme-2026.pdf · attached by vendor
                    </div>
                  </div>
                </div>
              </div>
              <div>
                <span className="eyebrow">Question builder</span>
                <h2>Six question types. Conditional logic. Required evidence.</h2>
                <p>Build a custom questionnaire in minutes — and reuse it across every vendor in the same risk tier.</p>
                <ul className="bullets">
                  <li><CheckS /><span><strong>Conditional logic</strong> — branch follow-up questions based on a previous answer.</span></li>
                  <li><CheckS /><span><strong>Required evidence</strong> — gate question completion on a file attachment.</span></li>
                  <li><CheckS /><span><strong>Per-question scoring</strong> — assign weight; auto-roll into the vendor's risk score.</span></li>
                  <li><CheckS /><span><strong>Re-use across tiers</strong> — clone, version, and assign to vendor cohorts.</span></li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        <Related items={[
          {num:'01', title:'Vendor Management',      body:'Send the right questionnaire to the right vendor at the right stage.', href:'Vendor Management.html'},
          {num:'06', title:'AI Document Validation', body:'Cross-check vendor answers against their uploaded SOC 2 report.',      href:'AI Validation.html'},
          {num:'08', title:'Workflow Automation',    body:'Auto-trigger reassessments and reminders on schedule.',                href:'Workflow Automation.html'},
        ]} />

        <FinalCTASol
          title="Send your first assessment in 30 minutes."
          body="We'll spin up a SIG Lite assessment against a real vendor in your portfolio during the demo."
        />
      </main>
      <SiteFooter />
    </>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<AssessmentsPage />);
