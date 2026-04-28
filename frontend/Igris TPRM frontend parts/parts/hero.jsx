/* global React */
const { useEffect, useRef, useState } = React;

/* ============== Reveal-on-scroll hook ============== */
function useReveal() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.querySelectorAll('.reveal').forEach(el => el.classList.add('in'));
      return;
    }
    const els = document.querySelectorAll('.reveal');
    const io = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    els.forEach(el => io.observe(el));
    return () => io.disconnect();
  }, []);
}

/* ============== Animated counter ============== */
function Counter({ to, prefix = '', suffix = '', decimals = 0, duration = 1400 }) {
  const ref = useRef(null);
  const [val, setVal] = useState(0);
  const started = useRef(false);

  useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (e.isIntersecting && !started.current) {
          started.current = true;
          const start = performance.now();
          const tick = (now) => {
            const t = Math.min(1, (now - start) / duration);
            const eased = 1 - Math.pow(1 - t, 3);
            setVal(to * eased);
            if (t < 1) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }
      });
    }, { threshold: 0.4 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [to, duration]);

  const display = decimals > 0
    ? val.toFixed(decimals)
    : Math.round(val).toLocaleString();

  return <span ref={ref}>{prefix}{display}{suffix}</span>;
}

/* ============== Nav (uses shared SiteHeader from shell.jsx) ============== */
function Nav() {
  return <SiteHeader current="platform" />;
}

/* ============== Hero ============== */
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
            <strong>Third-party risk,</strong>
            <br />
            <em>continuously</em> under control.
          </h1>
          <p className="hero-sub">
            Igris TPRM unifies vendor onboarding, assessments, AI-validated evidence,
            continuous monitoring, and remediation — in one tenant-isolated platform built for GRC teams who don't have time for spreadsheets.
          </p>
          <div className="hero-ctas">
            <a href="#demo" className="btn btn-primary">Book a demo</a>
            <a href="#platform" className="btn btn-ghost">Explore the platform</a>
          </div>
          <div className="hero-meta">
            <span>Tenant-isolated</span>
            <span>RBAC + audit logs</span>
            <span>Deploy in hours, not quarters</span>
          </div>
        </div>

        <div className="reveal" style={{transitionDelay:'.08s'}}>
          <HeroMock />
        </div>
      </div>
    </header>
  );
}

function HeroMock() {
  // Static SVG sparkline for risk-score history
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
        <div className="path">igris.app / dashboard</div>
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
          <div className="delta" style={{color:'var(--warn)'}}>3 SLA at risk</div>
        </div>

        <div className="mock-card full">
          <div className="lbl" style={{display:'flex', justifyContent:'space-between'}}>
            <span>Portfolio risk score</span>
            <span style={{color:'var(--accent)'}}>72.4 / 100</span>
          </div>
          <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{marginTop:8, display:'block'}}>
            <defs>
              <linearGradient id="sparkfill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.4"/>
                <stop offset="100%" stopColor="var(--accent)" stopOpacity="0"/>
              </linearGradient>
            </defs>
            <path d={`${path} L${w-pad},${h-pad} L${pad},${h-pad} Z`} fill="url(#sparkfill)" />
            <path d={path} fill="none" stroke="var(--accent)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>

        <div className="mock-card full">
          <div className="lbl">Live findings</div>
          <div className="feed">
            <div className="feed-row">
              <span className="sev crit"></span>
              <span className="lbl" style={{color:'var(--ink)'}}>SSL cert expiring · stripe.com</span>
              <span className="ts">2m</span>
            </div>
            <div className="feed-row">
              <span className="sev high"></span>
              <span className="lbl" style={{color:'var(--ink)'}}>SOC 2 finding · conflict on §CC6.1</span>
              <span className="ts">14m</span>
            </div>
            <div className="feed-row">
              <span className="sev med"></span>
              <span className="lbl" style={{color:'var(--ink)'}}>Reassessment due · Acme Cloud</span>
              <span className="ts">1h</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============== Industry Stats Bar (researched, sourced) ============== */
function Stats() {
  return (
    <section className="stats" style={{padding:0}}>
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
          <div className="stat reveal" style={{transitionDelay:'.05s'}}>
            <div className="num"><em>$</em><Counter to={4.91} decimals={2} suffix="M" /></div>
            <div className="lbl">avg cost of supply-chain breach</div>
            <div className="src">IBM Cost of a Breach 2025</div>
          </div>
          <div className="stat reveal" style={{transitionDelay:'.10s'}}>
            <div className="num"><Counter to={97} suffix="%" /></div>
            <div className="lbl">of orgs hit by ≥1 supply-chain breach</div>
            <div className="src">Atlas Systems, 2025</div>
          </div>
          <div className="stat reveal" style={{transitionDelay:'.15s'}}>
            <div className="num"><Counter to={241} /><em> days</em></div>
            <div className="lbl">avg time to identify & contain a breach</div>
            <div className="src">IBM, 2025</div>
          </div>
        </div>
      </div>
    </section>
  );
}

Object.assign(window, { useReveal, Counter, Nav, Hero, Stats });
