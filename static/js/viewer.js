// Interactive 3D viewer: the recovered geometry of real and synthetic objects reconstructed by Glassmaker, drawn semi-transparent
// (more opaque where a surface turns away from the camera, like an x-ray), so the inner parts show through.
// Each model is a Draco GLB (one mesh per part) plus a JSON sidecar with the part's fitted material:
// kind (glass / diffuse / metal), refractive index, colour, and absorption per model unit.
// No lighting simulation: plain shading with a light that follows the camera.
// three.js loads when the viewer comes near the screen. Each object opens at the camera of one held-out view (the one
// the teaser shows, <id>_cams.json: a photo, or a synthetic scene's ground truth), with that image in a corner of the
// viewer; a click on it returns to that view.
// The shape turns only when the reader turns it.

const OBJECTS = [
  { id: 'straw', label: 'Glass with straw', set: 'real', view: 94 },   // view: the held-out view it opens at
  { id: 'wine', label: 'Wine bottle', set: 'real', view: 93 },
  { id: 'perfume', label: 'Perfume', set: 'real', view: 83 },
  { id: 'shaker', label: 'Cocktail shaker', set: 'real', view: 67 },
  { id: 'bulb', label: 'Bulb bottle', set: 'real', view: 84 },
  { id: 'reed', label: 'Reed diffuser', set: 'synthetic', view: 38 },   // RefRef textured-sphere scenes
  { id: 'wineglass', label: 'Wine glass', set: 'synthetic', view: 75 },
  { id: 'pyramid', label: 'Coloured pyramid', set: 'synthetic', view: 26 },
  { id: 'torus', label: 'Torus', set: 'synthetic', view: 10 },
];
const BASE = './static/models/', PHOTOS = './static/images/teaser/';
// three.js as jsDelivr's ES-module bundles: the add-ons import the core by full URL, so no import map is needed
// (Safari before 16.4 has none). One version for all, so they share one copy of the core.
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.187.0/+esm';
const ADDON = path => `https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/${path}/+esm`;
window.__viewerBoot = true;
// Roles: a glass part with a refractive index under LIQUID_IOR is a liquid, any other glass part a shell (glass or
// clear plastic); every other part is a solid (caps, labels, figures). The largest shell is the container.
const LIQUID_IOR = 1.42;
// opacity facing the camera / at grazing angles, per role
const ALPHA = { shell: [0.10, 0.80], liquid: [0.28, 0.85], solid: [0.55, 0.95] };
const ORDER = { solid: 1, liquid: 2, shell: 3 };   // drawn inside out
const RANK = { shell: 1, liquid: 2, solid: 3 };    // order of the layers, after the container
const SHELLS = ['hsl(212, 14%, 52%)', 'hsl(262, 14%, 56%)', 'hsl(172, 16%, 42%)', 'hsl(32, 18%, 48%)'];

const $ = id => document.getElementById(id);
const box = $('vBox'), canvas = $('vCanvas'), statusEl = $('vStatus');
const touch = matchMedia('(pointer: coarse)').matches;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const Q = new URLSearchParams(location.search);
const DEBUG = Q.has('debug'), MANUAL = Q.has('manual');
const T0 = performance.now(), log = (...a) => { if (DEBUG) console.log(`[viewer ${((performance.now() - T0) / 1000).toFixed(1)}s]`, ...a); };
const say = (t, note = false) => { statusEl.textContent = t; statusEl.style.display = t ? '' : 'none'; statusEl.classList.toggle('note', note); };
// downloads: a dropped connection is common and short, so each one is tried four times over about 6 s; what arrives is
// kept, a failure never is, so the next click tries again
async function tries(job) {
  for (const wait of [500, 1500, 4000, 0]) {
    try { return await job(); } catch (e) { if (!wait) throw e; log('again in', wait, String(e)); await new Promise(r => setTimeout(r, wait)); }
  }
}
const get = (url, as) => tries(() => fetch(url).then(r => { if (!r.ok) throw new Error(`${r.status} for ${url}`); return r[as](); }));
function keep(map, id, job) {
  if (!map.has(id)) { const p = job(); map.set(id, p); p.catch(() => map.delete(id)); }
  return map.get(id);
}
const pretty = s => s.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim()
  .replace(/ ([A-Z])([a-z])/g, (m, a, b) => ' ' + a.toLowerCase() + b).replace(/^./, c => c.toUpperCase());

