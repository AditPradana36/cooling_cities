"""Capture the README screenshots from a production build (run `npm run build` first).
   python3 scripts/screenshots.py [name ...]    (no names = all)
Uses headless Chromium with software WebGL (SwiftShader); the page's ?still=N mode simulates N frames then freezes,
so captures are deterministic. Expect ~1-2 minutes per desktop frame without a GPU."""
import subprocess, sys, time, json
from playwright.sync_api import sync_playwright

D = (1280, 800); C = (1100, 690); M = (390, 844)
SHOTS = {
  '01-hero-day':        ('hour=15&still=3', '', D),
  '02-hero-night':      ('hour=21&still=3', '', D),
  '03-golden-hour':     ('hour=17.6&still=3', '#read/about', C),
  '04-rain':            ('hour=15&rain=1&still=4', '#read/about', C),
  '05-thermal':         ('hour=14&heat=1&still=3', '', D),
  '06-reading-house':   ('hour=15.3&still=3', '#read/outputs', C),
  '07-sensor-station':  ('hour=16&still=3', '#read/data', C),
  '08-glasshouse-team': ('hour=15&still=3', '#read/team', C),
  '09-joglo-night':     ('hour=20.5&still=3', '#read/related', C),
  '10-explore-park':    ('hour=15&still=3', '#city/news', C),
  '11-mobile-hero':     ('hour=15&still=3', '', M),
  '12-mobile-chapter':  ('hour=15.5&still=3', '#read/funding', M),
}
names = sys.argv[1:] or list(SHOTS)
srv = subprocess.Popen(['npx', 'vite', 'preview', '--host', '127.0.0.1', '--port', '4199', '--strictPort', '--bypass-lock'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(7)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        for n in names:
            q, h, (w, ht) = SHOTS[n]
            pg = b.new_page(viewport={'width': w, 'height': ht}, device_scale_factor=1)
            try:
                errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
                pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='html{scroll-behavior:auto!important}';document.head.appendChild(s)})")
                t0 = time.time(); pg.goto(f'http://127.0.0.1:4199/?debug=1&{q}{h}')
                pg.wait_for_function("document.documentElement.dataset.still==='1'", timeout=200000)
                time.sleep(1.5); pg.screenshot(path=f'screenshots/{n}.png', timeout=170000, animations='disabled')
                st = pg.evaluate("window.__cc && window.__cc.city.stats()")
                print(n, f'{time.time()-t0:.0f}s', json.dumps(st), errs or '', flush=True)
            except Exception as e:
                print(n, 'FAILED', str(e)[:120].replace(chr(10), ' '), flush=True)
            finally:
                pg.close()
        b.close()
finally:
    srv.terminate()
