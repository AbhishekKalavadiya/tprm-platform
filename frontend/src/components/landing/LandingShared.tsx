import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

/* ============================================================
   Shared components for Landing & Solution pages
   ============================================================ */

/* ---------- Reveal-on-scroll hook ---------- */
export function useReveal() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.querySelectorAll('.landing-page .reveal').forEach(el => el.classList.add('in'));
      return;
    }
    const els = document.querySelectorAll('.landing-page .reveal');
    const io = new IntersectionObserver(
      entries => {
        entries.forEach(e => {
          if (e.isIntersecting) {
            e.target.classList.add('in');
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    els.forEach(el => io.observe(el));
    return () => io.disconnect();
  }, []);
}

/* ---------- Animated counter ---------- */
export function Counter({ to, prefix = '', suffix = '', decimals = 0, duration = 1400 }: {
  to: number; prefix?: string; suffix?: string; decimals?: number; duration?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [val, setVal] = useState(0);
  const started = useRef(false);

  useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver(
      entries => {
        entries.forEach(e => {
          if (e.isIntersecting && !started.current) {
            started.current = true;
            const start = performance.now();
            const tick = (now: number) => {
              const t = Math.min(1, (now - start) / duration);
              const eased = 1 - Math.pow(1 - t, 3);
              setVal(to * eased);
              if (t < 1) requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
          }
        });
      },
      { threshold: 0.4 }
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [to, duration]);

  const display = decimals > 0 ? val.toFixed(decimals) : Math.round(val).toLocaleString();
  return <span ref={ref}>{prefix}{display}{suffix}</span>;
}

/* ---------- Check icon ---------- */
export function CheckS() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}

export function IconWarn() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 9v4M12 17h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
    </svg>
  );
}

export function IconX() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

/* ---------- Mega-menu icon ---------- */
export function MegaIcon({ name }: { name: string }) {
  const props = { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: '2', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (name) {
    case 'vendor':      return <svg {...props}><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /></svg>;
    case 'assessments': return <svg {...props}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><path d="M9 14l2 2 4-4" /></svg>;
    case 'risk':        return <svg {...props}><path d="M3 3v18h18" /><path d="M7 14l4-4 3 3 5-7" /></svg>;
    case 'monitoring':  return <svg {...props}><circle cx="12" cy="12" r="3" /><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12z" /></svg>;
    case 'ai':          return <svg {...props}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><path d="M8 13h2M8 17h6" /></svg>;
    case 'automation':  return <svg {...props}><polyline points="22 12 18 12 15 21 9 3 6 12 2 12" /></svg>;
    case 'ciso':        return <svg {...props}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>;
    case 'grc':         return <svg {...props}><circle cx="9" cy="7" r="4" /><path d="M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2" /><circle cx="17" cy="7" r="3" /></svg>;
    case 'procure':     return <svg {...props}><circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" /><path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6" /></svg>;
    case 'fintech':     return <svg {...props}><rect x="3" y="3" width="18" height="14" rx="2" /><path d="M3 8h18M8 13h2" /></svg>;
    case 'health':      return <svg {...props}><path d="M12 8v8M8 12h8" /><circle cx="12" cy="12" r="10" /></svg>;
    case 'saas':        return <svg {...props}><path d="M21 15a4 4 0 0 1-4 4H7a5 5 0 0 1-1-9.9A5.5 5.5 0 0 1 17 9a4.5 4.5 0 0 1 4 6z" /></svg>;
    case 'docs':        return <svg {...props}><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></svg>;
    case 'changelog':   return <svg {...props}><path d="M12 8v4l3 2" /><circle cx="12" cy="12" r="10" /></svg>;
    case 'blog':        return <svg {...props}><path d="M4 4v16M20 4v16M4 4h16M4 20h16M9 9h6M9 13h6M9 17h3" /></svg>;
    case 'security':    return <svg {...props}><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>;
    default:            return <svg {...props}><circle cx="12" cy="12" r="9" /></svg>;
  }
}

/* ---------- Navigation data ---------- */
const NAV_PRODUCTS = [
  { key: 'vendor', href: '/solutions/vendor-management', name: 'Vendor Management', desc: 'Lifecycle, registry, bulk import, custom attributes' },
  { key: 'assessments', href: '/solutions/assessments', name: 'Assessments', desc: 'SIG, ISO 27001, CAIQ, custom questionnaires' },
  { key: 'risk', href: '/solutions/risk-scoring', name: 'Risk Scoring Engine', desc: 'Multi-factor weighted scoring with formula builder' },
  { key: 'monitoring', href: '/solutions/continuous-monitoring', name: 'Continuous Monitoring', desc: '8 connectors · CRT.sh, OTX, Observatory & more' },
  { key: 'ai', href: '/solutions/ai-validation', name: 'AI Document Validation', desc: 'Privacy-first SOC 2 cross-checking with quote-cited findings', tag: 'New' },
  { key: 'automation', href: '/solutions/workflow-automation', name: 'Workflow Automation', desc: 'Trigger-condition-action rules and lifecycle jobs' },
];

const NAV_SOLUTIONS = [
  { key: 'ciso', href: '/solutions/for-cisos', name: 'For CISOs', desc: 'Portfolio-level risk visibility with audit-grade trail' },
  { key: 'grc', href: '/solutions/for-grc-teams', name: 'For GRC teams', desc: 'Replace spreadsheet TPRM with continuous control' },
  { key: 'procure', href: '/solutions/for-procurement', name: 'For Procurement', desc: 'Inherent risk pre-screen before contract signature' },
  { key: 'fintech', href: '/solutions/financial-services', name: 'Financial services', desc: 'NYDFS, FFIEC, OCC vendor oversight requirements' },
  { key: 'health', href: '/solutions/healthcare', name: 'Healthcare', desc: 'BAA, HIPAA, HITECH vendor risk programs' },
  { key: 'saas', href: '/solutions/saas-technology', name: 'SaaS & technology', desc: 'SOC 2 evidence aggregation across your supply chain' },
];

const NAV_RESOURCES = [
  { key: 'docs', href: '#', name: 'Documentation', desc: 'API reference, deployment, configuration guides' },
  { key: 'changelog', href: '#', name: 'Changelog', desc: 'Release notes, version history, migration paths' },
  { key: 'blog', href: '#', name: 'Blog', desc: 'TPRM playbooks, frameworks, postmortems' },
  { key: 'security', href: '#', name: 'Trust & security', desc: 'SOC 2 report, subprocessors, DPA, pen-test summaries' },
];

/* ---------- Mega panel ---------- */
function MegaPanel({ items, columns = 2, footLabel, footHref, meta }: {
  items: { key: string; href: string; name: string; desc: string; tag?: string }[];
  columns?: number; footLabel?: string; footHref?: string; meta?: string;
}) {
  return (
    <div className={`mega-panel ${columns === 1 ? 'solo' : ''}`}>
      <div className={`mega-grid ${columns === 3 ? 'three' : ''}`} style={columns === 1 ? { gridTemplateColumns: '1fr' } : undefined}>
        {items.map(it => (
          <Link className="mega-link" to={it.href} key={it.key}>
            <span className="mega-icon"><MegaIcon name={it.key} /></span>
            <span>
              <span className="mega-name">{it.name}{it.tag && <span className="mega-tag">{it.tag}</span>}</span>
              <span className="mega-desc">{it.desc}</span>
            </span>
          </Link>
        ))}
      </div>
      {(footLabel || meta) && (
        <div className="mega-foot">
          {footLabel && <Link to={footHref || '#'}>{footLabel} <span>→</span></Link>}
          {meta && <span className="meta">{meta}</span>}
        </div>
      )}
    </div>
  );
}

/* ---------- Site Header ---------- */
export function SiteHeader({ current }: { current?: string }) {
  const productKeys = NAV_PRODUCTS.map(p => p.key);
  const isProduct = productKeys.includes(current || '');
  return (
    <nav className="nav">
      <div className="container nav-inner">
        <Link to="/" className="logo">
          <span className="logo-mark">I</span>
          <span>TPRM<span style={{ color: 'var(--ink-dim)' }}>/</span>TPRM</span>
        </Link>
        <div className="nav-links mega">
          <div className="nav-item">
            <button className={`nav-trigger ${isProduct || current === 'platform' ? 'active' : ''}`}>
              Platform<span className="caret"></span>
            </button>
            <MegaPanel items={NAV_PRODUCTS} columns={2} footLabel="See the full platform" footHref="/#platform" meta="9 modules · one tenant" />
          </div>
          <div className="nav-item">
            <button className={`nav-trigger ${current === 'solutions' ? 'active' : ''}`}>
              Solutions<span className="caret"></span>
            </button>
            <MegaPanel items={NAV_SOLUTIONS} columns={2} footLabel="View all solutions" meta="By role · by industry" />
          </div>
          <a href="/#pricing" className={`nav-link ${current === 'pricing' ? 'active' : ''}`}>Pricing</a>
          <div className="nav-item">
            <button className={`nav-trigger ${current === 'resources' ? 'active' : ''}`}>
              Resources<span className="caret"></span>
            </button>
            <MegaPanel items={NAV_RESOURCES} columns={1} footLabel="Browse resource library" />
          </div>
          <a href="/#faq" className="nav-link">FAQ</a>
        </div>
        <div className="nav-cta">
          <Link to="/login" className="btn btn-ghost" style={{ height: 36, padding: '0 14px', fontSize: 13 }}>Sign in</Link>
          <Link to="/register" className="btn btn-primary" style={{ height: 36, padding: '0 14px', fontSize: 13 }}>Book demo</Link>
        </div>
      </div>
    </nav>
  );
}

/* ---------- Site Footer ---------- */
export function SiteFooter() {
  return (
    <footer>
      <div className="container">
        <div className="foot-grid">
          <div className="foot-col">
            <Link to="/" className="logo" style={{ marginBottom: 14 }}>
              <span className="logo-mark">I</span>
              <span>TPRM<span style={{ color: 'var(--ink-dim)' }}>/</span>TPRM</span>
            </Link>
            <p style={{ fontSize: 13, lineHeight: 1.6, maxWidth: 280 }}>
              Multi-tenant third-party risk management for GRC teams who measure twice and assess continuously.
            </p>
          </div>
          <div className="foot-col">
            <h4>Platform</h4>
            <Link to="/solutions/vendor-management">Vendor management</Link>
            <Link to="/solutions/assessments">Assessments</Link>
            <Link to="/solutions/risk-scoring">Risk scoring</Link>
            <Link to="/solutions/continuous-monitoring">Continuous monitoring</Link>
            <Link to="/solutions/ai-validation">AI validation</Link>
            <Link to="/solutions/workflow-automation">Workflow automation</Link>
          </div>
          <div className="foot-col">
            <h4>Resources</h4>
            <a href="#">Documentation</a>
            <a href="#">API reference</a>
            <a href="#">Changelog</a>
            <a href="#">Security</a>
            <a href="#">Status</a>
          </div>
          <div className="foot-col">
            <h4>Company</h4>
            <a href="#">About</a>
            <a href="#">Customers</a>
            <a href="#">Careers</a>
            <a href="#">Contact</a>
          </div>
          <div className="foot-col">
            <h4>Legal</h4>
            <a href="#">Privacy</a>
            <a href="#">Terms</a>
            <a href="#">DPA</a>
            <a href="#">Subprocessors</a>
          </div>
        </div>
        <div className="foot-bottom">
          <span>&copy; 2026 TPRM Platform. — All rights reserved.</span>
          <span>v1.0 · status: <span style={{ color: 'var(--accent)' }}>● operational</span></span>
        </div>
      </div>
    </footer>
  );
}

/* ---------- Solution page primitives ---------- */
export function Crumb({ trail }: { trail: { label: string; href?: string }[] }) {
  return (
    <div className="crumb">
      {trail.map((t, i) => (
        <React.Fragment key={i}>
          {i > 0 && <span className="sep">/</span>}
          {t.href ? <Link to={t.href}>{t.label}</Link> : <span className="cur">{t.label}</span>}
        </React.Fragment>
      ))}
    </div>
  );
}

export function SolHero({ eyebrow, title, lead, meta, mock, crumb }: {
  eyebrow: string; title: React.ReactNode; lead: string;
  meta?: { v: string; l: string }[]; mock?: React.ReactNode;
  crumb?: { label: string; href?: string }[];
}) {
  return (
    <header className="sol-hero">
      <div className="container">
        <div className="sol-hero-grid">
          <div className="reveal">
            {crumb && <Crumb trail={crumb} />}
            <span className="eyebrow" style={{ marginTop: 14 }}>{eyebrow}</span>
            <h1>{title}</h1>
            <p className="lead">{lead}</p>
            <div className="hero-ctas">
              <Link to="/register" className="btn btn-primary">Book a demo</Link>
              <Link to="/#platform" className="btn btn-ghost">Back to platform</Link>
            </div>
            {meta && (
              <div className="hero-meta-grid">
                {meta.map((m, i) => <div key={i}><strong>{m.v}</strong><em>{m.l}</em></div>)}
              </div>
            )}
          </div>
          <div className="reveal" style={{ transitionDelay: '.08s' }}>{mock}</div>
        </div>
      </div>
    </header>
  );
}

export function Related({ items }: { items: { num: string; title: string; body: string; href: string }[] }) {
  return (
    <section style={{ paddingTop: 60 }}>
      <div className="container">
        <div className="section-head reveal" style={{ marginBottom: 28 }}>
          <span className="eyebrow">Related modules</span>
          <h2 style={{ fontSize: 28, marginTop: 12 }}>Pairs well with</h2>
        </div>
        <div className="related reveal">
          {items.map((it, i) => (
            <Link className="related-card" to={it.href} key={i}>
              <div className="num">{it.num}</div>
              <h3>{it.title}</h3>
              <p>{it.body}</p>
              <div className="arr">Open module →</div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FinalCTASol({ title, body }: { title: string; body: string }) {
  return (
    <section style={{ paddingTop: 60, paddingBottom: 60 }}>
      <div className="container">
        <div className="final-cta reveal">
          <span className="eyebrow">Ready when you are</span>
          <h2 style={{ marginTop: 14 }}>{title}</h2>
          <p>{body}</p>
          <div className="cta-row">
            <Link to="/register" className="btn btn-primary">Book a demo</Link>
            <Link to="/" className="btn btn-ghost">Back to overview</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