// hue (degrees), chroma and lightness (0..1) of an RGB triple in 0..1
function hcl([r, g, b]) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = d < 1e-6 ? 0 : mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, d, (mx + mn) / 2];
}
// display colour of a part (CSS, used for the mesh and its legend key); k: the shell's rank, the container 0
function partColor(p, role, k = 0) {
  if (role === 'solid') {   // its own colour if it has one, else a neutral grey (darker for dark parts)
    const [h, c, l] = hcl(p.color);
    if (c < 0.12) return l > 0.4 ? 'hsl(215, 8%, 36%)' : 'hsl(215, 10%, 20%)';
    return `hsl(${h.toFixed(0)}, 60%, ${Math.min(50, Math.max(30, l * 100)).toFixed(0)}%)`;
  }
  // glass and plastic stay neutral grey, so whatever they hold shows through them
  if (role === 'shell') return SHELLS[k % SHELLS.length];
  // a liquid: the hue its absorption leaves, if it has one
  const sig = p.absorption.map(x => Math.max(0, x)), mx = Math.max(...sig);
  const tinted = mx > 1e-6 && Math.min(...sig) / mx < 0.85;
  if (!tinted) return 'hsl(205, 75%, 52%)';
  const [h] = hcl(sig.map(x => Math.exp(-2.2 * x / mx)));
  return `hsl(${h.toFixed(0)}, 75%, 48%)`;
}

let started = false;
const near = new IntersectionObserver(es => {
  if (!started && es.some(e => e.isIntersecting)) { started = true; near.disconnect(); start().catch(fail); }
}, { rootMargin: '400px 0px' });
near.observe(box);

function fail(e) {
  console.error(e);
  const why = String((e && e.message) || e || '').slice(0, 140);
  say('The 3D viewer could not start' + (why ? ` (${why}).` : '.') + ' Reloading the page may help.', true);
}

