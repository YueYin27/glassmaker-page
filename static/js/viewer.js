// Interactive 3D viewer: real objects reconstructed by Glassmaker, path-traced in the browser.
// Each model is a Draco GLB (one mesh per part) plus a JSON sidecar with the part's fitted material:
// kind (glass / diffuse / metal), refractive index, roughness, colour, and absorption per model unit.
// The libraries load only when the viewer comes near the screen. Without a working path tracer it falls back
// to three.js's own (rasterised) glass.

const OBJECTS = [
  { id: 'straw', label: 'Glass with straw' },
  { id: 'wine', label: 'Wine bottle' },
  { id: 'soap', label: 'Dish soap' },
  { id: 'rabbit', label: 'Crystal rabbit' },
];
const LIQUIDS = [   // transmittance colours of the liquid over ATT_DIST (scene units; the object is 1 unit tall)
  { name: 'As reconstructed', orig: true },
  { name: 'Amber', hex: '#e0912f' },
  { name: 'Rose', hex: '#ef6f86' },
  { name: 'Blue', hex: '#4f8df0' },
  { name: 'Green', hex: '#55c271' },
];
const ATT_DIST = 0.12;
const PART_COLORS = ['#7dd3fc', '#f0abfc', '#fcd34d', '#a5b4fc', '#86efac', '#fda4af', '#fdba74'];
const BASE = './static/models/';

const $ = id => document.getElementById(id);
const box = $('vBox'), canvas = $('vCanvas'), statusEl = $('vStatus'), badge = $('vBadge'), badgeText = $('vBadgeText');
const touch = matchMedia('(pointer: coarse)').matches;
const MAX_SAMPLES = touch ? 160 : 600;
const DEBUG = new URLSearchParams(location.search).has('debug');
const T0 = performance.now(), log = (...a) => { if (DEBUG) console.log(`[viewer ${((performance.now() - T0) / 1000).toFixed(1)}s]`, ...a); };
const say = t => { statusEl.textContent = t; statusEl.style.display = t ? '' : 'none'; };
const pretty = s => s.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim()
  .replace(/ ([A-Z])([a-z])/g, (m, a, b) => ' ' + a.toLowerCase() + b).replace(/^./, c => c.toUpperCase());

let started = false;
const near = new IntersectionObserver(es => {
  if (!started && es.some(e => e.isIntersecting)) { started = true; near.disconnect(); start().catch(fail); }
}, { rootMargin: '400px 0px' });
near.observe(box);

function fail(e) {
  console.error(e);
  say('The 3D viewer could not start in this browser.');
}

