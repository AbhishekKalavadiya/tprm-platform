/* global React */
const { useState } = React;

/* ============== How It Works ============== */
function HowItWorks() {
  const steps = [
    { n:'01', title:'Onboard', body:'Bulk-import vendors with column auto-mapping. Capture contracts, data classification, and ownership in minutes.' },
    { n:'02', title:'Assess', body:'Send SIG, ISO 27001, CAIQ, or custom questionnaires. Track responses with a built-in workflow stepper.' },
    { n:'03', title:'Score & Validate', body:'Multi-factor weighted scoring with custom formulas. AI cross-checks evidence against SOC 2 reports.' },
    { n:'04', title:'Remediate', body:'SLA-driven remediation workflow with auto-escalation, evidence review, and risk approval chains.' },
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

/* ============== Product Preview (Pipeline · Risk Register · CM · Findings) ============== */
function ProductPreview() {
  const [tab, setTab] = useState('pipeline');
  return (
    <section id="platform" style={{paddingTop: 60}}>
      <div className="container">
        <div className="section-head reveal">
          <span className="eyebrow">The platform</span>
          <h2>One workspace for the whole vendor lifecycle.</h2>
          <p>Vendor registry, assessments, risk register, scoring, and monitoring — interlocked, not bolted together.</p>
        </div>

        <div className="preview reveal">
          <div className="preview-head">
            <div className="dots" style={{display:'flex', gap:6}}>
              <span style={{width:10,height:10,borderRadius:'50%',background:'var(--line-2)',display:'inline-block'}}></span>
              <span style={{width:10,height:10,borderRadius:'50%',background:'var(--line-2)',display:'inline-block'}}></span>
              <span style={{width:10,height:10,borderRadius:'50%',background:'var(--line-2)',display:'inline-block'}}></span>
            </div>
            <span style={{marginLeft:'auto'}}>igris.app / workspace / acme-corp</span>
          </div>
          <div className="preview-tabs" role="tablist">
            <button className={tab==='pipeline'?'active':''} onClick={()=>setTab('pipeline')}>Vendor pipeline</button>
            <button className={tab==='register'?'active':''} onClick={()=>setTab('register')}>Risk register</button>
            <button className={tab==='assess'?'active':''} onClick={()=>setTab('assess')}>Assessment workflow</button>
            <button className={tab==='scoring'?'active':''} onClick={()=>setTab('scoring')}>Scoring engine</button>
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

/* ----- Vendor Lifecycle Pipeline ----- */
function Pipeline() {
  const stages = [
    { name:'Onboarding',     count: 18, color:'#97a3b1' },
    { name:'Inherent',       count: 24, color:'#7df0e8' },
    { name:'In progress',    count: 41, color:'#5cf2c2' },
    { name:'Under review',   count: 12, color:'#ffb547' },
    { name:'Risk mgmt',      count:  7, color:'#ff8585' },
    { name:'Completed',      count: 96, color:'#5cf2c2' },
  ];
  const max = Math.max(...stages.map(s=>s.count));
  const sample = [
    { stage:0, name:'Lattice HR',       sla:'on-track',  ts:'2d ago' },
    { stage:1, name:'Cribl Cloud',      sla:'on-track',  ts:'1d ago' },
    { stage:2, name:'Fivetran',         sla:'at-risk',   ts:'4h ago' },
    { stage:2, name:'Segment',          sla:'on-track',  ts:'8h ago' },
    { stage:3, name:'PagerDuty',        sla:'breached',  ts:'now' },
    { stage:4, name:'Vercel Analytics', sla:'on-track',  ts:'1h ago' },
  ];
  return (
    <div>
      <div className="pipe-grid">
        {stages.map((s,i) => (
          <div className="pipe-col" key={s.name}>
            <div className="pipe-head">
              <span className="pipe-name">{s.name}</span>
              <span className="pipe-count">{s.count}</span>
            </div>
            <div className="pipe-bar"><div className="pipe-fill" style={{width:`${(s.count/max)*100}%`, background:s.color}}></div></div>
            {sample.filter(c=>c.stage===i).map(c => (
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
        <div><span className="mono lbl-tiny">Reassessments due</span><strong style={{color:'var(--warn)'}}>17</strong></div>
      </div>
    </div>
  );
}

/* ----- Risk Register ----- */
function RiskRegister() {
  const rows = [
    { id:'RSK-1042', name:'Encryption at rest not validated',  vendor:'Acme Cloud',  sev:'crit', sla:'2d 4h',  prog: 35 },
    { id:'RSK-1041', name:'SSO not enforced for admin users',  vendor:'Stripe',      sev:'high', sla:'5d 12h', prog: 60 },
    { id:'RSK-1037', name:'Sub-processor list outdated',       vendor:'Datadog',     sev:'med',  sla:'14d',    prog: 80 },
    { id:'RSK-1031', name:'Pen-test report > 12 months old',   vendor:'Twilio',      sev:'high', sla:'7d',     prog: 20 },
    { id:'RSK-1029', name:'No documented incident SLA',        vendor:'Snowflake',   sev:'med',  sla:'21d',    prog: 45 },
    { id:'RSK-1024', name:'GDPR DPA missing signature',        vendor:'Mailgun',     sev:'low',  sla:'45d',    prog: 15 },
  ];
  const counts = { crit:9, high:18, med:26, low:11 };
  return (
    <div>
      <div className="reg-summary">
        <div><span className="dot crit"></span><strong>{counts.crit}</strong><em>Critical</em></div>
        <div><span className="dot high"></span><strong>{counts.high}</strong><em>High</em></div>
        <div><span className="dot med"></span><strong>{counts.med}</strong><em>Medium</em></div>
        <div><span className="dot low"></span><strong>{counts.low}</strong><em>Low</em></div>
        <div className="reg-summary-divider"></div>
        <div><strong style={{color:'var(--warn)'}}>3</strong><em>SLA breached</em></div>
        <div><strong>14</strong><em>Pending approval</em></div>
      </div>
      <div className="register">
        <div className="reg-row reg-head">
          <span>ID</span><span>Risk</span><span>Vendor</span><span>Level</span><span>Progress</span><span style={{textAlign:'right'}}>SLA</span>
        </div>
        {rows.map(r => (
          <div className="reg-row" key={r.id}>
            <span className="id">{r.id}</span>
            <span className="name">{r.name}</span>
            <span className="vendor">{r.vendor}</span>
            <span><span className={`badge ${r.sev}`}>{r.sev === 'crit' ? 'Critical' : r.sev === 'high' ? 'High' : r.sev === 'med' ? 'Medium' : 'Low'}</span></span>
            <span className="prog-cell">
              <div className="prog-bar"><div className="prog-fill" style={{width:`${r.prog}%`}}></div></div>
              <span className="prog-num">{r.prog}%</span>
            </span>
            <span className="sla">{r.sla}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ----- Assessment Workflow ----- */
function AssessmentView() {
  const stages = [
    { name:'Sent',       count: 24, dur:'—' },
    { name:'Started',    count: 18, dur:'avg 2.1d' },
    { name:'In progress',count: 41, dur:'avg 4.6d' },
    { name:'Submitted',  count: 12, dur:'avg 1.4d' },
    { name:'Reviewed',   count:  8, dur:'avg 0.8d' },
  ];
  const max = Math.max(...stages.map(s=>s.count));
  const recent = [
    { name:'SIG Lite — Acme Cloud',        progress: 78, q:'142 / 184', status:'In progress' },
    { name:'ISO 27001 — Datadog',          progress: 100, q:'114 / 114', status:'Submitted' },
    { name:'CAIQ Lite — Stripe',           progress: 45, q:'92 / 204',  status:'In progress' },
    { name:'Custom Privacy — Mailgun',     progress: 22, q:'18 / 80',   status:'Started' },
  ];
  return (
    <div>
      <div className="cm-summary">
        <div><span className="mono lbl-tiny">Active</span><strong>83</strong></div>
        <div><span className="mono lbl-tiny">Avg cycle</span><strong>11.4d</strong></div>
        <div><span className="mono lbl-tiny">Bottleneck</span><strong style={{fontSize:14, color:'var(--warn)'}}>Sent → Started</strong></div>
        <div><span className="mono lbl-tiny">On-time rate</span><strong style={{color:'var(--accent)'}}>87%</strong></div>
      </div>
      <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:24}}>
        <div>
          <div className="mono lbl-tiny" style={{marginBottom:14}}>Funnel · last 30 days</div>
          <div style={{display:'flex', flexDirection:'column', gap:10}}>
            {stages.map(s => (
              <div key={s.name} style={{display:'grid', gridTemplateColumns:'110px 1fr 80px', alignItems:'center', gap:14, fontSize:12}}>
                <span style={{color:'var(--ink)'}}>{s.name}</span>
                <div style={{height:18, background:'rgba(255,255,255,0.04)', borderRadius:3, overflow:'hidden', position:'relative'}}>
                  <div style={{width:`${(s.count/max)*100}%`, height:'100%', background:'linear-gradient(90deg, var(--accent), var(--accent-2))', borderRadius:3}}></div>
                  <span className="mono" style={{position:'absolute', left:8, top:1, fontSize:11, color:'#042018', fontWeight:600}}>{s.count}</span>
                </div>
                <span className="mono" style={{fontSize:10, color:'var(--ink-dim)', textAlign:'right'}}>{s.dur}</span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <div className="mono lbl-tiny" style={{marginBottom:14}}>Recent assessments</div>
          <div style={{display:'flex', flexDirection:'column', gap:10}}>
            {recent.map(r => (
              <div key={r.name} style={{padding:'12px 14px', border:'1px solid var(--line)', borderRadius:8, background:'var(--surface)'}}>
                <div style={{display:'flex', justifyContent:'space-between', alignItems:'baseline', marginBottom:6}}>
                  <span style={{fontSize:13, color:'var(--ink)'}}>{r.name}</span>
                  <span className="mono" style={{fontSize:10, color:'var(--ink-dim)'}}>{r.q}</span>
                </div>
                <div className="prog-bar"><div className="prog-fill" style={{width:`${r.progress}%`}}></div></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ----- Scoring Engine ----- */
function ScoringView() {
  const factors = [
    { name:'Data sensitivity',    weight: 30, score: 8.4 },
    { name:'Access criticality',  weight: 25, score: 7.2 },
    { name:'Compliance posture',  weight: 20, score: 9.1 },
    { name:'Operational impact',  weight: 15, score: 6.8 },
    { name:'Financial exposure',  weight: 10, score: 5.9 },
  ];
  const composite = factors.reduce((sum,f) => sum + (f.weight/100) * f.score, 0);
  return (
    <div>
      <div className="cm-summary">
        <div><span className="mono lbl-tiny">Composite score</span><strong style={{color:'var(--accent)'}}>{composite.toFixed(2)} / 10</strong></div>
        <div><span className="mono lbl-tiny">Risk tier</span><strong style={{fontSize:14, color:'var(--warn)'}}>High</strong></div>
        <div><span className="mono lbl-tiny">Formula version</span><strong style={{fontSize:14}}>v3.2</strong></div>
        <div><span className="mono lbl-tiny">Last recalculated</span><strong style={{fontSize:14}}>2h ago</strong></div>
      </div>
      <div style={{display:'grid', gridTemplateColumns:'1.4fr 1fr', gap:32}}>
        <div>
          <div className="mono lbl-tiny" style={{marginBottom:14}}>Weighted factor breakdown</div>
          <div style={{display:'flex', flexDirection:'column', gap:14}}>
            {factors.map(f => (
              <div key={f.name}>
                <div style={{display:'flex', justifyContent:'space-between', marginBottom:6, fontSize:13}}>
                  <span style={{color:'var(--ink)'}}>{f.name}</span>
                  <span className="mono" style={{color:'var(--ink-dim)', fontSize:11}}>w {f.weight}% · score {f.score}</span>
                </div>
                <div style={{height:6, background:'rgba(255,255,255,0.04)', borderRadius:3, overflow:'hidden'}}>
                  <div style={{width:`${f.score*10}%`, height:'100%', background:`linear-gradient(90deg, var(--accent) 0%, var(--accent-2) ${f.weight}%)`, borderRadius:3}}></div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div style={{padding:20, background:'var(--surface)', border:'1px solid var(--line)', borderRadius:10, fontFamily:'var(--font-mono)', fontSize:12, lineHeight:1.7}}>
          <div className="mono lbl-tiny" style={{marginBottom:12}}>Custom formula · v3.2</div>
          <div style={{color:'var(--ink-dim)'}}>// composite_score</div>
          <div style={{color:'var(--ink)'}}>= 0.30 × <span style={{color:'var(--accent)'}}>data_sensitivity</span></div>
          <div style={{color:'var(--ink)'}}>+ 0.25 × <span style={{color:'var(--accent)'}}>access_criticality</span></div>
          <div style={{color:'var(--ink)'}}>+ 0.20 × <span style={{color:'var(--accent)'}}>compliance_posture</span></div>
          <div style={{color:'var(--ink)'}}>+ 0.15 × <span style={{color:'var(--accent)'}}>operational_impact</span></div>
          <div style={{color:'var(--ink)'}}>+ 0.10 × <span style={{color:'var(--accent)'}}>financial_exposure</span></div>
          <div style={{marginTop:14, paddingTop:12, borderTop:'1px solid var(--line)', color:'var(--ink-dim)'}}>// tier mapping</div>
          <div style={{color:'var(--ink)'}}>0–4 <span style={{color:'var(--accent)'}}>Low</span> · 4–7 <span style={{color:'var(--warn)'}}>Med</span> · 7–9 <span style={{color:'#ff8585'}}>High</span> · 9+ <span style={{color:'#ff8585'}}>Critical</span></div>
        </div>
      </div>
    </div>
  );
}

Object.assign(window, { HowItWorks, ProductPreview });
