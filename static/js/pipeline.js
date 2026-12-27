// The pipeline figure as an animation: the camera starts on stage A, whose parts appear in the order of the work, moves back,
// goes to B, C and the result, and ends on the whole figure. The drawing is the page's own figure cut into layers (one packed
// image per theme); every frame is a function of one clock, so a pause holds the exact moment and any step can be opened directly.
// Without JavaScript, or if the layers do not load, the page shows the still figure.
(() => {
  // parts: x, y, width, height in the packed image (twice the figure's resolution), then x, y in the figure; the rest in figure pixels
  const D = {
    "parts":{"a_head":[1279,2349,741,72,288.0,39.0],"a_in":[1505,1379,439,505,24.0,147.5],"a_fork":[254,2349,119,391,242.5,155.0],"a_masks":[652,2349,280,337,302.5,93.0],"a_room":[373,2349,279,370,302.0,281.5],"a_ar1":[1274,2746,121,36,444.0,169.5],"a_surf":[2668,780,294,566,487.0,152.0],"a_ar2":[1101,2746,75,37,648.5,249.0],"a_bot":[932,2349,148,305,687.5,133.5],"a_ar3":[1176,2746,98,37,762.5,249.0],"a_glass":[1944,1379,295,500,808.0,150.5],"a_water":[0,2349,254,397,972.0,201.5],"a_card":[0,780,598,599,1103.5,108.5],"a_ar4":[1124,2349,155,73,1410.5,231.0],"a_rend":[506,1379,465,529,1489.5,142.0],"a_gt":[971,1379,534,524,1722.0,142.0],"a_loop":[0,1930,2055,419,715.0,287.0],"ab":[1080,2349,44,177,582.5,492.0],"b_head":[2020,2349,922,72,44.0,573.5],"b_bef":[2409,1930,354,400,56.0,618.0],"b_axes":[0,0,1030,780,279.0,636.0],"b_ticks":[1909,780,487,575,486.5,678.5],"b_dots":[2396,780,272,575,480.5,678.5],"b_stars":[1444,780,465,589,507.5,674.0],"b_aft":[2055,1930,354,402,56.0,834.0],"bc":[617,2746,132,44,808.0,810.0],"c_head":[0,2746,617,58,864.0,577.0],"c_mesh":[1631,0,665,747,864.5,661.0],"c_call":[2296,0,294,600,1085.5,676.5],"c_aft":[598,780,414,599,1320.5,677.0],"c_bef":[1012,780,432,599,1273.5,677.0],"c_arr":[0,1379,506,551,1237.5,686.0],"c_box":[1030,0,601,751,1228.0,644.5],"co":[749,2746,352,43,1539.0,651.0],"o_asset":[2239,1379,337,465,1706.5,559.0],"o_ar":[2942,2349,38,70,1781.0,799.0],"o_views":[2576,1379,382,444,1695.5,835.5]},
    "panels":{"A":[269.5,25.0,1734.0,489.0],"B":[25.0,559.5,796.0,511.75],"C":[843.75,559.5,716.25,511.75]},"ppc":113.705,"line":2.01,"r":12.03,"frame":{"day":"#c7c7c7","night":"#464646"},
    "rows":[{"y":686.9,"x":[488.9,507.1,506.8,509.3,508.4,504.8,504.3,509.9,506.5,514.7,506.8,508.1,510.4,552.6,528.7,509.9,608.3,656.1,727.7,720.5,696.3,726.2,703.8,711.7,724.8,724.3],"s":724.3},{"y":725.6,"x":[506.6,507.2,490.3,508.2,500.9,504.2,492.9,488.9,500.4,501.8,500.4,500.4,505.9,505.5,536.7,584.4,608.3,656.1,703.8,713.8,719.3,724.3,727.7],"s":727.7},{"y":764.2,"x":[703.8,727.7,560.6,675.2,656.9,655.3,608.3,642.5,665.2,654.9,650.5,653.7,638.9,647.7,658.5,635.4,631.8,648.5,655.7,652.9,635.8,645.3,656.1,647.3,646.9],"s":647.0},{"y":802.9,"x":[703.8,656.1,608.3,584.4,560.6,530.7,528.3,530.2,525.1,517.8,520.1,528.5,538.3,530.9,538.7,523.5,529.0,520.4,488.9,529.1,521.7,525.9,519.3,536.7,536.3,530.8,520.2,520.9,521.7,522.3],"s":520.2},{"y":880.2,"x":[527.1,574.9,608.3,714.4,703.8,671.8,671.9,666.3,668.0,622.6,664.3,673.6,656.1,677.3,659.9,670.3,680.1,669.3,665.6,664.1,672.2,664.2,665.8,668.2,670.3,671.6,666.4,666.7,671.8,672.4,663.8],"s":664.2},{"y":918.9,"x":[695.9,703.8,656.1,639.3,652.6,620.9,608.3,580.0,573.2,488.9,491.8,511.4,559.1,548.6,502.9,512.5,515.3,514.2,506.3,523.5,512.4,498.0,532.9,535.2,569.3,542.6,533.2,530.2,532.3,535.4,524.9,511.9,525.4,519.7,530.5,527.7,532.2,511.9,511.0,533.0,536.8,514.1,521.1,541.6,530.9,536.6,533.6,534.9,525.6,531.8,529.8],"s":529.8},{"y":957.5,"x":[703.8,656.1,560.6,610.6,618.6,611.7,608.3],"s":610.6}]};
  const root = document.getElementById('pipe'), view = root && root.querySelector('.pipe-view'), ctl = document.getElementById('pipeCtl');
  if (!root || !window.IntersectionObserver || !window.ResizeObserver) return;
  const FW = 2029, FH = 1096, still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // when each part appears: start (s), length (s), how
  const T = {
    a_head: [-1, .1], a_in: [-1, .1], a_fork: [.8, .5, 'right'], a_masks: [1.3, .5], a_room: [1.5, .5], a_ar1: [2.2, .3, 'right'], a_surf: [2.5, .6],
    a_ar2: [6, .25, 'right'], a_bot: [6.2, .5, 'pop'], a_ar3: [7.1, .3, 'right'], a_glass: [7.3, .5], a_water: [7.7, .5], a_card: [8.5, .6],
    a_ar4: [12.2, .4, 'right'], a_rend: [12.6, .5], a_gt: [13.5, .5], a_loop: [14.9, 1.7, 'loop'],
    ab: [19.1, .5, 'down'], b_head: [19.4, .5], b_bef: [21.1, .5], b_axes: [21.5, .6], b_dots: [22.3, .4], b_ticks: [23, 2.8, 'ticks'], b_stars: [25.9, .9, 'stars'], b_aft: [26.6, .6],
    bc: [30.6, .5, 'right'], c_head: [30.9, .5], c_mesh: [32.5, .6], c_call: [33.4, .5, 'right'], c_box: [33.8, .4], c_bef: [34.2, .8, 'down'], c_arr: [35.2, 1.1, 'down'], c_aft: [36.4, .8],
    co: [41, .5, 'right'], o_asset: [41.5, .6], o_ar: [42.5, .3, 'down'], o_views: [42.8, .6],
  };
  const PANEL = { A: [-1, .1], B: [19.4, .5], C: [30.9, .5] };
  const group = id => ({ ab: 'B', bc: 'C', co: 'O' })[id] || id[0].toUpperCase();
  // the steps of Back and Next: where each ends (it rests there with everything on show), and its stage
  const STEPS = [[5.6, 0], [11.6, 0], [18.5, 0], [29.5, 1], [40.2, 2], [45.5, 2], [47.3, 3]].map(([end, stage], i, a) => ({ end, stage, start: i ? a[i - 1][0] : 0 }));
  const END = 47.3, SPAN = [[0, 18.5], [18.5, 29.5], [29.5, 45.5]], GO = [0, 20.2, 31.7];   // GO: where a click on A, B, C starts
  // the camera: from, to (s), the part of the figure in view (x, y, width, height), the stage in focus (the others fade back)
  const ALL = [0, 0, FW, FH];
  const WIDE = [[0, 0, [-168, 0, 1000, 540], 'A'], [5.6, 6.8, [488, -28, 1100, 594], 'A'], [11.6, 12.8, [618, -118, 1420, 767], 'A'],
    [18.5, 19.7, ALL], [20.2, 21.4, [-127, 518, 1100, 594], 'B'], [29.5, 30.7, ALL], [31.7, 32.9, [652, 518, 1100, 594], 'C'], [40.2, 41.4, [830, 505, 1220, 659], 'O'], [45.5, 47.3, ALL]];
  const SLIM = [[0, 0, [0, 16, 676, 507], 'A'], [5.6, 6.8, [650, -20, 772, 579], 'A'], [11.6, 12.8, [1400, 40, 620, 465], 'A'], [14.7, 15.9, [618, -266, 1420, 1065], 'A'],
    [18.5, 19.7, ALL], [20.2, 21.4, [5, 505, 836, 627], 'B'], [29.5, 30.7, ALL], [31.7, 32.9, [826, 530, 752, 564], 'C'], [40.2, 41.4, [1345, 530, 740, 555], 'O'], [45.5, 47.3, ALL]];

  const clamp = v => Math.min(1, Math.max(0, v)), mix = (a, b, k) => a + (b - a) * k;
  const io = k => k < .5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2, out = k => 1 - (1 - k) ** 3;
  const ids = Object.keys(D.parts), G = 'ABCO';

  // the picture at time t as a list of numbers: camera (4), brightness of the stages (4), how far each frame and part is on show
  function at(t) {
    const cams = slim ? SLIM : WIDE; let c = null;
    for (const [t0, t1, box, focus] of cams) {
      const v = [...box, ...[...G].map(g => !focus || focus === g ? 1 : .13)];
      if (!c) c = v; else if (t > t0) { const k = io(clamp((t - t0) / (t1 - t0))); c = c.map((x, i) => mix(x, v[i], k)); }
    }
    const r = ([t0, d]) => clamp((t - t0) / d);
    return [...c, ...['A', 'B', 'C'].map(p => r(PANEL[p])), ...ids.map(id => r(T[id]))];
  }

  let slim = false, W = 0, H = 0, dpr = 1, art = null, t = still ? END : 0, stopAt = END, playing = !still, near = false, seen = false;
  let from = null, fromT = 0, shown = null, last = 0, raf = 0;
  const cv = document.createElement('canvas'), g = cv.getContext('2d');
  cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', view.querySelector('img').alt); view.append(cv);
  const theme = () => document.documentElement.dataset.theme === 'dark' ? 'night' : 'day';

  function draw(v) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    const s = Math.min(W / v[2], H / v[3]) * dpr;
    g.setTransform(s, 0, 0, s, cv.width / 2 - (v[0] + v[2] / 2) * s, cv.height / 2 - (v[1] + v[3] / 2) * s);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    const dim = { A: v[4], B: v[5], C: v[6], O: v[7] };
    ['A', 'B', 'C'].forEach((p, i) => {
      const [x, y, w, h] = D.panels[p], r = D.r; g.globalAlpha = v[8 + i] * dim[p]; if (!g.globalAlpha) return;
      g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
      g.lineWidth = D.line; g.strokeStyle = D.frame[theme()]; g.stroke();
    });
    ids.forEach((id, i) => {
      const k = v[11 + i]; if (k <= 0) return;
      const [sx, sy, sw, sh, x0, y] = D.parts[id], w = sw / 2, h = sh / 2, a = dim[group(id)], how = T[id][2];
      const x = id === 'a_head' ? Math.min(Math.max(x0, v[0] + 30), D.panels.A[0] + D.panels.A[2] - w - 16) : x0;   // the title of A stays in view as the camera moves along it
      // a piece of the part: x, y, width, height inside it, in figure pixels
      const piece = (px, py, pw, ph) => { if (pw > 0 && ph > 0) g.drawImage(art, sx + px * 2, sy + py * 2, pw * 2, ph * 2, x + px, y + py, pw, ph); };
      g.globalAlpha = a;
      if (k >= 1) piece(0, 0, w, h);
      else if (how === 'right') piece(0, 0, w * k, h);
      else if (how === 'down') piece(0, 0, w, h * io(k));
      else if (how === 'pop') {
        const z = 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2; g.globalAlpha = a * clamp(k * 3);
        g.save(); g.translate(x + w / 2, y + h / 2); g.scale(z, z); g.translate(-x - w / 2, -y - h / 2); piece(0, 0, w, h); g.restore();
      } else if (how === 'loop') {      // along the arrow: down on the right, back to the left, up to the agent
        const e = 20, b = 170, d = clamp(k / .1), l = clamp((k - .1) / .75), u = clamp((k - .85) / .15);
        piece(w - e, 0, e, mix(125, h, d)); const q = (w - 2 * e) * l; piece(w - e - q, 0, q, h); piece(0, mix(h, 0, u), e, h * u);
      } else if (how === 'ticks') {     // the candidates one by one, the newest of each row marked
        g.save(); g.beginPath(); const now = [];
        D.rows.forEach(r => { const n = Math.ceil(r.x.length * k); for (let j = 0; j < n; j++) g.rect(r.x[j] - 1.2, r.y - 8, 2.4, 16); now.push([r.x[n - 1], r.y]); });
        g.clip(); piece(0, 0, w, h); g.restore();
        g.fillStyle = theme() === 'night' ? '#E07B39' : '#C06014'; now.forEach(([nx, ny]) => g.fillRect(nx - 1.4, ny - 11, 2.8, 22));
      } else if (how === 'stars') {
        D.rows.forEach((r, j) => {
          const q = clamp(k * 2.2 - j * .2), z = q * (1 + 1.6 * q * (1 - q)); if (!q) return;
          g.save(); g.translate(r.s, r.y); g.scale(z, z); g.translate(-r.s, -r.y); piece(r.s - 14 - x, r.y - 14 - y, 28, 28); g.restore();
        });
      } else { const e = out(k); g.globalAlpha = a * e; g.save(); g.translate(0, 12 * (1 - e)); piece(0, 0, w, h); g.restore(); }
    });
    g.globalAlpha = 1;
    // close up, what runs out of the picture fades at the left and right edge
    const e = clamp((FW / v[2] - 1) * 3) * .035 * cv.width;
    if (e > 1) {
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-in'; const m = g.createLinearGradient(0, 0, cv.width, 0), q = e / cv.width;
      m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(q, '#000'); m.addColorStop(1 - q, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = m; g.fillRect(0, 0, cv.width, cv.height); g.globalCompositeOperation = 'source-over';
    }
  }

  const btn = n => ctl.querySelector(`[data-pipe="${n}"]`), bars = [], stages = [...root.querySelectorAll('.stage')];
  let ui = '';
  function sync() {
    const i = STEPS.findIndex(s => t < s.end + 1e-6), end = t >= END - 1e-6, st = end ? 3 : STEPS[i].stage, first = i === 0 && t < 1, key = [st, playing, end, first].join();
    SPAN.forEach(([a, b], j) => { bars[j].style.transform = `scaleX(${clamp((t - a) / (b - a)).toFixed(4)})`; });
    if (key === ui) return; ui = key;
    stages.forEach((s, j) => { s.classList.toggle('now', st === j); s.classList.toggle('off', st < 3 && st !== j); });
    const p = btn('play'), n = playing ? 'Pause' : end ? 'Replay' : 'Play';
    p.dataset.is = n.toLowerCase(); p.querySelector('span').textContent = n;
    btn('back').disabled = first; btn('next').disabled = end; btn('all').classList.toggle('on', end); btn('all').setAttribute('aria-pressed', end);
  }
  function paint(now) {
    if (!art || !W) return;
    let v = at(t);
    if (from) { const k = clamp((now - fromT) / 650), e = io(k); v = v.map((x, i) => mix(from[i], x, e)); if (k >= 1) from = null; }
    shown = v;
    // at rest on the whole figure the page shows the figure itself, which opens full size with a click
    const img = [...view.querySelectorAll('img')].find(m => m.getClientRects().length), rest = t >= END && !from && !!img && img.complete && img.naturalWidth > 0;
    root.classList.toggle('whole', rest); if (!rest) draw(v);
  }
  function frame(now) {
    raf = 0; const dt = Math.min(.1, Math.max(0, (now - last) / 1000)); last = now;
    if (playing && seen && art) { t = Math.min(stopAt, t + dt); if (t >= stopAt) playing = false; }
    paint(now); sync();
    if (art && ((playing && seen) || from)) raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  function seek(to, run, stop) {           // glide from what is on screen to the picture at that time
    if (shown && !still && Math.abs(to - t) > 1e-3) { from = shown; fromT = performance.now(); }
    t = to; playing = run; stopAt = stop; sync(); wake();
  }
  const cur = () => { const i = STEPS.findIndex(s => t < s.end - 1e-6); return i < 0 ? STEPS.length : i; };   // the step that is under way
  const act = {
    play() { if (playing) { playing = false; sync(); wake(); } else if (t >= END) seek(0, true, END); else { playing = true; stopAt = END; sync(); wake(); } },
    next() {                               // from a rest: the next step; in the middle of one: on to the one after it
      let i = cur(); if (i >= STEPS.length) return; if (t - STEPS[i].start > .05) i++;
      if (i >= STEPS.length) seek(END, false, END); else if (still) seek(STEPS[i].end, false, END); else seek(STEPS[i].start, true, STEPS[i].end);
    },
    back() { const i = cur(), mid = i < STEPS.length && t - STEPS[i].start > .05; const j = mid ? i - 1 : i - 2; if (j < 0) seek(0, false, END); else seek(STEPS[j].end, false, END); },
    all() { seek(END, false, END); },
  };
  ctl.addEventListener('click', e => { const b = e.target.closest('[data-pipe]'); if (b) act[b.dataset.pipe](); });
  cv.addEventListener('click', () => act.play());
  root.addEventListener('keydown', e => { const f = { ArrowRight: 'next', ArrowLeft: 'back' }[e.key]; if (f && !e.altKey && !e.metaKey && !e.ctrlKey) { e.preventDefault(); act[f](); } });
  stages.forEach((s, j) => {               // each text gets a line that fills while its stage plays, and its title opens the stage
    const bar = document.createElement('i'), fill = document.createElement('b'), h = s.querySelector('h3'), b = document.createElement('button');
    bar.className = 'stage-bar'; bar.append(fill); s.prepend(bar); bars.push(fill); b.type = 'button'; b.append(...h.childNodes); h.append(b);
    s.addEventListener('click', () => { if (String(getSelection())) return; if (still) seek(SPAN[j][1], false, END); else seek(GO[j], true, SPAN[j][1]); });
  });

  function size() {
    slim = root.clientWidth < 600; root.classList.toggle('slim', slim);
    W = view.clientWidth; H = view.clientHeight; dpr = Math.min(2.5, Math.max(1, devicePixelRatio || 1));
    const w = Math.round(W * dpr), h = Math.round(H * dpr); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } from = null; if (art) paint(performance.now());
  }
  const loaded = {};
  function load() {                        // the packed layers of the theme on show
    const n = theme(), im = loaded[n] || (loaded[n] = Object.assign(new Image(), { src: root.dataset[n] }));
    im.decode().then(() => { if (theme() === n) { art = im; paint(performance.now()); wake(); } }, () => { if (!art) { root.classList.remove('live'); ctl.hidden = true; cv.remove(); } });
  }
  root.classList.add('live'); ctl.hidden = false; size(); sync();
  new ResizeObserver(size).observe(view);
  new MutationObserver(() => { if (near) load(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { near = true; o.disconnect(); load(); } }, { rootMargin: '1500px 0px' }).observe(view);
  // it runs only while at least half of it is on screen, so nothing is missed
  new IntersectionObserver(es => { const r = es[es.length - 1].intersectionRatio; seen = r >= (seen ? .3 : .55); if (seen) wake(); }, { threshold: [0, .3, .55, 1] }).observe(view);
})();
