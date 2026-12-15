import { useCallback, useEffect, useRef, useState } from 'react';
import { CHAPTERS, NEWS, type BuildingId, type ChapterId } from './content';
import { chapterOf, chapterOfBuilding, hashFor, parseHash, type Route } from './route';
import { Story } from './Story';
import type { City, SkyMode } from './town/scene';

// Start downloading the 3D engine immediately; it stays out of the entry chunk (see scripts/check-pages.mjs).
const sceneModule = import('./town/scene');
const params = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wideNow = () => innerWidth >= 900;

export function App() {
  const [route, setRoute] = useState<Route>(parseHash());
  const [ready, setReady] = useState(false), [noGL, setNoGL] = useState(false), [prog, setProg] = useState({ p: 0, label: 'Starting' });
  const [active, setActive] = useState<ChapterId | null>(route.id);
  const [sky, setSky] = useState<{ mode: SkyMode; caption: string }>({ mode: 'auto', caption: '' });
  const [rain, setRain] = useState(params.get('rain') === '1'), [heat, setHeat] = useState(params.get('heat') === '1');
  const [selected, setSelected] = useState<BuildingId | null>(null);
  const [hover, setHover] = useState<{ id: BuildingId; x: number; y: number } | null>(null);
  const [, bump] = useState(0);
  const city = useRef<City | null>(null), stage = useRef<HTMLDivElement>(null);
  const sections = useRef(new Map<string, HTMLElement>()), lock = useRef({ id: '' as string, until: 0 });
  const refs = useCallback((id: string) => (el: HTMLElement | null) => { if (el) sections.current.set(id, el); else sections.current.delete(id); }, []);
  const mode = route.mode;

  // ── create the city once ──
  useEffect(() => {
    let dead = false, c: City | null = null;
    (async () => {
      try {
        const m = await sceneModule;
        c = await m.createCity({
          parent: stage.current!, still: params.has('still'), hour: params.get('hour') ? Number(params.get('hour')) : null,
          onProgress: (p, label) => setProg({ p, label }),
          onHover: (id, x, y) => setHover(id ? { id, x, y } : null),
          onSelect: (id) => setSelected(id),
          onSky: (_s, caption) => setSky((o) => ({ ...o, caption })),
        });
        if (dead) { c.dispose(); return; }
        city.current = c; setReady(true); bump((n) => n + 1);
        if (params.get('debug')) (window as unknown as { __cc: unknown }).__cc = { city: c };
      } catch (e) { console.warn('3D view unavailable:', e); setNoGL(true); }
    })();
    return () => { dead = true; c?.dispose(); city.current = null; };
  }, []);

  // ── navigation ──
  const go = useCallback((r: Route, opts: { push?: boolean } = {}) => {
    const next = hashFor(r);
    if (opts.push !== false && location.hash !== next) history.pushState(null, '', next);
    setRoute(r); if (r.mode === 'read') setActive(r.id);
  }, []);
  useEffect(() => { const on = () => setRoute(parseHash()); addEventListener('hashchange', on); addEventListener('popstate', on); return () => { removeEventListener('hashchange', on); removeEventListener('popstate', on); }; }, []);

  const scrollToChapter = useCallback((id: ChapterId | null, instant = false) => {
    if (!id) { const r = document.documentElement; if (instant || reduced) { r.style.scrollBehavior = 'auto'; scrollTo(0, 0); requestAnimationFrame(() => { r.style.scrollBehavior = ''; }); } else scrollTo({ top: 0, behavior: 'smooth' }); return; }
    lock.current = { id, until: performance.now() + 1400 };
    const el = sections.current.get(id), root = document.documentElement;
    if (instant || reduced) { root.style.scrollBehavior = 'auto'; el?.scrollIntoView({ block: 'start' }); requestAnimationFrame(() => { root.style.scrollBehavior = ''; }); }
    else el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const c = chapterOf(id); if (c) city.current?.focus(c.building);
  }, []);
  const openChapter = (id: ChapterId | null) => { go({ mode: 'read', id }); requestAnimationFrame(() => scrollToChapter(id)); };
  const openCity = (building: string | null) => { const c = chapterOfBuilding(building); go({ mode: 'city', id: c?.id ?? null }); };

  // ── apply the route to the 3D view ──
  useEffect(() => {
    document.body.classList.toggle('city', mode === 'city');
    const c = city.current; if (!c) return;
    c.setMode(mode === 'city' ? 'city' : 'reading');
    if (mode === 'city') { const b = chapterOf(route.id)?.building ?? null; c.select(b); if (!b) c.focus('overview'); }
    else if (route.id) requestAnimationFrame(() => scrollToChapter(route.id, true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, route.id, ready]);

  // ── reading mode: a reading line picks the chapter; the camera follows after a short settle ──
  useEffect(() => {
    if (mode !== 'read') return;
    let raf = 0;
    const compute = () => {
      raf = 0; const line = innerHeight * (wideNow() ? 0.42 : 0.52); let cur: ChapterId | null = null;
      for (const c of CHAPTERS) { const el = sections.current.get(c.id); if (el && el.getBoundingClientRect().top <= line) cur = c.id; }
      setActive((p) => (p === cur ? p : cur));
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(compute); };
    addEventListener('scroll', on, { passive: true }); addEventListener('resize', on); compute();
    return () => { removeEventListener('scroll', on); removeEventListener('resize', on); cancelAnimationFrame(raf); };
  }, [mode, ready]);
  useEffect(() => {
    if (mode !== 'read' || !ready) return;
    const t = setTimeout(() => {
      if (performance.now() < lock.current.until && active !== lock.current.id) return;
      city.current?.focus(active ? chapterOf(active)!.building : 'overview', { instant: params.has('still') });
    }, params.has('still') ? 0 : 200);
    const next = hashFor({ mode: 'read', id: active }); if (location.hash !== next && (active || location.hash)) history.replaceState(null, '', next);
    return () => clearTimeout(t);
  }, [active, mode, ready]);
  useEffect(() => {
    const c = city.current; if (!c) return;
    const wide = wideNow();
    if (mode === 'city') c.setShift(0, wide ? 0 : -0.04);
    else if (!active) c.setShift(wide ? -0.17 : 0, wide ? 0 : 0.1);
    else c.setShift(wide ? 0.2 : 0, wide ? 0 : 0.19);
  }, [active, mode, ready, bumpKey()]);

  // ── HUD state → scene ──
  useEffect(() => { city.current?.setRain(rain); }, [rain, ready]);
  useEffect(() => { city.current?.setHeat(heat); }, [heat, ready]);
  useEffect(() => { city.current?.setSky(sky.mode); }, [sky.mode, ready]);
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.key === 'Escape' && mode === 'city') { if (selected) { city.current?.select(null); go({ mode: 'city', id: null }); } } }; addEventListener('keydown', on); return () => removeEventListener('keydown', on); }, [mode, selected, go]);
  useEffect(() => { if (params.has('still') && ready) { const t = setTimeout(() => { city.current?.still(Number(params.get('still')) || 3, 0.4); document.documentElement.dataset.still = '1'; }, 400); return () => clearTimeout(t); } }, [ready]);

  const sel = chapterOfBuilding(selected);
  const latest = NEWS[0];
  return (
    <>
      <a className="skip" href="#about" onClick={(e) => { e.preventDefault(); openChapter('about'); }}>Skip to the content</a>
      <header className="mast">
        <a className="brand" href="#read" onClick={(e) => { e.preventDefault(); openChapter(null); }} aria-label="Cooling Cities, Warming Communities: home">
          <svg viewBox="0 0 32 32" aria-hidden><circle cx="16" cy="13" r="8" className="c" /><path d="M13.6 27h4.8l-.7-9.6h-3.4z" className="t" /></svg>
          <span>Cooling Cities<em>, Warming Communities</em></span>
        </a>
        <nav aria-label="Sections">
          {CHAPTERS.map((c) => <a key={c.id} href={`#read/${c.id}`} aria-current={mode === 'read' && active === c.id ? 'true' : undefined} onClick={(e) => { e.preventDefault(); openChapter(c.id); }}>{c.label}</a>)}
        </nav>
        <button type="button" className="mode tabbtn" onClick={() => (mode === 'read' ? openCity(null) : openChapter(sel?.id ?? active))} disabled={!ready}>{mode === 'read' ? 'Explore the park' : 'Back to reading'}</button>
      </header>

      <div className="stage-dock" aria-hidden={noGL}>
        <div className="stage" ref={stage} />
        {!ready && !noGL && <div className="loader" role="status"><div className="bar"><i style={{ transform: `scaleX(${prog.p})` }} /></div><p>Sketching the park: {prog.label.toLowerCase()}…</p></div>}
        {noGL && <p className="nogl">The 3D park needs WebGL, which isn't available here. All of the content is below.</p>}
        {ready && (
          <div className="hud" role="group" aria-label="Park controls">
            <div className="seg" role="group" aria-label="Time of day">
              {(['auto', 'day', 'night'] as SkyMode[]).map((m) => <button key={m} type="button" aria-pressed={sky.mode === m} onClick={() => setSky((o) => ({ ...o, mode: m }))}>{m[0].toUpperCase() + m.slice(1)}</button>)}
            </div>
            <button type="button" className="tog" aria-pressed={rain} onClick={() => setRain((v) => !v)}>Rain</button>
            <button type="button" className="tog" aria-pressed={heat} onClick={() => setHeat((v) => !v)}>Thermal</button>
            <span className="clock" aria-live="off">{sky.caption}</span>
          </div>
        )}
        {ready && heat && (
          <div className="legend" role="note"><span>Cooler</span><i aria-hidden /><span>Hotter</span><small>Illustrative colours to show the idea of a cool island; not measured temperatures.</small></div>
        )}
        {mode === 'city' && ready && (
          <>
            <div className="dock" role="group" aria-label="Buildings">
              {CHAPTERS.map((c) => <button key={c.id} type="button" aria-pressed={selected === c.building} onClick={() => go({ mode: 'city', id: c.id })}>{c.place}</button>)}
              <span className="sep" aria-hidden />
              <button type="button" aria-label="Rotate view left" onClick={() => city.current?.rotate(-1)}>⟲</button>
              <button type="button" aria-label="Rotate view right" onClick={() => city.current?.rotate(1)}>⟳</button>
            </div>
            {sel && (
              <aside className="file">
                <p className="eyebrow"><span>{sel.label}</span></p>
                <h2>{sel.place}</h2><p>{sel.blurb}</p>
                <div className="btns"><button type="button" className="btn" onClick={() => openChapter(sel.id)}>Read this section</button><button type="button" className="btn ghost" onClick={() => go({ mode: 'city', id: null })}>Close</button></div>
              </aside>
            )}
            {hover && !selected && <div className="tip" style={{ left: hover.x + 14, top: hover.y + 14 }}>{chapterOfBuilding(hover.id)?.place}</div>}
            {!sel && <p className="hint">Drag to pan, scroll or pinch to zoom, tap a building.</p>}
          </>
        )}
      </div>

      <main className="story" id="story">
        <section id="home" className="hero" ref={refs('home')}>
          <div className="hero-copy"><span className="tape" aria-hidden />
            <p className="kicker">Universitas Indonesia · Research project</p>
            <h1>Cooling Cities, <span>Warming Communities</span></h1>
            <p className="tagline">Quantifying climate resilience in urban parks through anthropomorphic mapping and place attachment — a multi-dimensional study of Jakarta's green open spaces.</p>
            <div className="btns">
              <button type="button" className="btn solid" onClick={() => openChapter('about')}>Start reading</button>
              <button type="button" className="btn" onClick={() => openCity(null)} disabled={!ready}>Explore the park</button>
            </div>
          </div>
          {latest && (
            <aside className="latest" aria-label="Latest news"><span className="pin" aria-hidden />
              <p className="kicker">Notice Board · {latest.date}</p>
              <p dangerouslySetInnerHTML={{ __html: latest.text.replace(/<br\s*\/?>.*$/is, '').replace(/<\/br>/g, '') }} />
              <button type="button" className="link" onClick={() => openChapter('news')}>All news →</button>
            </aside>
          )}
        </section>
        <Story onCity={openCity} refs={refs} />
        <footer className="footer">
          <p>Cooling Cities, Warming Communities — a research project at Universitas Indonesia.</p>
          <p>Hosted on GitHub Pages. Last updated {__BUILD_DATE__}. Site design after the 3D town technique of Liu's Gate; all code and artwork here are original.</p>
        </footer>
      </main>
    </>
  );
}
function bumpKey() { return `${innerWidth >= 900}`; }
