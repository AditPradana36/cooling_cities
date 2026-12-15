import sys, time, subprocess, json, os
from playwright.sync_api import sync_playwright
# usage: shot.py out.png "query" [w h]
out, query = sys.argv[1], sys.argv[2]
w = int(sys.argv[3]) if len(sys.argv) > 3 else 1440; h = int(sys.argv[4]) if len(sys.argv) > 4 else 900
srv = subprocess.Popen(['npx','vite','--port','5199','--strictPort'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(3.5)
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-webgl'])
        pg = b.new_page(viewport={'width': w, 'height': h})
        logs = []
        pg.on('console', lambda m: logs.append(m.type + ': ' + m.text[:300]) if m.type in ('error','warning') else None)
        pg.on('pageerror', lambda e: logs.append('PAGEERROR: ' + str(e)[:400]))
        pg.goto('http://127.0.0.1:5199/?' + query)
        try: pg.wait_for_function("document.title==='ready'", timeout=120000)
        except Exception as e: print('timeout', pg.title())
        time.sleep(1)
        print('\n'.join(logs[:12]))
        t0=time.time(); pg.screenshot(path=out, timeout=200000); print('shot s', round(time.time()-t0,1))
        print('title', pg.title())
        try: print(json.dumps(pg.evaluate("window.__city && window.__city.stats()")))
        except Exception as e: print('stats err', e)
        print('\n'.join(logs[:12]))
        b.close()
finally:
    srv.terminate()
