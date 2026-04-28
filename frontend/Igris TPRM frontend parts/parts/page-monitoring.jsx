/* global React, SiteHeader, SiteFooter, SolHero, Related, FinalCTASol, CheckS, useReveal */

function MonitoringMock() {
  const findings = [
    { sev:'crit', src:'CRT.sh',          msg:'New cert · *.acme-cloud.com',       ts:'2m'  },
    { sev:'high', src:'OTX',             msg:'IP 18.224.x.x flagged · botnet C2', ts:'14m' },
    { sev:'med',  src:'Observatory',     msg:'CSP downgraded · was A, now B',     ts:'47m' },
    { sev:'med',  src:'Safe Browsing',   msg:'Clean · subdomain rescanned',       ts:'1h'  },
    { sev:'high', src:'Abuse.ch',        msg:'Domain registrar appears in feed',  ts:'2h'  },
  ];
  return (
    <div className="panel">
      <div className="panel-bar">
        <div className="dots"><span></span><span></span><span></span></div>
        <span>monitoring / live feed</span>
        <span className="path">8 connectors · 24h window</span>
      </div>
      <div className="panel-body">
        <div className="cm-summary" style={{marginBottom:14, paddingBottom:14}}>
          <div><strong>312</strong><em className="mono lbl-tiny">checks today</em></div>
          <div><strong style={{color:'var(--accent)'}}>289</strong><em className="mono lbl-tiny">clean</em></div>
          <div><strong style={{color:'var(--warn)'}}>18</strong><em className="mono lbl-tiny">advisory</em></div>
          <div><strong style={{color:'#ff8585'}}>5</strong><em className="mono lbl-tiny">critical</em></div>
        </div>
        <div className="findings" style={{gap:0}}>
          {findings.map((f,i) => (
            <div className="finding-row" key={i}>
              <span className="finding-src mono">{f.src}</span>
              <span><span className={`sev sla-dot ${f.sev==='crit'?'breached':f.sev==='high'?'at-risk':'on-track'}`}></span></span>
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

function MonitoringPage() {
  useReveal();
  const conns = [
    { name:'CRT.sh',           desc:'SSL/TLS certificate transparency log lookups' },
    { name:'OTX AlienVault',   desc:'Threat-intel feed for IPs, domains, file hashes' },
    { name:'Observatory',      desc:'Mozilla site security headers grade (A — F)' },
    { name:'Safe Browsing',    desc:'Google malware & phishing reputation API' },
    { name:'Abuse.ch',         desc:'Open malware database lookup (URLhaus, MalwareBazaar)' },
    { name:'Google Dorks',     desc:'Public exposure detection — credentials, configs' },
    { name:'News Monitor',     desc:'Media-mention tracking for breach disclosures' },
    { name:'HTML Scraper',     desc:'Custom page-content monitoring for arbitrary URLs' },
  ];
  return (
    <>
      <div className="grid-bg" aria-hidden="true"></div>
      <SiteHeader current="monitoring" />
      <main>
        <SolHero
          crumb={[{label:'Platform', href:'Landing Page.html#platform'}, {label:'Continuous Monitoring'}]}
          eyebrow="Continuous Monitoring · Module 05"
          title={<><span style={{color:'var(--ink-muted)'}}>Risk doesn't sleep.</span><br/><em>Neither does your feed.</em></>}
          lead="Eight monitoring sources stream live signal into your vendor risk scores — so a SOC 2 from 11 months ago isn't the only thing standing between you and a breach disclosure."
          meta={[{v:'8', l:'connectors'}, {v:'24/7', l:'sync'}, {v:'API-key', l:'BYO'}]}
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

        <section style={{paddingTop: 30}}>
          <div className="container">
            <div className="mock-row reveal">
              <div>
                <span className="eyebrow">Signal-to-score loop</span>
                <h2>Findings become risks. Automatically.</h2>
                <p>Every signal that meets your threshold becomes an entry in the vendor's risk register — pre-filled with severity, owner, and remediation SLA.</p>
                <ul className="bullets">
                  <li><CheckS /><span><strong>Configurable thresholds</strong> per connector — only what your team will action.</span></li>
                  <li><CheckS /><span><strong>Auto-finding generation</strong> with severity mapped to your scoring model.</span></li>
                  <li><CheckS /><span><strong>Dedup + cooldown</strong> so the same cert-rotation doesn't page you twice.</span></li>
                  <li><CheckS /><span><strong>SLA escalation</strong> if a critical finding isn't acknowledged in 24h.</span></li>
                </ul>
              </div>
              <div>
                <div className="panel">
                  <div className="panel-bar">
                    <div className="dots"><span></span><span></span><span></span></div>
                    <span>monitoring / connector / observatory</span>
                  </div>
                  <div className="panel-body">
                    <div style={{display:'flex', justifyContent:'space-between', alignItems:'baseline', marginBottom:18}}>
                      <div>
                        <div className="mono lbl-tiny" style={{color:'var(--ink-dim)'}}>Mozilla Observatory</div>
                        <div style={{fontSize:18, marginTop:4, color:'var(--ink)'}}>acme-cloud.com</div>
                      </div>
                      <div style={{textAlign:'right'}}>
                        <div className="mono lbl-tiny" style={{color:'var(--ink-dim)'}}>Grade · 24h trend</div>
                        <div style={{fontFamily:'var(--font-display)', fontSize:34, color:'var(--warn)', letterSpacing:'-0.02em'}}>B</div>
                      </div>
                    </div>
                    <div style={{display:'flex', flexDirection:'column', gap:8}}>
                      {[
                        {k:'Strict-Transport-Security', v:'max-age=31536000', s:'ok'},
                        {k:'Content-Security-Policy',   v:"unsafe-inline detected",  s:'warn'},
                        {k:'X-Frame-Options',           v:'DENY',                    s:'ok'},
                        {k:'Referrer-Policy',           v:'no-referrer-when-downgrade', s:'warn'},
                      ].map((r,i) => (
                        <div key={i} style={{display:'grid', gridTemplateColumns:'auto 1fr auto', gap:12, alignItems:'center', padding:'8px 12px', background:'var(--bg-1)', border:'1px solid var(--line)', borderRadius:'var(--r-sm)', fontFamily:'var(--font-mono)', fontSize:11}}>
                          <span className={`sla-dot ${r.s==='ok'?'on-track':'at-risk'}`}></span>
                          <span style={{color:'var(--ink)'}}>{r.k}</span>
                          <span style={{color:'var(--ink-dim)'}}>{r.v}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <Related items={[
          {num:'04', title:'Risk Scoring',         body:'Findings flow directly into your weighted score with configurable impact.', href:'Risk Scoring.html'},
          {num:'03', title:'Risk Management',      body:'Auto-generated findings land in your register with SLAs attached.',        href:'Landing Page.html#platform'},
          {num:'08', title:'Workflow Automation',  body:'Trigger remediation playbooks when monitoring crosses your threshold.',    href:'Workflow Automation.html'},
        ]} />

        <FinalCTASol
          title="Plug in 3 connectors during the demo."
          body="We'll wire CRT.sh, Observatory, and Safe Browsing against your top 5 vendors live."
        />
      </main>
      <SiteFooter />
    </>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<MonitoringPage />);
