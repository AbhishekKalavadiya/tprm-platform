/* global React, SiteHeader, SiteFooter, SolHero, Related, FinalCTASol, CheckS, useReveal */

function AutomationMock() {
  const jobs = [
    { time:'02:00', name:'Reassessment Check',    state:'ran', result:'12 vendors flagged' },
    { time:'03:00', name:'Auto-Reassessment',     state:'ran', result:'8 questionnaires sent' },
    { time:'04:00', name:'Auto-Archive',          state:'ran', result:'3 vendors archived' },
    { time:'05:00', name:'User Triggers',         state:'ran', result:'14 rules evaluated' },
    { time:'09:00', name:'Assessment Reminders',  state:'cur', result:'in progress · 47/63' },
    { time:'00:05', name:'Remediation SLA Check', state:'queue', result:'next run in 14h' },
  ];
  return (
    <div className="panel">
      <div className="panel-bar">
        <div className="dots"><span></span><span></span><span></span></div>
        <span>automation / scheduler</span>
        <span className="path">cron · UTC</span>
      </div>
      <div className="panel-body" style={{padding:'8px 14px'}}>
        <table className="vtable">
          <thead>
            <tr><th>Time</th><th>Job</th><th>State</th><th>Result</th></tr>
          </thead>
          <tbody>
            {jobs.map(j => (
              <tr key={j.name}>
                <td className="mono" style={{fontSize:11, color:'var(--ink-muted)'}}>{j.time}</td>
                <td>{j.name}</td>
                <td>
                  <span className="mono" style={{
                    fontSize:10, padding:'2px 8px', borderRadius:999,
                    background: j.state==='cur'?'var(--accent-soft)':'var(--surface)',
                    color: j.state==='cur'?'var(--accent)':j.state==='queue'?'var(--ink-dim)':'var(--ink-muted)',
                    border:'1px solid var(--line)'
                  }}>
                    {j.state==='cur'?'● running':j.state==='queue'?'queued':'✓ ok'}
                  </span>
                </td>
                <td className="mono" style={{fontSize:11, color:'var(--ink-dim)'}}>{j.result}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AutomationPage() {
  useReveal();
  const jobs = [
    { schedule:'Daily 02:00 AM', name:'Reassessment Check',    desc:'Trigger assessments for vendors with overdue reassessment dates.' },
    { schedule:'Daily 09:00 AM', name:'Assessment Reminders',  desc:'Send reminders for upcoming and overdue assessment responses.' },
    { schedule:'Daily 00:05 UTC',name:'Remediation SLA Check', desc:'Dispatch SLA reminders, auto-escalate overdue remediations to risk owners.' },
    { schedule:'Daily 03:00 AM', name:'Auto-Reassessment',     desc:'Auto-trigger reassessments for annual-cycle vendors.' },
    { schedule:'Daily 04:00 AM', name:'Auto-Archive',          desc:'Archive vendors inactive for 1+ year, with deletion attestation.' },
    { schedule:'Daily 05:00 AM', name:'User-Defined Triggers', desc:'Fire tenant-configured automation rules across vendors and assessments.' },
  ];
  return (
    <>
      <div className="grid-bg" aria-hidden="true"></div>
      <SiteHeader current="automation" />
      <main>
        <SolHero
          crumb={[{label:'Platform', href:'Landing Page.html#platform'}, {label:'Workflow Automation'}]}
          eyebrow="Workflow Automation · Module 08"
          title={<><span style={{color:'var(--ink-muted)'}}>Six jobs running</span><br/><em>while you sleep.</em></>}
          lead="Reassessment cycles, SLA escalations, auto-archive, and your own rules — all on cron, all auditable, all enforced by the platform instead of a Slack reminder."
          meta={[{v:'6', l:'core jobs'}, {v:'Cron', l:'scheduled'}, {v:'Audit-grade', l:'log'}]}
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

        <section style={{paddingTop: 30}}>
          <div className="container">
            <div className="mock-row reveal">
              <div>
                <span className="eyebrow">Trigger · Condition · Action</span>
                <h2>Build your own rules. No code.</h2>
                <p>Match the way your program actually escalates — not the way a vendor thinks it should.</p>
                <ul className="bullets">
                  <li><CheckS /><span><strong>Triggers</strong> — assessment submitted, finding created, score crossed threshold, contract renewal due.</span></li>
                  <li><CheckS /><span><strong>Conditions</strong> — vendor tier, data class, geography, owner, custom attribute.</span></li>
                  <li><CheckS /><span><strong>Actions</strong> — assign reviewer, send email, create remediation, post to webhook, change tier.</span></li>
                  <li><CheckS /><span><strong>Dry-run mode</strong> — preview which vendors a rule would match before enabling it.</span></li>
                </ul>
              </div>
              <div>
                <div className="panel">
                  <div className="panel-bar">
                    <div className="dots"><span></span><span></span><span></span></div>
                    <span>automation / rule · CR-014</span>
                  </div>
                  <div className="panel-body">
                    <div className="formula" style={{flexDirection:'column', alignItems:'stretch', gap:10}}>
                      <div style={{padding:'10px 14px', background:'var(--surface)', border:'1px solid var(--line)', borderLeft:'2px solid var(--accent)', borderRadius:'var(--r-sm)'}}>
                        <div className="mono lbl-tiny" style={{color:'var(--accent)'}}>WHEN</div>
                        <div style={{fontSize:13, color:'var(--ink)', marginTop:4}}>Risk score drops below 60</div>
                      </div>
                      <div style={{padding:'10px 14px', background:'var(--surface)', border:'1px solid var(--line)', borderLeft:'2px solid var(--warn)', borderRadius:'var(--r-sm)'}}>
                        <div className="mono lbl-tiny" style={{color:'var(--warn)'}}>IF</div>
                        <div style={{fontSize:13, color:'var(--ink)', marginTop:4}}>Tier = Critical · Data class = PII/PHI</div>
                      </div>
                      <div style={{padding:'10px 14px', background:'var(--surface)', border:'1px solid var(--line)', borderLeft:'2px solid var(--accent-2)', borderRadius:'var(--r-sm)'}}>
                        <div className="mono lbl-tiny" style={{color:'var(--accent-2)'}}>THEN</div>
                        <div style={{fontSize:13, color:'var(--ink)', marginTop:4}}>Trigger SIG Core reassessment + assign to security-team@</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <Related items={[
          {num:'02', title:'Assessments',           body:'Auto-send reassessments on schedule or on score change.',          href:'Assessments.html'},
          {num:'05', title:'Continuous Monitoring', body:'Wire monitoring findings into trigger rules.',                     href:'Continuous Monitoring.html'},
          {num:'09', title:'Administration',        body:'Audit log and RBAC make every automation traceable to a human.',  href:'Landing Page.html#platform'},
        ]} />

        <FinalCTASol
          title="Replace one Slack reminder during the demo."
          body="Tell us your most painful manual workflow. We'll build the rule live and dry-run it against your vendor list."
        />
      </main>
      <SiteFooter />
    </>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<AutomationPage />);
