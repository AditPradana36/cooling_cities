import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { CHAPTERS, type BuildingId } from '../content';
import { buildTown, type Town } from './build';
import { createMaterials, makeUniforms } from './materials';
import { OVERVIEW, PITCH, PLOT, SITES } from './plan';
import { jakartaSky, skyCaption, type SkyState } from './sun';

export type Focus = BuildingId | 'overview';
export type SkyMode = 'auto' | 'day' | 'night';
export type CityOptions = {
  parent: HTMLElement;
  onProgress: (p: number, label: string) => void;
  onHover: (id: BuildingId | null, x: number, y: number) => void;
  onSelect: (id: BuildingId | null) => void;
  onSky: (s: SkyState, caption: string) => void;
  hour?: number | null;
  /** Capture mode: never start the live loop (frames come only from still()). */
  still?: boolean;
};
export type City = {
  setMode(m: 'reading' | 'city'): void; focus(id: Focus, o?: { instant?: boolean }): void; select(id: BuildingId | null): void;
  setShift(x: number, y: number): void; setSky(m: SkyMode): void; setRain(b: boolean): void; setHeat(b: boolean): void; rotate(dir: 1 | -1): void;
  stats(): { tris: number; meshes: number; calls: number; fps: number; quality: number; ratio: number }; dispose(): void;
  /** Deterministic capture: stop the loop, then simulate `frames` frames of `dt` seconds and draw the last one. */
  still(frames?: number, dt?: number): void;
  /** Debug: camera rig state. */
  inspect(): { screenOfOrigin: number[]; target: number[]; goal: number[]; ppu: number; goalPpu: number; yaw: number; shift: number[]; shiftNow: number[]; W: number; H: number };
};

const TAU = Math.PI * 2, clamp = T.MathUtils.clamp, smooth = T.MathUtils.smoothstep;
const angDiff = (a: number, b: number) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const COL = {
  bgDay: new T.Color('#e7dcc2'), bgGold: new T.Color('#efcf9d'), bgNight: new T.Color('#2c271e'),
  sunDay: new T.Color('#fff3da'), sunGold: new T.Color('#ffb06a'), moon: new T.Color('#9fb8ff'),
  skyDay: new T.Color('#c4dcec'), gndDay: new T.Color('#9d8f6c'), skyNight: new T.Color('#233a57'), gndNight: new T.Color('#161d1c'),
  lamp: new T.Color('#ffc983'),
};
const LADDER = [1, 0.875, 0.75, 0.625, 0.5];

