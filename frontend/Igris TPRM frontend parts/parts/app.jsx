/* global React, useTweaks, TweaksPanel, TweakSection, TweakRadio, TweakToggle */

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "accent": "mint",
  "showGrid": true,
  "density": "comfortable"
}/*EDITMODE-END*/;

const ACCENTS = {
  mint:   { '--accent':'#5cf2c2', '--accent-2':'#7df0e8', '--accent-glow':'rgba(92,242,194,0.35)', '--accent-soft':'rgba(92,242,194,0.10)', '--accent-line':'rgba(92,242,194,0.22)' },
  cyan:   { '--accent':'#5ce1f2', '--accent-2':'#7defff', '--accent-glow':'rgba(92,225,242,0.35)', '--accent-soft':'rgba(92,225,242,0.10)', '--accent-line':'rgba(92,225,242,0.22)' },
  lime:   { '--accent':'#c4f25c', '--accent-2':'#dcf07d', '--accent-glow':'rgba(196,242,92,0.35)',  '--accent-soft':'rgba(196,242,92,0.10)',  '--accent-line':'rgba(196,242,92,0.22)' },
  amber:  { '--accent':'#ffb547', '--accent-2':'#ffcd6e', '--accent-glow':'rgba(255,181,71,0.35)',  '--accent-soft':'rgba(255,181,71,0.10)',  '--accent-line':'rgba(255,181,71,0.22)' },
};

function applyTweaks(t) {
  const root = document.documentElement;
  const palette = ACCENTS[t.accent] || ACCENTS.mint;
  Object.entries(palette).forEach(([k,v]) => root.style.setProperty(k, v));

  const grid = document.querySelector('.grid-bg');
  if (grid) grid.style.display = t.showGrid ? '' : 'none';

  if (t.density === 'compact') {
    root.style.setProperty('--container', '1180px');
  } else {
    root.style.setProperty('--container', '1240px');
  }
}

function App() {
  const [tweaks, setTweaks] = useTweaks(TWEAK_DEFAULTS);

  React.useEffect(() => { applyTweaks(tweaks); }, [tweaks]);
  useReveal();

  return (
    <>
      <div className="grid-bg" aria-hidden="true"></div>
      <Nav />
      <main>
        <Hero />
        <Stats />
        <IndustryInsight />
        <HowItWorks />
        <ProductPreview />
        <AISpotlight />
        <Modules />
        <Automation />
        <Compliance />
        <FAQ />
        <FinalCTA />
      </main>
      <Footer />

      <TweaksPanel title="Tweaks">
        <TweakSection title="Accent color">
          <TweakRadio
            value={tweaks.accent}
            onChange={(v)=>setTweaks({accent:v})}
            options={[
              { value:'mint',  label:'Mint' },
              { value:'cyan',  label:'Cyan' },
              { value:'lime',  label:'Lime' },
              { value:'amber', label:'Amber' },
            ]}
          />
        </TweakSection>
        <TweakSection title="Density">
          <TweakRadio
            value={tweaks.density}
            onChange={(v)=>setTweaks({density:v})}
            options={[
              { value:'comfortable', label:'Comfortable' },
              { value:'compact',     label:'Compact' },
            ]}
          />
        </TweakSection>
        <TweakSection title="Background">
          <TweakToggle
            value={tweaks.showGrid}
            onChange={(v)=>setTweaks({showGrid:v})}
            label="Grid texture"
          />
        </TweakSection>
      </TweaksPanel>
    </>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
