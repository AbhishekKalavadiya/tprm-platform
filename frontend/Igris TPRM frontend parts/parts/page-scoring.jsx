/* global React, SiteHeader, SiteFooter, SolHero, Related, FinalCTASol, CheckS, useReveal */

function ScoringMock() {
  return (
    <div className="panel">
      <div className="panel-bar">
        <div className="dots"><span></span><span></span><span></span></div>
        <span>scoring / acme-cloud · weighted</span>
        <span className="path">recalc · 2s ago</span>
      </div>
      <div className="panel-body">
        <div style={{display:'flex', justifyContent:'space-between', alignItems:'baseline', marginBottom:18}}>
          <div>
            <div className="mono lbl-tiny" style={{color:'var(--ink-dim)'}}>Composite score</div>
            <div style={{fontFamily:'var(--font-display)', fontSize:44, color:'var(--accent)', letterSpacing:'-0.02em', lineHeight:1, marginTop:4}}>72.4</div>
          </div>
          <div style={{textAlign:'right'}}>
            <div className="mono lbl-tiny" style={{color:'var(--ink-dim)'}}>Auto-tier</div>
            <div style={{fontFamily:'var(--font-mono)', fontSize:13, color:'var(--warn)', marginTop:4, padding:'4px 10px', border:'1px solid var(--warn)', borderRadius:999, display:'inline-block'}}>● HIGH</div>
          </div>
        </div>
        <div className="formula" style={{marginBottom:14}}>
          <div className="pill"><span className="k">Inherent</span><span className="v">68</span><span className="w">× 0.30</span></div>
          <div className="op">+</div>
          <div className="pill"><span className="k">Assessment</span><span className="v">81</span><span className="w">× 0.40</span></div>
          <div className="op">+</div>
          <div className="pill"><span className="k">Monitoring</span><span className="v">66</span><span className="w">× 0.30</span></div>
        </div>
        <div className="prog-bar" style={{height:8, background:'rgba(255,255,255,0.06)'}}>
          <div className="prog-fill" style={{width:'72.4%', background:'linear-gradient(90deg, var(--accent), var(--accent-2))'}}></div>
        </div>
        <div style={{display:'flex', justifyContent:'space-between', marginTop:6, fontFamily:'var(--font-mono)', fontSize:10, color:'var(--ink-dim)'}}>
          <span>0</span><span>50 · MED</span><span>75 · HIGH</span><span>100</span>
        </div>
      </div>
    </div>
  );
}

function ScoringPage() {
  useReveal();
  const features = [
    { title:'Visual formula builder', body:'Drag factors into weighted slots — inherent, assessment, monitoring, manual override.' },
    { title:'Per-tenant weights',     body:'Configure your own model. Financial services scores differently than SaaS.' },
    { title:'Live recalculation',     body:'Every signal change triggers a recompute, with full history of score over time.' },
    { title:'Tier auto-assignment',   body:'Score buckets map to tiers — Critical / High / Medium / Low — with configurable thresholds.' },
    { title:'Manual override',        body:'Risk owners can pin a score with a justification — change is logged and time-bound.' },
    { title:'Drill-down explainer',   body:'Click any score to see exactly which factors contributed and by how much.' },
  ];
  return (
    <>
      <div className="grid-bg" aria-hidden="true"></div>
      <SiteHeader current="risk" />
      <main>
        <SolHero
          crumb={[{label:'Platform', href:'Landing Page.html#platform'}, {label:'Risk Scoring Engine'}]}
          eyebrow="Risk Scoring Engine · Module 04"
          title={<><span style={{color:'var(--ink-muted)'}}>Your model.</span><br/><em>Your weights.</em></>}
          lead="A multi-factor weighted scoring engine your auditors can read — every factor, every weight, every override is configurable per tenant and visible in the trail."
          meta={[{v:'4 factors', l:'composite'}, {v:'Live', l:'recalc'}, {v:'Per-tenant', l:'weights'}]}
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

        <section style={{paddingTop: 30}}>
          <div className="container">
            <div className="mock-row flip reveal">
              <div>
                <div className="panel">
                  <div className="panel-bar">
                    <div className="dots"><span></span><span></span><span></span></div>
                    <span>scoring / drill-down · acme-cloud</span>
                  </div>
                  <div className="panel-body">
                    {[
                      {k:'Data classification', v:'PII + PHI', i:-12, c:'crit'},
                      {k:'Pen-test cadence', v:'Quarterly',     i:+8,  c:'ok'},
                      {k:'SOC 2 freshness',  v:'72 days old',   i:+4,  c:'ok'},
                      {k:'CRT.sh anomaly',   v:'New cert · TLS',i:-2,  c:'warn'},
                      {k:'OTX threat-intel', v:'No hits',       i:+6,  c:'ok'},
                      {k:'Incident history', v:'1 (12mo ago)',  i:-4,  c:'warn'},
                    ].map((r,i) => (
                      <div key={i} style={{display:'grid', gridTemplateColumns:'1fr auto auto', gap:12, alignItems:'center', padding:'10px 0', borderBottom:'1px solid var(--line)', fontFamily:'var(--font-mono)', fontSize:11.5}}>
                        <span style={{color:'var(--ink)', fontFamily:'var(--font-body)', fontSize:13}}>{r.k}</span>
                        <span style={{color:'var(--ink-muted)'}}>{r.v}</span>
                        <span style={{color: r.i>0?'var(--accent)': r.c==='crit'?'#ff8585':'var(--warn)', minWidth:40, textAlign:'right'}}>{r.i>0?'+':''}{r.i}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div>
                <span className="eyebrow">Drill-down</span>
                <h2>Every point, accounted for.</h2>
                <p>Click any vendor's score to see the exact factor contributions. Defensible at audit, debuggable for your team.</p>
                <ul className="bullets">
                  <li><CheckS /><span><strong>Factor-level deltas</strong> — see what moved the score this week.</span></li>
                  <li><CheckS /><span><strong>Time-series view</strong> — score trend over the last 90 / 180 / 365 days.</span></li>
                  <li><CheckS /><span><strong>What-if mode</strong> — preview score impact before approving a remediation.</span></li>
                  <li><CheckS /><span><strong>Auditor export</strong> — a single PDF that reproduces the calculation.</span></li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        <Related items={[
          {num:'01', title:'Vendor Management',     body:'Tier assignments flow from score buckets directly into the registry.',  href:'Vendor Management.html'},
          {num:'02', title:'Assessments',           body:'Per-question scoring rolls into the assessment factor of the model.',   href:'Assessments.html'},
          {num:'05', title:'Continuous Monitoring', body:'Live findings feed into the monitoring factor of the composite score.', href:'Continuous Monitoring.html'},
        ]} />

        <FinalCTASol
          title="Bring your scoring model. We'll wire it."
          body="Most teams have a working risk model in a spreadsheet. We'll port it into Igris during the demo and show it scoring live."
        />
      </main>
      <SiteFooter />
    </>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<ScoringPage />);