async function start() {
  const THREE = await import('three');
  const [{ OrbitControls }, { GLTFLoader }, { DRACOLoader }, { HDRLoader }] = await Promise.all([
    import('three/addons/controls/OrbitControls.js'), import('three/addons/loaders/GLTFLoader.js'),
    import('three/addons/loaders/DRACOLoader.js'), import('three/addons/loaders/HDRLoader.js')]);
  const Q = new URLSearchParams(location.search);
  const NOPT = Q.has('nopt');   // ?nopt: never path trace (testing)

  // ---- renderer, camera, controls
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.5 : 2));
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 40);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = false;
  controls.minDistance = 0.9; controls.maxDistance = 6; controls.maxPolarAngle = Math.PI * 0.49;

  const draco = new DRACOLoader().setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
  const loader = new GLTFLoader().setDRACOLoader(draco);

  say('Loading the environment…');
  const env = await new HDRLoader().loadAsync(BASE + 'env/cayley_interior_1k.hdr');
  env.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = env; scene.background = env; scene.backgroundBlurriness = Q.has('noblur') ? 0 : 0.35; scene.backgroundIntensity = 0.75;
  scene.environmentRotation.y = scene.backgroundRotation.y = -0.6;
  log('environment loaded');

  // The path tracer loads on demand. Browsers that compile shaders in the background (KHR_parallel_shader_compile)
  // start it on their own on a desktop; elsewhere its first compile can freeze the page for seconds, so it waits for
  // the reader to choose "Path-traced".
  let pt = null, usePT = false, ptLoading = null;
  const parallelCompile = !!renderer.getContext().getExtension('KHR_parallel_shader_compile');
  async function ensurePT() {
    if (pt || NOPT) return pt;
    if (!ptLoading) ptLoading = import('three-gpu-pathtracer').then(PT => {
      const t = new PT.WebGLPathTracer(renderer);
      t.tiles.set(touch ? 3 : 2, touch ? 3 : 2);
      t.renderScale = touch ? 0.75 : 1;
      t.minSamples = 3; t.fadeDuration = 350; t.renderDelay = 120;
      t.bounces = 8; t.transmissiveBounces = 14; t.filterGlossyFactor = 0.5;
      t.dynamicLowRes = !touch; t.lowResScale = 0.3;
      pt = t; return t;
    }).catch(e => { console.warn('path tracer unavailable', e); return null; });
    return ptLoading;
  }
  const markRender = () => $('vRender').querySelectorAll('.chip').forEach(b => b.classList.toggle('on', (b.dataset.r === 'pt') === usePT));
  async function setRender(on) {
    usePT = on && !NOPT; markRender();
    if (!usePT) { ptReady = false; return; }
    badge.style.display = 'block'; badgeText.textContent = 'Starting the path tracer\u2026';
    await ensurePT();
    if (!pt) { usePT = false; markRender(); return; }
    if (cur && usePT) resetPT();
  }

  // ---- chessboard under the object
  const board = new THREE.Group(); scene.add(board);
  function makeBoard(w, d) {
    board.clear();
    const sq = 0.125, nx = Math.max(6, Math.round(w / sq / 2) * 2), nz = Math.max(6, Math.round(d / sq / 2) * 2);
    const W = nx * sq, D = nz * sq, px = 32;
    const c = document.createElement('canvas'); c.width = nx * px; c.height = nz * px;
    const g = c.getContext('2d');
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { g.fillStyle = (i + j) % 2 ? '#2e3136' : '#e8e3d8'; g.fillRect(i * px, j * px, px, px); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const top = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, metalness: 0 }));
    top.rotation.x = -Math.PI / 2; board.add(top);
    const base = new THREE.Mesh(new THREE.BoxGeometry(W + 0.04, 0.06, D + 0.04), new THREE.MeshStandardMaterial({ color: '#2a2018', roughness: 0.6 }));
    base.position.y = -0.034; board.add(base);   // top 4 mm under the checker plane: no depth fighting
  }

  // ---- materials from the sidecar
  function glassMat(p, s, orig) {
    const m = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, metalness: 0, roughness: Math.min(0.25, p.roughness || 0), transmission: 1, ior: p.ior,
      thickness: 0.05, side: THREE.DoubleSide, envMapIntensity: 1,
    });
    m.userData.origAtt = setAbsorption(m, p.absorption, s);
    return m;
  }
  // absorption sigma per model unit; the model is scaled by s, so per scene unit it is sigma / s
  function setAbsorption(m, sigma, s) {
    const a = sigma.map(x => Math.exp(-Math.max(0, x) / s * ATT_DIST));
    if (Math.min(...a) > 0.999) { m.attenuationDistance = Infinity; m.attenuationColor.setRGB(1, 1, 1); }
    else { m.attenuationDistance = ATT_DIST; m.attenuationColor.setRGB(...a.map(x => Math.max(x, 1e-3))); }
    return { color: m.attenuationColor.clone(), dist: m.attenuationDistance };
  }
  function surfaceMat(p) {
    const color = new THREE.Color().setRGB(...p.color);
    return p.kind === 'metal'
      ? new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: Math.max(0.15, p.roughness || 0.3) })
      : new THREE.MeshStandardMaterial({ color, metalness: 0, roughness: 0.55 });
  }

  // ---- state
  let cur = null, mode = 'glass', liquid = 0, token = 0, ptDirty = false, anim = null;
  const cache = new Map();

  async function fetchModel(id) {
    if (!cache.has(id)) cache.set(id, Promise.all([loader.loadAsync(BASE + id + '.glb'), fetch(BASE + id + '.json').then(r => r.json())]));
    return cache.get(id);
  }

  async function show(id) {
    const my = ++token;
    say('Loading the model…'); badge.style.display = 'none';
    const [gltf, meta] = await fetchModel(id);
    if (my !== token) return;
    if (cur) scene.remove(cur.group);
    const group = gltf.scene;
    group.position.set(0, 0, 0); group.scale.setScalar(1); group.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(group), s = 1 / (bb.max.y - bb.min.y);
    group.scale.setScalar(s); group.position.y = -bb.min.y * s + 0.001;
    const parts = meta.parts.map(p => ({ ...p, meshes: [] }));
    group.traverse(o => {
      if (!o.isMesh) return;
      if (!o.userData.base) o.userData.base = o.position.clone();   // home position, kept across visits
      o.position.copy(o.userData.base);
      const k = o.userData.part ?? o.parent?.userData.part;
      if (k == null || !parts[k]) return;
      parts[k].meshes.push(o);
    });
    const glassParts = parts.filter(p => p.kind === 'glass');
    const container = glassParts.reduce((a, b) => (!a || b.triangles_web > a.triangles_web ? b : a), null);
    parts.forEach((p, i) => {
      p.glass = p.kind === 'glass' ? glassMat(p, s) : surfaceMat(p);
      p.clay = new THREE.MeshStandardMaterial({ color: PART_COLORS[i % PART_COLORS.length], roughness: 0.5, metalness: 0 });
      p.isLiquid = p.kind === 'glass' && p !== container;
    });
    group.updateMatrixWorld(true);
    parts.forEach(p => { p.box = new THREE.Box3(); p.meshes.forEach(m => p.box.expandByObject(m)); });
    scene.add(group);
    cur = { id, meta, group, parts, s, container };
    liquid = 0;
    buildLiquidUI(); buildLegend();
    applyMode(false);
    frame(true);
    say(''); log('shown', id);
  }

  // exploded layout: the container stays, every other part moves to its right, in a row
  function layoutTargets() {
    const { parts, container } = cur;
    const off = parts.map(() => new THREE.Vector3());
    if (mode !== 'parts') return off;
    const ref = container || parts[0];
    let x = ref.box.max.x + 0.12;
    parts.forEach((p, i) => {
      if (p === ref) return;
      const w = p.box.max.x - p.box.min.x;
      off[i].x = x - p.box.min.x; x += w + 0.12;
    });
    const total = x - 0.12 - ref.box.min.x;
    const shift = -(ref.box.min.x + total / 2);
    off.forEach(o => { o.x += shift; });
    return off;
  }

  function applyMode(animate = true) {
    const { parts } = cur;
    parts.forEach(p => p.meshes.forEach(m => { m.material = mode === 'parts' ? p.clay : p.glass; }));
    const targets = layoutTargets();
    // positions are in the (scaled) group's local frame, so convert the scene-unit offsets
    const toLocal = v => v.clone().divideScalar(cur.s);
    parts.forEach(p => { p.base = p.meshes.map(m => m.userData.base); });
    const done = () => { fitBoard(); resetPT(); };
    cancelAnimationFrame(anim);
    if (!animate) {
      parts.forEach((p, i) => p.meshes.forEach((m, j) => m.position.copy(p.base[j]).add(toLocal(targets[i]))));
      done(); return;
    }
    const t0 = performance.now(), dur = 800;
    const starts = parts.map(p => p.meshes.map(m => m.position.clone()));
    const step = t => {
      const k = Math.min(1, (t - t0) / dur), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      parts.forEach((p, i) => p.meshes.forEach((m, j) => {
        const goal = p.base[j].clone().add(toLocal(targets[i]));
        m.position.lerpVectors(starts[i][j], goal, e);
      }));
      ptDirty = true; rasterOnly = true;
      if (k < 1) anim = requestAnimationFrame(step); else { anim = null; rasterOnly = false; done(); }
    };
    anim = requestAnimationFrame(step);
  }

  function fitBoard() {
    cur.group.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(cur.group);
    const w = Math.max(1.0, (bb.max.x - bb.min.x) + 0.6), d = Math.max(1.0, (bb.max.z - bb.min.z) + 0.6);
    makeBoard(w, d);
  }

  function frame(reset) {
    cur.group.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(cur.group);
    const size = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
    const fov = camera.fov * Math.PI / 180, aspect = camera.aspect || 1;
    const need = Math.max(size.y * 1.5, size.x * 1.35 / aspect) / 2 / Math.tan(fov / 2) + size.z / 2;
    controls.target.set(0, c.y * 0.8, 0);
    if (reset) {
      const az = 0.55, el = 0.3;
      camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(need).add(controls.target);
    } else {
      const dir = camera.position.clone().sub(controls.target).normalize();
      camera.position.copy(controls.target).addScaledVector(dir, need);
    }
    controls.update();
    if (usePT && pt && ptReady) pt.updateCamera();
  }

  // ---- path tracer bookkeeping
  let rasterOnly = false, ptReady = false;
  function resetPT() {
    ptDirty = false;
    if (!pt || !usePT) { ptReady = false; return; }
    try { pt.setScene(scene, camera); ptReady = true; } catch (e) { console.warn('path tracer scene failed', e); pt = null; }
  }
  controls.addEventListener('change', () => { if (usePT && pt && ptReady) pt.updateCamera(); });
  $('vRender').querySelectorAll('.chip').forEach(b => b.onclick = () => setRender(b.dataset.r === 'pt'));

  // ---- UI
  const objEl = $('vObjects');
  OBJECTS.forEach(o => {
    const b = document.createElement('button'); b.className = 'chip'; b.textContent = o.label; b.dataset.id = o.id;
    b.onclick = () => { if (cur && cur.id === o.id) return; mark(objEl, b); show(o.id).catch(fail); };
    objEl.appendChild(b);
  });
  const mark = (el, b) => el.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === b));
  $('vMode').querySelectorAll('.chip').forEach(b => b.onclick = () => {
    if (!cur || mode === b.dataset.mode) return;
    mode = b.dataset.mode; mark($('vMode'), b); applyMode(true); buildLegend(); setTimeout(() => frame(false), 820);
  });

  function buildLiquidUI() {
    const el = $('vLiquid'); el.innerHTML = '';
    if (!cur.parts.some(p => p.isLiquid)) return;
    const lab = document.createElement('span'); lab.className = 'lab'; lab.textContent = 'Liquid color';
    el.appendChild(lab);
    LIQUIDS.forEach((L, i) => {
      const b = document.createElement('button'); b.className = 'sw' + (L.orig ? ' orig' : '') + (i === liquid ? ' on' : '');
      b.title = L.name; b.setAttribute('aria-label', 'Liquid: ' + L.name);
      if (!L.orig) b.style.background = L.hex;
      b.onclick = () => { liquid = i; el.querySelectorAll('.sw').forEach((x, j) => x.classList.toggle('on', j === i)); setLiquid(L); };
      el.appendChild(b);
    });
  }
  function setLiquid(L) {
    cur.parts.filter(p => p.isLiquid).forEach(p => {
      const m = p.glass;
      if (L.orig) { m.attenuationColor.copy(m.userData.origAtt.color); m.attenuationDistance = m.userData.origAtt.dist; }
      else { m.attenuationColor.set(L.hex); m.attenuationDistance = ATT_DIST; }
      m.needsUpdate = true;
    });
    if (mode === 'parts') { mode = 'glass'; mark($('vMode'), $('vMode').querySelector('[data-mode="glass"]')); applyMode(true); buildLegend(); return; }
    if (usePT && pt && ptReady) pt.updateMaterials();
  }
  function buildLegend() {
    const el = $('vLegend'); el.innerHTML = '';
    cur.parts.forEach((p, i) => {
      const it = document.createElement('span'); it.className = 'it';
      const key = mode === 'parts' ? `<span class="key" style="background:${PART_COLORS[i % PART_COLORS.length]}"></span>` : '';
      const mat = p.kind === 'glass' ? `${pretty(p.material)}, IoR ${p.ior.toFixed(2)}` : pretty(p.material);
      it.innerHTML = `${key}<span>${pretty(p.name)}</span><span class="m">${mat}</span>`;
      el.appendChild(it);
    });
  }

  // touch screens: the canvas ignores touches until tapped, so a swipe over it still scrolls the page
  const tapBtn = $('vTouch'), doneBtn = $('vDone');
  const setActive = on => {
    canvas.style.pointerEvents = on ? 'auto' : 'none';
    tapBtn.style.display = on ? 'none' : 'flex'; doneBtn.style.display = on ? 'inline-block' : 'none';
  };
  if (touch) { setActive(false); tapBtn.onclick = () => setActive(true); doneBtn.onclick = () => setActive(false); }

  // ---- size and loop
  let visible = true;
  new IntersectionObserver(es => es.forEach(e => {
    visible = e.isIntersecting;
    if (!visible && touch) setActive(false);
  })).observe(box);
  const resize = () => {
    const r = box.getBoundingClientRect();
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height; camera.updateProjectionMatrix();
    if (usePT && pt && ptReady) pt.updateCamera();
  };
  new ResizeObserver(resize).observe(box); resize();

  // ?manual (testing): no animation loop; window.__viewer.draw(n) draws n frames or samples and waits for the GPU
  const MANUAL = new URLSearchParams(location.search).has('manual');
  const gl = renderer.getContext();
  window.__viewer = {
    draw(n = 1) {
      controls.update();
      for (let i = 0; i < n; i++) {
        if (usePT && pt && ptReady && !rasterOnly) { if (ptDirty) resetPT(); pt.renderSample(); } else renderer.render(scene, camera);
      }
      gl.finish();
      return usePT && pt && ptReady ? pt.samples : -1;
    },
    select: id => show(id), mode: m => $('vMode').querySelector(`[data-mode="${m}"]`).click(),
    busy: () => !!anim || !cur,
    info: () => ({ scene: scene.children.map(c => c.type + ':' + c.children.length), board: board.children.map(c => c.geometry.type + JSON.stringify(c.geometry.parameters)), cam: camera.position.toArray().map(x => +x.toFixed(3)), target: controls.target.toArray().map(x => +x.toFixed(3)) }),
  };
  let nFrames = 0;
  if (!MANUAL) renderer.setAnimationLoop(() => {
    if (!visible || !cur) return;
    const tf = performance.now();
    controls.update();
    if (usePT && pt && ptReady && !rasterOnly) {
      if (ptDirty) resetPT();
      if (pt.samples < MAX_SAMPLES) pt.renderSample();
      badge.style.display = 'block';
      const n = Math.floor(pt.samples);
      badge.classList.toggle('done', n >= MAX_SAMPLES);
      badgeText.textContent = pt.isCompiling ? 'Compiling the path tracer…' : n >= MAX_SAMPLES ? `Path traced · ${n} samples` : `Path tracing · ${n} samples`;
    } else {
      renderer.render(scene, camera);
      if (!usePT) { badge.style.display = 'block'; badgeText.textContent = 'Real-time preview'; badge.classList.remove('done'); }
    }
    if (DEBUG && nFrames++ < 6) log('frame', nFrames, (performance.now() - tf).toFixed(0) + ' ms', usePT && pt ? `samples ${pt.samples}` : '');
  });

  mark(objEl, objEl.querySelector('.chip'));
  await show(OBJECTS[0].id);
  log('parallel shader compile:', parallelCompile);
  if (parallelCompile && !touch && !NOPT) setRender(true);
  // warm the cache for the other objects once the first is up
  setTimeout(() => OBJECTS.slice(1).forEach(o => fetchModel(o.id).catch(() => {})), 1500);
}