async function start() {
  if (!document.createElement('canvas').getContext('webgl2')) throw new Error('WebGL 2 is not available');
  const [THREE, { OrbitControls }, { GLTFLoader }, { DRACOLoader }] = await Promise.all([
    import(THREE_URL), import(ADDON('controls/OrbitControls.js')), import(ADDON('loaders/GLTFLoader.js')),
    import(ADDON('loaders/DRACOLoader.js'))]);

  // ---- renderer, camera, controls
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.02, 40);
  scene.add(camera);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc9ced6, 2.0));
  const head = new THREE.DirectionalLight(0xffffff, 1.5);   // follows the camera, so shading reads the same from any side
  head.position.set(0.6, 1.0, 0.4); camera.add(head); camera.add(head.target); head.target.position.set(0, 0, -1);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = false;
  controls.minDistance = 0.15; controls.maxDistance = 6;   // (capture cameras stand about 0.5 from the object) controls.maxPolarAngle = Math.PI * 0.85;
  controls.autoRotate = false;   // it turns only when the reader turns it

  const newLoader = () => new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/'));
  let loader = newLoader();

  // ---- a faint grid on the ground, fading out with distance
  {
    const n = 1024, cells = 40, c = document.createElement('canvas'); c.width = c.height = n;
    const g = c.getContext('2d');
    for (let i = 0; i <= cells; i++) {
      const x = Math.round(i * n / cells) + 0.5;
      g.strokeStyle = i % 5 ? 'rgba(70,80,95,.16)' : 'rgba(70,80,95,.3)'; g.lineWidth = i % 5 ? 1 : 1.5;
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, n); g.stroke();
      g.beginPath(); g.moveTo(0, x); g.lineTo(n, x); g.stroke();
    }
    g.globalCompositeOperation = 'destination-in';
    const fade = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(0.3, 'rgba(0,0,0,.75)'); fade.addColorStop(0.75, 'rgba(0,0,0,0)');
    g.fillStyle = fade; g.fillRect(0, 0, n, n);
    const tex = new THREE.CanvasTexture(c); tex.anisotropy = 8; tex.colorSpace = THREE.SRGBColorSpace;
    const grid = new THREE.Mesh(new THREE.PlaneGeometry(4, 4),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    grid.rotation.x = -Math.PI / 2; grid.position.y = -0.001; grid.renderOrder = 0;
    scene.add(grid);
  }

  // ---- semi-transparent material: alpha rises from a0 (facing the camera) to a1 (grazing)
  function xray(css, [a0, a1]) {
    const m = new THREE.MeshStandardMaterial({
      color: new THREE.Color().setStyle(css), roughness: 0.55, metalness: 0,
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
    m.onBeforeCompile = sh => {
      sh.uniforms.uA0 = { value: a0 }; sh.uniforms.uA1 = { value: a1 };
      sh.fragmentShader = 'uniform float uA0;\nuniform float uA1;\n' + sh.fragmentShader.replace('#include <dithering_fragment>',
        '#include <dithering_fragment>\n' +
        '  float facing = abs(dot(normalize(normal), normalize(vViewPosition)));\n' +
        '  float rim = 1.0 - facing;\n' +
        '  gl_FragColor.a = clamp(uA0 + (uA1 - uA0) * rim * rim, 0.0, 1.0);');
    };
    m.customProgramCacheKey = () => `xray-${a0}-${a1}`;
    return m;
  }

  // ---- state
  let cur = null, mode = 'whole', token = 0, anim = null, posed = false;   // posed: at a capture view, which a resize keeps
  const cache = new Map(), mats = new Map();

  const parse = buf => tries(() => { const l = loader; return l.parseAsync(buf, BASE).catch(e => { if (loader === l) loader = newLoader(); throw e; }); });   // (a Draco loader whose decoder did not arrive stays broken)
  const fetchModel = id => keep(cache, id, () => Promise.all([get(BASE + id + '.glb', 'arrayBuffer').then(parse), get(BASE + id + '.json', 'json')]));

  async function show(id) {
    const my = ++token; posed = false;
    say('Loading the model…');
    const [gltf, meta] = await fetchModel(id);
    if (my !== token) return;
    if (cur) scene.remove(cur.group);
    const group = gltf.scene;
    const parts = meta.parts.map(p => ({ ...p, meshes: [] }));
    group.traverse(o => {
      if (!o.isMesh) return;
      if (!o.userData.base) o.userData.base = o.position.clone();   // home position, kept across visits
      o.position.copy(o.userData.base);   // (a revisit may find the parts laid out)
      const k = o.userData.part ?? o.parent?.userData.part;
      if (k == null || !parts[k]) return;
      parts[k].meshes.push(o);
    });
    group.position.set(0, 0, 0); group.scale.setScalar(1); group.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(group), s = 1 / (bb.max.y - bb.min.y);
    group.scale.setScalar(s); group.position.y = -bb.min.y * s;
    parts.forEach(p => { p.role = p.kind !== 'glass' ? 'solid' : p.ior < LIQUID_IOR ? 'liquid' : 'shell'; });
    const bigger = (a, b) => (!a || b.triangles_web > a.triangles_web ? b : a);
    const shells = parts.filter(p => p.role === 'shell').sort((a, b) => b.triangles_web - a.triangles_web);
    const container = shells[0] || parts.filter(p => p.kind === 'glass').reduce(bigger, null);
    parts.forEach((p, i) => {
      p.css = partColor(p, p.role, Math.max(0, shells.indexOf(p)));
      const key = `${id}:${i}`;
      if (!mats.has(key)) mats.set(key, xray(p.css, ALPHA[p.role]));
      p.meshes.forEach(m => { m.material = mats.get(key); m.renderOrder = ORDER[p.role]; });
    });
    group.updateMatrixWorld(true);
    parts.forEach(p => { p.box = new THREE.Box3(); p.meshes.forEach(m => p.box.expandByObject(m)); });
    scene.add(group);
    cur = { id, meta, group, parts, s, container };
    buildLegend();
    applyMode(false);
    frame(true);
    say(''); log('shown', id, parts.map(p => `${p.name}:${p.role}:${p.css}`).join(' '));
  }

  // layers view: each glass shell and each liquid on its own, every other part together (so a figure stays on its
  // base); the container stays, the other layers stand in a row to its right, on the ground
  function layoutTargets() {
    const { parts, container } = cur;
    const off = parts.map(() => new THREE.Vector3());
    if (mode !== 'parts' || parts.length < 2) return off;
    const ref = container || parts[0];
    const layers = parts.filter(p => p !== ref && p.role !== 'solid')
      .sort((a, b) => RANK[a.role] - RANK[b.role]).map(p => [p]);
    const solids = parts.filter(p => p !== ref && p.role === 'solid');
    if (solids.length) layers.push(solids);
    off[parts.indexOf(ref)].y = -ref.box.min.y;   // (a globe sits high in its stand)
    let x = ref.box.max.x + 0.12;
    layers.forEach(L => {
      const b = new THREE.Box3(); L.forEach(p => b.union(p.box));
      L.forEach(p => { const o = off[parts.indexOf(p)]; o.x = x - b.min.x; o.y = -b.min.y; });
      x += (b.max.x - b.min.x) + 0.12;
    });
    const shift = -(ref.box.min.x + (x - 0.12 - ref.box.min.x) / 2);
    off.forEach(o => { o.x += shift; });
    return off;
  }

  function applyMode(animate = true) {
    const { parts } = cur;
    const targets = layoutTargets();
    const toLocal = v => v.clone().divideScalar(cur.s);   // offsets are in scene units, positions in the scaled group's frame
    const goal = (p, i, j) => p.meshes[j].userData.base.clone().add(toLocal(targets[i]));
    cancelAnimationFrame(anim); anim = null;
    if (!animate || still) { parts.forEach((p, i) => p.meshes.forEach((m, j) => m.position.copy(goal(p, i, j)))); return; }
    const t0 = performance.now(), dur = 800;
    const starts = parts.map(p => p.meshes.map(m => m.position.clone()));
    const step = t => {
      const k = Math.min(1, (t - t0) / dur), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      parts.forEach((p, i) => p.meshes.forEach((m, j) => m.position.lerpVectors(starts[i][j], goal(p, i, j), e)));
      anim = k < 1 ? requestAnimationFrame(step) : null;
    };
    anim = requestAnimationFrame(step);
  }

  function frame(reset) {
    cur.group.updateMatrixWorld(true);
    // frame the final layout, not the one mid-animation
    const bb = new THREE.Box3(), targets = layoutTargets();
    cur.parts.forEach((p, i) => { if (p.box) bb.union(p.box.clone().translate(targets[i])); });
    const size = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
    const fov = camera.fov * Math.PI / 180, aspect = camera.aspect || 1;
    const need = Math.max(size.y * 1.35, size.x * 1.3 / aspect) / 2 / Math.tan(fov / 2) + size.z / 2;
    controls.target.set(c.x, c.y * 0.9, 0);
    if (reset) {
      const az = 0.55, el = 0.32;
      camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(need).add(controls.target);
    } else {
      const dir = camera.position.clone().sub(controls.target).normalize();
      camera.position.copy(controls.target).addScaledVector(dir, need);
    }
    controls.update();
  }

  // ---- UI
  const objEl = $('vObjects');
  const mark = (el, b) => el.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === b));
  if (objEl) OBJECTS.forEach((o, i) => {
    if (i && o.set !== OBJECTS[i - 1].set) { const sep = document.createElement('span'); sep.className = 'sep'; sep.setAttribute('aria-hidden', 'true'); objEl.appendChild(sep); }
    const b = document.createElement('button'); b.className = 'chip'; b.textContent = o.label; b.dataset.id = o.id;
    b.onclick = () => { if (cur && cur.id === o.id && b.classList.contains('on') && !(insetBtn && insetBtn.hidden) && !statusEl.textContent) return; open(o.id).catch(fail); };
    objEl.appendChild(b);
  });

  // ---- the photo view: each object opens at its held-out photo's camera, the photo in the corner leads back to it
  const camsCache = new Map();
  const camsOf = id => keep(camsCache, id, () => get(BASE + id + '_cams.json', 'json'));
  const insetBtn = $('vInset'), insetImg = $('vInsetImg');
  let turned = false;   // the reader has turned the object since it appeared: a late camera file must not move it
  controls.addEventListener('start', () => { turned = true; });
  async function toPhoto(id, opening = false) {
    const o = OBJECTS.find(x => x.id === id), c = await camsOf(id);
    if (!cur || cur.id !== id || !o || o.view == null || (opening && turned)) return;
    api.pose(c.cams[Math.min(o.view, c.cams.length - 1)], c.fovy, c.shift, c.k);
  }
  let opens = 0;
  const chipOf = id => objEl.querySelector(`[data-id="${id}"]`);
  async function open(id) {
    const my = ++opens;
    if (objEl) mark(objEl, chipOf(id));
    if (insetBtn) insetBtn.hidden = true;
    camsOf(id).catch(() => {});
    if (!cur || cur.id !== id) {
      try { await show(id); } catch (e) {   // the object on screen stays; the button tries again
        console.error(e);
        if (my !== opens) return;   // another object was chosen meanwhile
        if (objEl && cur) mark(objEl, chipOf(cur.id));
        if (insetBtn && cur && insetBtn.dataset.id === cur.id) insetBtn.hidden = false;
        say(`${OBJECTS.find(x => x.id === id).label} could not be downloaded. Check the connection, then choose it again.`, true);
        return;
      }
    } else { token++; say(''); }   // back to the object on screen: drop a load under way and any message
    if (my !== opens || !cur || cur.id !== id) return;
    // without its camera file the object stays in the general view, with no photo in the corner
    turned = false;
    try { await toPhoto(id, true); } catch (e) { console.warn(e); return; }
    if (insetBtn && my === opens && cur && cur.id === id) {
      const o = OBJECTS.find(x => x.id === id), lab = insetBtn.querySelector('span');
      if (lab) lab.textContent = o && o.set === 'synthetic' ? 'Ground truth' : 'Photo view';
      insetImg.src = `${PHOTOS}${id}.jpg`; insetBtn.dataset.id = id; insetBtn.hidden = false;
    }
  }
  if (insetBtn) insetBtn.onclick = () => { if (cur) toPhoto(cur.id).catch(() => {}); };
  $('vMode').querySelectorAll('.chip').forEach(b => b.onclick = () => {
    if (!cur || mode === b.dataset.mode) return;
    mode = b.dataset.mode; mark($('vMode'), b); applyMode(true); posed = false; frame(false);
  });

  // one entry per colour and material: parts that share both are listed together
  function buildLegend() {
    const el = $('vLegend'); el.innerHTML = '';
    const rows = new Map();
    cur.parts.forEach(p => {
      const mat = p.kind === 'glass' ? `${pretty(p.material)}, IoR ${p.ior.toFixed(2)}` : pretty(p.material);
      const k = p.css + '|' + mat;
      if (!rows.has(k)) rows.set(k, { css: p.css, mat, names: [] });
      rows.get(k).names.push(pretty(p.name));
    });
    rows.forEach(r => {
      const it = document.createElement('span'); it.className = 'it';
      const names = r.names.map((n, i) => i ? n.toLowerCase() : n).join(', ');
      it.innerHTML = `<span class="key" style="background:${r.css}"></span><span>${names}</span><span class="m">${r.mat}</span>`;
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
    if (!r.width || !r.height) return;   // hidden
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height; camera.updateProjectionMatrix();
    if (cur && !posed) frame(false);
  };
  new ResizeObserver(resize).observe(box); resize();

  // ?manual (testing): no animation loop; window.__viewer.draw(n) draws n frames and waits for the GPU
  const gl = renderer.getContext();
  const api = window.__viewer = {
    draw(n = 1) { for (let i = 0; i < n; i++) { controls.update(); renderer.render(scene, camera); } gl.finish(); return n; },
    select: id => show(id), open: id => open(id).catch(fail), current: () => cur && cur.id, mode: m => $('vMode').querySelector(`[data-mode="${m}"]`).click(),
    // put the camera at a capture view, assembled: c2w = 16 numbers (row major, OpenGL axes) in the capture frame;
    // k = model units per capture unit (0.1); shift = the move the GLB export applied in the model's z-up frame
    // (footprint centred, lowest point at 0); fovy in degrees
    pose(c2w, fovy, shift, k = 1) {
      if (mode !== 'whole') { mode = 'whole'; mark($('vMode'), $('vMode').querySelector('[data-mode="whole"]')); applyMode(false); }
      const Y = new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1);   // z-up -> y-up, as the glTF export
      cur.group.updateMatrixWorld(true);
      const W = cur.group.matrixWorld.clone().multiply(Y).multiply(new THREE.Matrix4().makeTranslation(shift[0], shift[1], shift[2]))
        .multiply(new THREE.Matrix4().makeScale(k, k, k)).multiply(new THREE.Matrix4().set(...c2w));
      const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); W.decompose(p, q, s);
      camera.position.copy(p); camera.quaternion.copy(q); camera.fov = fovy; camera.updateProjectionMatrix();
      const c = new THREE.Box3().setFromObject(cur.group).getCenter(new THREE.Vector3());   // orbit about the object, at the view's depth
      controls.target.copy(p).addScaledVector(new THREE.Vector3(0, 0, -1).applyQuaternion(q), p.distanceTo(c));
      controls.autoRotate = false; posed = true;
      if (MANUAL) this.draw();
    },
    orbit(az, el) {   // put the camera at azimuth / elevation (radians) around the target, same distance
      const d = camera.position.distanceTo(controls.target);
      camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d).add(controls.target);
      controls.update();
    },
    busy: () => !!anim || !cur,
    info: () => ({ cam: camera.position.toArray().map(x => +x.toFixed(3)), target: controls.target.toArray().map(x => +x.toFixed(3)),
      parts: cur && cur.parts.map(p => `${p.name}:${p.role}:${p.css}`) }),
  };
  let last = performance.now();
  if (!MANUAL) renderer.setAnimationLoop(t => {
    const dt = Math.min(0.1, (t - last) / 1000); last = t;
    if (!visible || !cur) return;
    controls.update(dt);
    renderer.render(scene, camera);
  });

  const first = window.__teaserObj || OBJECTS[0].id;   // the object the teaser shows
  await open(first);
  // warm the cache for the other objects of its set (real or synthetic) once the first is up
  const firstSet = (OBJECTS.find(o => o.id === first) || OBJECTS[0]).set;
  setTimeout(() => OBJECTS.filter(o => o.id !== first && o.set === firstSet).forEach(o => { fetchModel(o.id).catch(() => {}); camsOf(o.id).catch(() => {}); }), 1500);
}
