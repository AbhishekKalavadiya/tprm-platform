/* global React, SiteHeader, SiteFooter, SolHero, Related, FinalCTASol, CheckS, useReveal */

function AIMock() {
  return (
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
          <div style={{color:'var(--accent)'}}><CheckS /></div>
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

function AIPage() {
  useReveal();
  const features = [
    { title:'Privacy-first pipeline',  body:'PDF metadata stripped; NER masks emails, names, phones, addresses, IPs before any text leaves your tenant.' },
    { title:'Hallucination guard',     body:'Every model-generated quote is fuzzy-matched against the source PDF — unverifiable claims are dropped.' },
    { title:'Two-pass verification',   body:'Pass 2 audits Pass 1 findings, raising confidence and catching false positives.' },
    { title:'Auto-finding generation', body:'Conflicts become risks in your register, with severity, control mapping, and remediation owner pre-filled.' },
    { title:'Page-cited evidence',     body:'Every finding ships with the verbatim quote and the page number it came from.' },
    { title:'Tenant-isolated',         body:'Document content never crosses tenant boundaries; embedding store is per-tenant.' },
  ];
  const pipeline = [
    { n:'01', title:'Ingest',         body:'PDF parsed page-by-page, structure preserved, metadata stripped.', tag:'PDFMiner' },
    { n:'02', title:'Sanitize',       body:'NER pipeline masks emails, names, phones, addresses, IPs.',         tag:'spaCy NER' },
    { n:'03', title:'Chunk + Embed',  body:'Semantic chunks with overlap, embedded for retrieval.',             tag:'Vector store' },
    { n:'04', title:'Validate',       body:'Each questionnaire answer cross-checked against retrieved evidence.', tag:'LLM Pass 1' },
    { n:'05', title:'Audit',          body:'Second-pass auditor reviews Pass 1 findings for confidence.',        tag:'LLM Pass 2' },
    { n:'06', title:'Verify',         body:'Fuzzy-match every quote back to the source PDF — no hallucinations.', tag:'Quote check' },
  ];
  return (
    <>
      <div className="grid-bg" aria-hidden="true"></div>
      <SiteHeader current="ai" />
      <main>
        <SolHero
          crumb={[{label:'Platform', href:'Landing Page.html#platform'}, {label:'AI Document Validation'}]}
          eyebrow="AI Document Validation · Module 06"
          title={<><span style={{color:'var(--ink-muted)'}}>Reads your vendor's SOC 2</span><br/><em>so your team doesn't have to.</em></>}
          lead="Upload a 50-page report. The platform parses it, sanitizes PII inside your tenant, and validates every questionnaire answer against the document — surfacing conflicts with verbatim, page-cited quotes."
          meta={[{v:'~9 min', l:'per run'}, {v:'184', l:'questions / SOC 2'}, {v:'0 PII', l:'leaves tenant'}]}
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

        <section style={{paddingTop: 40}}>
          <div className="container">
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
          </div>
        </section>

        <Related items={[
          {num:'02', title:'Assessments',          body:'Cross-checked answers come from your existing questionnaires.', href:'Assessments.html'},
          {num:'03', title:'Risk Management',      body:'Conflicts become risks with control mapping and severity.',     href:'Landing Page.html#platform'},
          {num:'07', title:'Reports & Analytics',  body:'Validation findings roll into your executive PDF exports.',     href:'Landing Page.html#platform'},
        ]} />

        <FinalCTASol
          title="Bring a real SOC 2. We'll validate it live."
          body="Send a vendor's report ahead of the call. We'll run it through the pipeline and show every finding with quotes."
        />
      </main>
      <SiteFooter />
    </>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<AIPage />);