export async function createCity(o: CityOptions): Promise<City> {
  const { parent } = o;
  const coarse = matchMedia('(pointer: coarse)').matches, lowTier = coarse || (navigator.hardwareConcurrency ?? 8) <= 4 || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = T.NeutralToneMapping;
  const canvas = renderer.domElement; canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'An interactive 3D model of a Jakarta park surrounded by city blocks. Each building stands for a section of this page.');
  parent.appendChild(canvas);

  const scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, -500, 800);
  const uniforms = makeUniforms(), mats = createMaterials(uniforms);

  // ── build (phased; yields to the browser between phases) ──
  const gen = buildTown(mats);
  let bstep = gen.next();
  const tick = () => new Promise<void>((r) => (typeof requestAnimationFrame === 'function' ? setTimeout(r, 0) : r()));
  while (!bstep.done) { o.onProgress(bstep.value.p, bstep.value.label); await tick(); bstep = gen.next(); }
  const town: Town = bstep.value;
  scene.add(town.root, town.pond.mesh, town.movers);

  // ── light ──
  const hemi = new T.HemisphereLight(COL.skyDay, COL.gndDay, 0.6);
  const sun = new T.DirectionalLight('#ffffff', 3), fill = new T.DirectionalLight('#bcd4ff', 0.35);
  sun.castShadow = true; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; sun.shadow.radius = 2.4;
  const shadowSize = lowTier ? 1024 : 2048; sun.shadow.mapSize.set(shadowSize, shadowSize);
  scene.add(hemi, sun, sun.target, fill);
  const pmrem = new T.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; pmrem.dispose();
  const lampLights: T.PointLight[] = Array.from({ length: 6 }, () => { const l = new T.PointLight(COL.lamp, 0, 11, 1.6); scene.add(l); return l; });

  // soft ground shadow under the diorama, so it sits on the stage
  const sh = new T.Mesh(new T.PlaneGeometry(260, 260), new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uA: { value: 0.3 } },
    vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vP; uniform float uA; void main(){ vec2 q=abs(vP)-vec2(${PLOT.hx - 4}.,${PLOT.hz - 4}.); float d=length(max(q,0.))+min(max(q.x,q.y),0.); gl_FragColor=vec4(.05,.08,.07,uA*(1.-smoothstep(-2.,22.,d))); }`,
  }));
  sh.rotation.x = -Math.PI / 2; sh.position.y = -6.6; sh.renderOrder = -1; scene.add(sh);

  // rain: streaks falling in a box that follows the view; positions are computed in the vertex shader
  const RN = 2600, rp = new Float32Array(RN * 2 * 3), rr = new Float32Array(RN * 2);
  for (let i = 0; i < RN; i++) { const x = (Math.random() - 0.5) * 80, y = Math.random() * 34, z = (Math.random() - 0.5) * 80; for (let k = 0; k < 2; k++) { rp.set([x, y, z], (i * 2 + k) * 3); rr[i * 2 + k] = k; } }
  const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.BufferAttribute(rp, 3)); rg.setAttribute('aEnd', new T.BufferAttribute(rr, 1));
  const rainMat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uA: { value: 0 }, uC: { value: new T.Vector3() }, uN: { value: 0 } },
    vertexShader: `attribute float aEnd; uniform float uT; uniform vec3 uC; varying float vE;
      void main(){ vec3 p=position; p.y=mod(p.y-uT*(24.+fract(p.x*7.3)*8.),34.); p.x+=p.y*.12; p.xz=mod(p.xz-uC.xz+40.,80.)-40.+uC.xz; p.y+=aEnd*-1.1; p.x+=aEnd*-.14; vE=1.-aEnd*.7;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform float uA,uN; varying float vE; void main(){ gl_FragColor=vec4(mix(vec3(.82,.9,.96),vec3(.55,.68,.85),uN),.5*uA*vE); }`,
  });
  const rainLines = new T.LineSegments(rg, rainMat); rainLines.frustumCulled = false; rainLines.visible = false; rainLines.renderOrder = 8; scene.add(rainLines);

  // selection ring + invisible hit boxes
  const ring = new T.Mesh(new T.RingGeometry(0.93, 1, 64), new T.MeshBasicMaterial({ color: '#f2c14e', transparent: true, opacity: 0.9, depthTest: false, side: T.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.2; ring.visible = false; ring.renderOrder = 10; scene.add(ring);
  const hitMat = new T.MeshBasicMaterial({ visible: false });
  const hitGroup = new T.Group(); scene.add(hitGroup);
  for (const [id, b] of town.hit) { const sz = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3()); const m = new T.Mesh(new T.BoxGeometry(sz.x, sz.y, sz.z), hitMat); m.position.copy(c); m.userData.id = id; hitGroup.add(m); }

  // ── composite target (MSAA, half-float) ──
  const target = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: lowTier ? 2 : 4 });
  const comp = new T.ShaderMaterial({
    uniforms: { tDiffuse: { value: target.texture }, uSat: { value: 0.86 }, uVig: { value: 0.2 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uSat,uVig;
      void main(){ vec3 c=texture2D(tDiffuse,vUv).rgb; float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,uSat);
        float v=length(vUv-.5)*1.25; c*=1.-uVig*v*v; gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthTest: false, depthWrite: false,
  });
  const quad = new FullScreenQuad(comp);

  // ── camera rig ──
  const view = { t: new T.Vector3(), ppu: 10, yaw: OVERVIEW.yaw }, goal = { t: new T.Vector3(), ppu: 10, yaw: OVERVIEW.yaw };
  const shift = { x: 0, y: 0 }, shiftNow = { x: 0, y: 0 };
  let W = 1, H = 1, ratio = 1, baseRatio = 1, quality = 0, mode: 'reading' | 'city' = 'reading', focusId: Focus = 'overview', selected: BuildingId | null = null;
  const dirv = new T.Vector3(), right = new T.Vector3(), up = new T.Vector3(), fwd = new T.Vector3();
  const basis = (yaw: number) => {
    dirv.set(Math.sin(yaw) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(yaw) * Math.cos(PITCH));
    fwd.copy(dirv).negate(); right.crossVectors(fwd, T.Object3D.DEFAULT_UP).normalize(); up.crossVectors(right, fwd).normalize();
  };
  const fitPpu = (yaw: number, t: T.Vector3) => {
    basis(yaw); let ex = 1, ey = 1;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [-6.2, 12]) { const p = new T.Vector3(sx * PLOT.hx, y, sz * PLOT.hz).sub(t); ex = Math.max(ex, Math.abs(p.dot(right))); ey = Math.max(ey, Math.abs(p.dot(up))); }
    return Math.min((W * 0.5 * 0.95) / ex, (H * 0.5 * 0.92) / ey);
  };
  const goalFor = (id: Focus) => {
    if (id === 'overview') { const t = new T.Vector3(OVERVIEW.x, OVERVIEW.lift, OVERVIEW.z); return { t, yaw: OVERVIEW.yaw, ppu: fitPpu(OVERVIEW.yaw, t) * (mode === 'reading' && W >= 900 ? 0.82 : 1) }; }
    const s = SITES[id], t = new T.Vector3(s.x, s.lift, s.z), base = fitPpu(OVERVIEW.yaw, new T.Vector3(0, 0, 0));
    return { t, yaw: s.yaw, ppu: base * s.zoom * (H < 700 ? 1 : 1.1) };
  };
  const snap = () => { const g = goalFor(focusId); goal.t.copy(g.t); goal.yaw = g.yaw; goal.ppu = g.ppu; };
  const applyCam = () => {
    basis(view.yaw);
    cam.position.copy(view.t).addScaledVector(dirv, 250);
    cam.position.addScaledVector(right, (shiftNow.x * W) / view.ppu).addScaledVector(up, (-shiftNow.y * H) / view.ppu);
    cam.quaternion.setFromRotationMatrix(new T.Matrix4().lookAt(new T.Vector3(), fwd, up));
    cam.left = -W / 2 / view.ppu; cam.right = W / 2 / view.ppu; cam.top = H / 2 / view.ppu; cam.bottom = -H / 2 / view.ppu; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  };
  const resize = () => {
    W = Math.max(1, parent.clientWidth); H = Math.max(1, parent.clientHeight);
    baseRatio = Math.min(window.devicePixelRatio || 1, lowTier ? 1.5 : 2); applyQuality();
    if (mode === 'reading') snap();
  };
  function applyQuality() {
    ratio = Math.max(0.6, baseRatio * LADDER[quality]); renderer.setPixelRatio(ratio); renderer.setSize(W, H, false);
    canvas.style.width = '100%'; canvas.style.height = '100%';
    target.setSize(Math.round(W * ratio), Math.round(H * ratio));
    const ms = quality >= 3 ? shadowSize / 2 : shadowSize; if (sun.shadow.mapSize.x !== ms) { sun.shadow.mapSize.set(ms, ms); sun.shadow.map?.dispose(); sun.shadow.map = null; }
    shadowDirty = true;
  }
  let shadowDirty = true;
  new ResizeObserver(resize).observe(parent);
  resize(); { const g = goalFor('overview'); view.t.copy(g.t); view.yaw = g.yaw; view.ppu = g.ppu; goal.t.copy(g.t); goal.yaw = g.yaw; goal.ppu = g.ppu; }

  // ── sky, theme, lights ──
  let skyMode: SkyMode = 'auto', hourOverride = o.hour ?? null, sky = jakartaSky(new Date(), hourOverride ?? undefined), skyClock = 0, rain = 0, rainGoal = 0, heatGoal = 0;
  const bg = new T.Color(), tmp = new T.Color(), sunDir = new T.Vector3(), moonDir = new T.Vector3(-0.45, 0.75, 0.35).normalize();
  const readSky = () => {
    const h = skyMode === 'day' ? 12.8 : skyMode === 'night' ? 22.4 : hourOverride ?? undefined;
    sky = jakartaSky(new Date(), h);
    if (skyMode === 'day') sky = { ...sky, night: 0, golden: 0 }; if (skyMode === 'night') sky = { ...sky, night: 1, golden: 0 };
    o.onSky(sky, skyCaption(sky, skyMode));
  };
  const lightSky = (dt: number) => {
    const el = Math.max(sky.elevation, 0.12), az = sky.azimuth;
    sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
    if (skyMode === 'day') sunDir.set(0.55, 0.78, 0.45).normalize();
    const n = sky.night, lightDir = sunDir.clone().lerp(moonDir, n).normalize();
    sun.position.copy(view.t).addScaledVector(lightDir, 140); sun.target.position.copy(view.t);
    tmp.copy(COL.sunDay).lerp(COL.sunGold, sky.golden); sun.color.copy(tmp).lerp(COL.moon, n);
    sun.intensity = T.MathUtils.lerp(3.1 * (0.55 + 0.45 * smooth(el, 0.12, 0.7)), 0.62, n);
    hemi.color.copy(COL.skyDay).lerp(COL.skyNight, n); hemi.groundColor.copy(COL.gndDay).lerp(COL.gndNight, n); hemi.intensity = T.MathUtils.lerp(0.62, 0.52, n);
    fill.position.set(-lightDir.x, 0.4, -lightDir.z).multiplyScalar(60); fill.intensity = T.MathUtils.lerp(0.35, 0.12, n);
    (scene as T.Scene & { environmentIntensity: number }).environmentIntensity = T.MathUtils.lerp(0.5, 0.1, n);
    bg.copy(COL.bgDay).lerp(COL.bgGold, sky.golden * 0.7).lerp(COL.bgNight, n); scene.background = bg;
    (sh.material as T.ShaderMaterial).uniforms.uA.value = T.MathUtils.lerp(0.28, 0.5, n);
    renderer.toneMappingExposure = T.MathUtils.lerp(1, 0.92, n);
    uniforms.uNight.value = n; uniforms.uClock.value = clamp((n - 0.5) * 2, 0, 1) * 0 + (skyMode === 'night' ? 0.2 : clamp((sky.hour >= 12 ? sky.hour - 18.5 : sky.hour + 5.5) / 12, 0, 1));
    const wu = town.pond.uniforms; wu.uSun.value.copy(lightDir); wu.uNight.value = n; (wu.uSunCol.value as T.Color).copy(sun.color); (wu.uSky.value as T.Color).copy(hemi.color).lerp(new T.Color('#ffffff'), 0.25);
    for (const l of lampLights) l.intensity = T.MathUtils.lerp(l.intensity, n * 9, 1 - Math.exp(-dt * 3));
    const hv = view.t; lampLights.forEach((l, i) => { const lamps = town.ctx.lamps; if (!lamps.length) return; const best = nearest(hv.x, hv.z, i); l.position.set(best.x, best.y, best.z); });
    document.documentElement.dataset.theme = n > 0.5 ? 'night' : 'day';
  };
  const nearestCache: { key: string; list: { x: number; y: number; z: number }[] } = { key: '', list: [] };
  const nearest = (x: number, z: number, i: number) => {
    const key = `${Math.round(x / 3)}:${Math.round(z / 3)}`;
    if (nearestCache.key !== key) { nearestCache.key = key; nearestCache.list = [...town.ctx.lamps].sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).slice(0, lampLights.length); }
    return nearestCache.list[Math.min(i, nearestCache.list.length - 1)];
  };
  readSky();

  // ── interaction: hover, select, pan, zoom (city mode) ──
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  const pick = (cx: number, cy: number): BuildingId | null => {
    const r = canvas.getBoundingClientRect(); ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam); const hit = ray.intersectObjects(hitGroup.children, false)[0]; return hit ? (hit.object.userData.id as BuildingId) : null;
  };
  const ptrs = new Map<number, { x: number; y: number }>(); let moved = 0, downAt = { x: 0, y: 0 }, pinch = 0;
  const clampT = () => { goal.t.x = clamp(goal.t.x, -PLOT.hx + 6, PLOT.hx - 6); goal.t.z = clamp(goal.t.z, -PLOT.hz + 6, PLOT.hz - 6); view.t.x = clamp(view.t.x, -PLOT.hx + 6, PLOT.hx - 6); view.t.z = clamp(view.t.z, -PLOT.hz + 6, PLOT.hz - 6); };
  const zoomBy = (f: number) => { const lo = fitPpu(OVERVIEW.yaw, new T.Vector3()) * 0.9, hi = lo * 6.5; goal.ppu = clamp(goal.ppu * f, lo, hi); view.ppu = goal.ppu; };
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', (e) => { if (mode !== 'city') return; canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; downAt = { x: e.clientX, y: e.clientY }; pinch = 0; });
  canvas.addEventListener('pointermove', (e) => {
    if (mode !== 'city') return;
    const p = ptrs.get(e.pointerId);
    if (!p) { const id = pick(e.clientX, e.clientY); canvas.style.cursor = id ? 'pointer' : 'grab'; o.onHover(id, e.clientX, e.clientY); return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) zoomBy(d / pinch); pinch = d; return; }
    basis(view.yaw); const gf = new T.Vector3(-dirv.x, 0, -dirv.z).normalize(), gr = new T.Vector3(right.x, 0, right.z).normalize();
    goal.t.addScaledVector(gr, -dx / view.ppu).addScaledVector(gf, dy / view.ppu / Math.sin(PITCH)); view.t.copy(goal.t); clampT(); canvas.style.cursor = 'grabbing';
  });
  const up_ = (e: PointerEvent) => { if (!ptrs.delete(e.pointerId)) return; if (moved < 6 && mode === 'city') { const id = pick(e.clientX, e.clientY); api.select(id); } canvas.style.cursor = 'grab'; };
  canvas.addEventListener('pointerup', up_); canvas.addEventListener('pointercancel', up_);
  canvas.addEventListener('pointerleave', () => o.onHover(null, 0, 0));
  canvas.addEventListener('wheel', (e) => { if (mode !== 'city') return; e.preventDefault(); zoomBy(Math.exp(-e.deltaY * 0.0012)); }, { passive: false });
  void downAt;

  // ── loop ──
  let visible = true, running = true, last = performance.now(), frame = 0, simT = 0;
  const times: number[] = []; let costEma = 16, govAt = performance.now(), calmSince = performance.now();
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; }, { rootMargin: '100px' }).observe(parent);
  document.addEventListener('visibilitychange', () => { running = !document.hidden; last = performance.now(); });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); running = false; });
  canvas.addEventListener('webglcontextrestored', () => { running = true; shadowDirty = true; });
  let skyTimer = 0;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    if (!running || !visible) { last = now; return; }
    const raw = now - last; last = now; step(Math.min(0.05, raw / 1000), raw);
  };
  const step = (dt: number, raw: number) => {
    const now = performance.now(); frame++; simT += dt;
    // ease the camera: exponential in dt; yaw is rate-limited and slower than the glide
    const k = reduced ? 1 : 1 - Math.exp(-dt * 5.5);
    view.t.lerp(goal.t, k); view.ppu *= Math.pow(goal.ppu / view.ppu, k);
    const dy = angDiff(view.yaw, goal.yaw); view.yaw += clamp(dy * (reduced ? 1 : 1 - Math.exp(-dt * 3.6)), -1.4 * dt - (reduced ? 9 : 0), 1.4 * dt + (reduced ? 9 : 0));
    shiftNow.x += (shift.x - shiftNow.x) * k; shiftNow.y += (shift.y - shiftNow.y) * k;
    const moving = view.t.distanceTo(goal.t) > 0.02 || Math.abs(dy) > 0.002 || Math.abs(view.ppu / goal.ppu - 1) > 0.002;
    applyCam();
    uniforms.uDetail.value = 1;
    skyTimer += dt; if (skyTimer > 30 && skyMode === 'auto' && hourOverride === null) { skyTimer = 0; readSky(); }
    lightSky(dt);
    rain += (rainGoal - rain) * (1 - Math.exp(-dt * 2)); town.pond.uniforms.uRain.value = rain;
    rainLines.visible = rain > 0.02; rainMat.uniforms.uT.value = simT; rainMat.uniforms.uA.value = rain; rainMat.uniforms.uN.value = sky.night; rainMat.uniforms.uC.value.copy(view.t);
    if (rain > 0.02) { hemi.intensity *= 1 - 0.28 * rain; sun.intensity *= 1 - 0.45 * rain; }
    uniforms.uHeat.value += (heatGoal - uniforms.uHeat.value) * (1 - Math.exp(-dt * 4)); town.pond.uniforms.uHeat.value = uniforms.uHeat.value;
    town.pond.uniforms.uTime.value = simT;
    for (const m of town.ctx.movers) m.update(simT, dt);
    if (ring.visible && selected) { const s = SITES[selected], pulse = 1 + Math.sin(simT * 3) * 0.04, r = selected === 'pavilion' ? 7 : selected === 'noticeboard' ? 4.6 : 6.4; ring.position.set(s.x, 0.25, s.z); ring.scale.setScalar(r * pulse); }
    // shadows: every 2nd frame while anything moves (cars, people), re-fit around the view
    const half = Math.max(W, H) / view.ppu / 2, S = clamp(half * 1.35, 14, 74), sc = sun.shadow.camera;
    if (Math.abs(sc.right - S) > 0.5) { sc.left = -S; sc.right = S; sc.top = S; sc.bottom = -S; sc.near = 1; sc.far = 320; sc.updateProjectionMatrix(); shadowDirty = true; }
    renderer.shadowMap.needsUpdate = shadowDirty || frame % (quality >= 2 ? 3 : 2) === 0; shadowDirty = false;
    renderer.setRenderTarget(target); renderer.render(scene, cam); renderer.setRenderTarget(null); quad.render(renderer);
    // quality governor: 10th-percentile frame interval ~ refresh; step down when cost sits well above it, up after calm
    times.push(raw); if (times.length > 90) times.shift(); costEma += (raw - costEma) * 0.08;
    if (now - govAt > 2500 && times.length > 40) {
      govAt = now; const sorted = [...times].sort((a, b) => a - b), refresh = Math.max(8, sorted[Math.floor(sorted.length * 0.1)]);
      if (costEma > Math.max(refresh * 1.9, 30) && quality < LADDER.length - 1) { quality++; applyQuality(); calmSince = now; times.length = 0; }
      else if (costEma < Math.max(refresh * 1.12, 20) && quality > 0 && now - calmSince > 12000) { quality--; applyQuality(); calmSince = now; times.length = 0; }
      else if (costEma >= Math.max(refresh * 1.12, 20)) calmSince = now;
    }
    void moving;
  };
  let raf = 0;
  // compile every program once, off the first frame
  try { await (renderer as T.WebGLRenderer & { compileAsync: (s: T.Object3D, c: T.Camera) => Promise<void> }).compileAsync(scene, cam); } catch { /* fine: compiled on first draw */ }
  if (o.still) running = false; else raf = requestAnimationFrame(loop);

  const api: City = {
    setMode(m) { mode = m; canvas.style.cursor = m === 'city' ? 'grab' : 'default'; if (m === 'reading') { ring.visible = false; selected = null; snap(); } },
    focus(id, opt) { focusId = id; const g = goalFor(id); goal.t.copy(g.t); goal.yaw = g.yaw; goal.ppu = g.ppu; if (opt?.instant || reduced) { view.t.copy(g.t); view.yaw = g.yaw; view.ppu = g.ppu; } },
    select(id) {
      selected = id; ring.visible = !!id; o.onSelect(id);
      if (id) { const s = SITES[id], g = goalFor(id); goal.t.set(s.x, s.lift, s.z); goal.ppu = Math.max(view.ppu, g.ppu * 0.8); }
    },
    setShift(x, y) { shift.x = x; shift.y = y; },
    setSky(m) { skyMode = m; hourOverride = m === 'auto' ? hourOverride : null; readSky(); },
    setRain(b) { rainGoal = b ? 1 : 0; }, setHeat(b) { heatGoal = b ? 1 : 0; },
    rotate(dir) { goal.yaw += dir * Math.PI / 2; },
    stats() { return { tris: town.stats.tris, meshes: town.stats.meshes, calls: renderer.info.render.calls, fps: Math.round(1000 / Math.max(1, costEma)), quality, ratio }; },
    still(frames = 3, dt = 0.05) {
      running = false; cancelAnimationFrame(raf); raf = 0; shadowDirty = true; for (let i = 0; i < frames; i++) step(dt, 16);
      // Capture mode only: replace the live canvas by a picture of its last frame (read in the same task as the draw),
      // so headless software GL does not have to composite a WebGL layer under backdrop blur.
      try { const img = new Image(); img.src = canvas.toDataURL('image/png'); img.alt = ''; img.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'; canvas.after(img); canvas.style.visibility = 'hidden'; } catch { /* leave the canvas */ }
    },
    inspect() { const v = new T.Vector3(0, 0, 0).project(cam); return { screenOfOrigin: [Math.round((v.x * 0.5 + 0.5) * W), Math.round((-v.y * 0.5 + 0.5) * H)], target: view.t.toArray(), goal: goal.t.toArray(), ppu: view.ppu, goalPpu: goal.ppu, yaw: view.yaw, shift: [shift.x, shift.y], shiftNow: [shiftNow.x, shiftNow.y], W, H }; },
    dispose() { cancelAnimationFrame(raf); mats.dispose(); renderer.dispose(); canvas.remove(); },
  };
  void CHAPTERS;
  return api;
}
