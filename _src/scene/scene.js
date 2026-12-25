/* Линия Namedin: жгут кабелей, который идёт через всю главную страницу.

   Путь задают невидимые метки .wp в разметке (координаты — в их стилях), поэтому линия
   сама подстраивается под высоту блоков и под телефон. Мерка сцены — пиксели страницы,
   камера едет вместе с прокруткой. По линии скользит стеклянное облачко ответа.

   Холст лежит на самой странице, а не висит поверх экрана: телефон прокручивает его вместе
   с текстом, поэтому линия не дрожит, даже если скрипт отстал на несколько кадров. Холст выше
   экрана и сдвинут по ходу прокрутки, чтобы запаса хватало и на резкий свайп.

   Блок с data-fan раскрывает жгут. Сначала линия идёт насквозь целой, а пока человек листает,
   провода раздвигаются, и между ними проявляется блок: каждый провод приходит в свою строку
   (data-port), строка загорается классом lit. Степень раскрытия (0–1) — переменная --open блока.
   На широком экране провода входят сбоку (data-fan="right" — справа налево), на телефоне сверху. */

import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CubicBezierCurve3, DirectionalLight, EquirectangularReflectionMapping, ExtrudeGeometry,
  Group, Mesh, MeshPhysicalMaterial, NoToneMapping, PerspectiveCamera, Scene, Shape, Vector3, WebGLRenderer,
} from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

const FOV = 24;
const STEP = 9;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (v) => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); };

const css = getComputedStyle(document.documentElement);
const color = (name) => css.getPropertyValue(name).trim();

function bubble() {
  const w = 1.12, h = 0.86, r = 0.6, s = new Shape();
  s.moveTo(-w + r, h); s.lineTo(w - r, h);
  s.bezierCurveTo(w - r * 0.4, h, w, h - r * 0.4, w, h - r); s.lineTo(w, -h + r);
  s.bezierCurveTo(w, -h + r * 0.4, w - r * 0.4, -h, w - r, -h); s.lineTo(-w * 0.28, -h);
  s.bezierCurveTo(-w * 0.42, -h, -w * 0.6, -h - 0.4, -w * 0.84, -h - 0.42);
  s.bezierCurveTo(-w * 0.94, -h - 0.42, -w * 0.86, -h - 0.22, -w * 0.85, -h + 0.08);
  s.bezierCurveTo(-w, -h + 0.22, -w, -h + r * 0.7, -w, -h + r); s.lineTo(-w, h - r);
  s.bezierCurveTo(-w, h - r * 0.4, -w + r * 0.4, h, -w + r, h);
  const g = new ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.28, bevelOffset: -0.24, bevelSegments: 18, curveSegments: 36 });
  g.center();
  return g;
}

const ZERO = new Vector3();

/** Сглаживает путь: повороты становятся широкими дугами без изломов, концы остаются на месте. */
function soften(points, reach) {
  let list = points;
  for (let pass = 0; pass < 3; pass += 1) {
    const sums = [new Vector3()];
    list.forEach((q, i) => sums.push(sums[i].clone().add(q)));
    list = list.map((q, i) => {
      const w = Math.min(reach, i, list.length - 1 - i);
      return sums[i + w + 1].clone().sub(sums[i - w]).divideScalar(2 * w + 1);
    });
  }
  return list;
}

/** Путь жгута: обычные участки и «веера», где у каждого провода своя дорога. */
function route(items, wave, cables, radius, small, W, H) {
  const up = new Vector3(0, 0, 1), mid = (cables - 1) / 2;
  const lanes = Array.from({ length: cables }, () => []), shift = Array.from({ length: cables }, () => []);
  const path = [], S = [], reach = [], keep = [], fans = [], which = [], middle = [];
  let s = 0, low = 0, deep = 0, marks = [], tail = null;

  // tight — где провода стоят, пока веер закрыт; по этой разнице их и раздвигает прокрутка.
  const ring = (points, step, y, tight, floor = y) => {
    if (path.length) s += step;
    S.push(s); low = Math.max(low, y); reach.push(low); deep = Math.max(deep, floor); keep.push(deep); middle.push(ZERO);
    const c = new Vector3();
    points.forEach((q, i) => { lanes[i].push(q); shift[i].push(tight ? tight[i].clone().sub(q) : ZERO); c.addScaledVector(q, 1 / cables); });
    which.push(tight ? fans.length - 1 : 0);
    path.push(c);
  };
  // Поперечная раскладка проводов; у веера лента ложится плоско, чтобы провода не путались.
  const spread = (p, t, at, flat) => {
    const side = new Vector3().crossVectors(up, t).normalize();
    const twist = (Math.sin(at / 330 + 0.4) * 1.02 + Math.sin(at / 890) * 0.25) * flat, width = 2.12 + 0.16 * Math.sin(at / 610 + 1);
    return Array.from({ length: cables }, (_, i) => {
      const o = (i - mid) * radius * width;
      return p.clone().addScaledVector(side, Math.cos(twist) * o).addScaledVector(up, Math.sin(twist) * o);
    });
  };
  const run = (fanAhead) => {
    if (marks.length < 2) { marks = []; return; }
    const curve = new CatmullRomCurve3(marks, false, 'centripetal');
    curve.arcLengthDivisions = 1500;
    const length = curve.getLength(), n = Math.max(2, Math.round(length / STEP)), pts = soften(curve.getSpacedPoints(n), Math.round(150 / STEP)), t = new Vector3();
    for (let k = tail ? 1 : 0; k <= n; k += 1) {
      t.subVectors(pts[Math.min(n, k + 1)], pts[Math.max(0, k - 1)]).normalize();
      const at = (k / n) * length, flat = smooth(Math.min(tail ? at / 420 : 1, fanAhead ? (length - at) / 420 : 1));
      ring(spread(pts[k], t, s, flat), length / n, -pts[k].y);
    }
    marks = [];
  };

  for (const item of items) {
    if (item.p) { marks.push(item.p); continue; }
    // Первый веер — сама волна первого экрана: она не уходит за край, а едет вниз и раздвигается.
    const { box, rows, dir } = item, count = rows.length, first = !fans.length && wave.length > 1, vert = small && !first, G = small ? 100 : 215;
    const lead = vert ? 40 : Math.max(240, first ? W / 2 - (Math.max(-box.l, box.r) + G) + 200 : 0);
    if (first && small) rows.forEach((row, i) => { row.y = box.t + ((box.b - box.t) * (i + 0.7)) / (count + 0.4); });
    const flow = vert ? new Vector3(0, -1, 0) : new Vector3(dir, 0, 0), cx = (box.l + box.r) / 2, cy = (box.t + box.b) / 2;
    const gate = vert ? new Vector3(cx, -box.t + G, 0) : new Vector3(dir > 0 ? box.l - G : box.r + G, -cy, 0);
    const exit = vert ? new Vector3(cx, -box.b - G, 0) : new Vector3(dir > 0 ? box.r + G : box.l - G, -cy, 0);
    marks.push(gate.clone().addScaledVector(flow, -lead), gate);
    run(true);
    // Провод сверху идёт в верхнюю строку, снизу — в нижнюю: никто никого не пересекает.
    const from = lanes.map((l) => l[l.length - 1]);
    const order = from.map((_, i) => i).sort((m, n) => (vert ? from[m].x - from[n].x : from[n].y - from[m].y));
    const rank = []; order.forEach((lane, r) => { rank[lane] = r; });
    const row = rank.map((r) => Math.min(count - 1, Math.floor((r * count) / cables)));
    const inRow = rank.map((r, i) => { const same = rank.filter((_, k) => row[k] === row[i]).sort((x, y) => x - y); return same.indexOf(r) - (same.length - 1) / 2; });
    const enter = [], leave = [];
    for (let i = 0; i < cables; i += 1) {
      const off = inRow[i] * radius * 2.15;
      if (vert) {
        const x = box.l + 26 + ((box.r - box.l - 52) * rank[i]) / (cables - 1);
        enter.push(new Vector3(x, -box.t, 0)); leave.push(new Vector3(x, -box.b, 0));
      } else {
        const y = -rows[row[i]].y - off;
        enter.push(new Vector3(dir > 0 ? box.l : box.r, y, 0)); leave.push(new Vector3(dir > 0 ? box.r : box.l, y, 0));
      }
    }
    const to = spread(exit, flow, 0, 0), bend = G * 0.62;
    const bezier = (p0, p3, k) => new CubicBezierCurve3(p0, p0.clone().addScaledVector(flow, bend), p3.clone().addScaledVector(flow, -bend), p3).getPoint(k);
    const n = small ? 26 : 44, m = 24, inner = vert ? box.b - box.t : box.r - box.l, whole = inner + 2 * G;
    // Закрытый веер: провод идёт прямо, сохраняя своё место в ленте.
    const straight = (q, i) => {
      const f = clamp((vert ? gate.y - q.y : (q.x - gate.x) * dir) / whole, 0, 1);
      return vert ? new Vector3(from[i].x + (to[i].x - from[i].x) * f, q.y, q.z) : new Vector3(q.x, from[i].y + (to[i].y - from[i].y) * f, q.z);
    };
    const start = box.t - H * 0.86, end = Math.min(box.t - H * 0.2, (box.t + box.b) / 2 - H * 0.52);
    // Переход по ссылке ставит начало раздела к верху экрана: к этому месту блок уже раскрыт.
    const land = item.el.closest('section').getBoundingClientRect().top + scrollY, full = Math.max(end, start + H * 0.42);
    const until = land > H * 0.5 ? Math.min(full, land) : full;
    fans.push({ el: item.el, first, rows: rows.map((r) => r.el), start: first ? 0 : Math.min(start, until - H * 0.36), end: first ? Math.max(end, H * 0.4) : until, open: 0 });
    const add = (pts, step, k) => ring(pts, step, first ? 0 : box.t + k * H * 0.04, pts.map(straight), box.b);
    for (let k = 1; k <= n; k += 1) add(from.map((q, i) => bezier(q, enter[i], k / n)), (G * 1.15) / n, k / n);
    for (let k = 1; k <= m; k += 1) add(enter.map((q, i) => q.clone().lerp(leave[i], k / m)), inner / m, 1 + k / m);
    for (let k = 1; k <= n; k += 1) add(leave.map((q, i) => bezier(q, to[i], k / n)), (G * 1.15) / n, 2 + k / n);
    marks = [exit.clone(), exit.clone().addScaledVector(flow, lead)];
    tail = exit;
    if (first) {
      run(false);
      const curve = new CatmullRomCurve3(wave, false, 'centripetal'), x0 = gate.x - lead * dir, x1 = exit.x + lead * dir;
      path.forEach((c, k) => {
        const u = clamp((c.x - x0) / (x1 - x0), 0, 1), at = curve.getPointAt(u);
        const tight = spread(at, curve.getTangentAt(u), u * curve.getLength(), 1);
        lanes.forEach((l, q) => { shift[q][k] = tight[q].sub(l[k]); });
        middle[k] = at.sub(c); which[k] = 0; reach[k] = 0; keep[k] = box.b;
      });
      low = 0; deep = box.b; marks = [exit.clone().addScaledVector(flow, lead)]; tail = marks[0];
    }
  }
  run(false);
  return { path, S, reach, keep, middle, fans, which, lanes, shift };
}

/** Жгут одной сеткой. Грани идут отрезок за отрезком, поэтому рисуем только видимую часть пути. */
function rope({ path, S, lanes, shift, which }, radius, around) {
  const rings = path.length, cables = lanes.length, perRing = cables * (around + 1);
  const pos = new Float32Array(rings * perRing * 3), nor = new Float32Array(rings * perRing * 3), col = new Float32Array(rings * perRing * 3);
  const run = new Float32Array(rings * perRing * 2), move = new Float32Array(rings * perRing * 4), index = new Uint32Array((rings - 1) * cables * around * 6);
  const base = new Color('#17191c'), alt = new Color(color('--accent')), up = new Vector3(0, 0, 1);
  const t = new Vector3(), n = new Vector3(), b = new Vector3(), v = new Vector3();
  let o = 0, q = 0;
  for (let k = 0; k < rings; k += 1) {
    for (let i = 0; i < cables; i += 1) {
      const lane = lanes[i], c = i % 7 === 2 || i % 7 === 3 ? alt : base;
      t.subVectors(lane[Math.min(rings - 1, k + 1)], lane[Math.max(0, k - 1)]).normalize();
      n.crossVectors(up, t).normalize(); b.crossVectors(t, n);
      for (let j = 0; j <= around; j += 1, o += 1) {
        const g = (j / around) * Math.PI * 2;
        v.copy(n).multiplyScalar(Math.cos(g)).addScaledVector(b, Math.sin(g));
        nor.set([v.x, v.y, v.z], o * 3);
        pos.set([lane[k].x + v.x * radius, lane[k].y + v.y * radius, lane[k].z + v.z * radius], o * 3);
        col.set([c.r, c.g, c.b], o * 3);
        run.set([S[k], (i * 0.618) % 1], o * 2);
        const d = shift[i][k];
        move.set([d.x, d.y, d.z, which[k]], o * 4);
      }
      if (k < rings - 1) {
        const at = k * perRing + i * (around + 1);
        for (let j = 0; j < around; j += 1) {
          const x = at + j, y = x + perRing;
          index.set([x, x + 1, y, y, x + 1, y + 1], q); q += 6;
        }
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(nor, 3));
  g.setAttribute('color', new BufferAttribute(col, 3));
  g.setAttribute('aRun', new BufferAttribute(run, 2));
  g.setAttribute('aMove', new BufferAttribute(move, 4));
  g.setIndex(new BufferAttribute(index, 1));
  g.userData.perSegment = cables * around * 6;
  return g;
}

function ropeMaterial() {
  const uniforms = { uTravel: { value: 0 }, uHead: { value: 0 }, uOpen: { value: new Float32Array(8) } };
  const material = new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.2, side: 2 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aRun;\nattribute vec4 aMove;\nuniform float uOpen[8];\nvarying vec2 vRun;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRun = aRun;\ntransformed += aMove.xyz * (1.0 - uOpen[int(aMove.w + 0.5)]);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vRun;\nuniform float uTravel;\nuniform float uHead;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vRun.x > uHead - vRun.y * 46.0) discard;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        // Мягкий импульс: плавно разгорается и так же плавно гаснет.
        float run = fract(vRun.x / 1150.0 - uTravel * (0.55 + vRun.y * 0.35) - vRun.y * 3.7);
        float signal = smoothstep(0.80, 0.955, run) * (1.0 - smoothstep(0.955, 1.0, run));
        signal *= signal;
        // Бока темнее середины: каждый кабель читается круглым и отделён от соседа.
        diffuseColor.rgb *= mix(0.34, 1.0, smoothstep(0.0, 0.85, abs(normalize(vNormal).z)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), signal);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(signal * 0.5);');
  };
  return { material, uniforms };
}

async function start(host, main) {
  const small = () => innerWidth < 860;
  // «Уменьшение движения»: линии живые, но спокойные — без рывков за прокруткой и мышью.
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Мало памяти: та же сцена с меньшей чёткостью.
  const lite = (navigator.deviceMemory || 8) <= 2;
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = NoToneMapping;
  renderer.setClearColor(color('--bg'));
  let dpr = Math.min(devicePixelRatio || 1, lite ? 1.25 : 2);
  const scene = new Scene(), camera = new PerspectiveCamera(FOV, 1, 1, 10000);
  const env = await new HDRLoader().loadAsync('/assets/studio.hdr');
  env.mapping = EquirectangularReflectionMapping;
  scene.environment = env; scene.environmentIntensity = 0.8;
  const sun = new DirectionalLight(0xffffff, 1.6);
  sun.position.set(-4, 6, 6);
  scene.add(sun);
  const wire = ropeMaterial(), line = new Mesh(new BufferGeometry(), wire.material);
  line.frustumCulled = false;
  const glass = new Group();
  glass.add(new Mesh(bubble(), new MeshPhysicalMaterial({
    transmission: 1, thickness: 0.8, ior: 1.36, dispersion: 5, roughness: 0.015, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.3,
  })));
  scene.add(line, glass);

  const hero = main.querySelector('.hero');
  // Высота экрана без учёта панелей браузера: они прячутся при прокрутке и не должны менять холст.
  const view = document.createElement('i');
  view.className = 'scene-view'; host.append(view);
  let W = 0, H = 0, C = 0, spare = 0, tall = 0, way = null, home = 0;
  function build() {
    performance.mark('line-start');
    const y0 = scrollY, slim = small(), items = [], wave = [], before = way?.fans;
    main.querySelectorAll('[data-fan]').forEach((el) => el.style.setProperty('--open', 1));
    let stop = null;
    main.querySelectorAll('.wp,[data-fan]').forEach((el) => {
      const st = getComputedStyle(el), r = el.getBoundingClientRect();
      if (st.display === 'none') return;
      if (el.hasAttribute('data-fan')) {
        const rows = [...el.querySelectorAll('[data-port]')].map((e) => { const q = e.getBoundingClientRect(); return { el: e, y: q.top + q.height / 2 + y0 }; });
        items.push({ el, box: { l: r.left - W / 2, r: r.right - W / 2, t: r.top + y0, b: r.bottom + y0 }, rows, dir: el.dataset.fan === 'right' ? -1 : 1 });
        return;
      }
      const p = new Vector3(r.left - W / 2, -(r.top + y0), parseFloat(st.getPropertyValue('--z')) || 0);
      if (el.hasAttribute('data-glass')) stop = p;
      (el.closest('.hero') ? wave : items).push(el.closest('.hero') ? p : { p });
    });
    const radius = slim ? 2.3 : clamp(W * 0.0027, 2.8, 4.6);
    way = route(items, wave, slim ? 13 : 18, radius, slim, W, H);
    way.fans.forEach((f, i) => { f.open = before?.[i]?.open ?? 0; f.el.style.setProperty('--open', f.open); });
    const away = (i) => way.path[i].clone().add(way.middle[i]).distanceTo(stop);
    home = stop ? way.path.reduce((best, _, i) => (away(i) < away(best) ? i : best), 0) : 0;
    line.geometry.dispose();
    line.geometry = rope(way, radius, slim ? 8 : 10);
    tall = document.documentElement.scrollHeight;
    performance.measure('line', 'line-start');
  }
  function layout() {
    W = host.clientWidth; H = view.clientHeight;
    spare = Math.round(H * (small() ? 0.36 : 0.22)); C = H + spare * 2;
    renderer.setPixelRatio(dpr); renderer.setSize(W, C);
    const distance = H / 2 / Math.tan((FOV * Math.PI) / 360);
    camera.aspect = W / H; camera.position.z = distance; camera.near = distance / 20; camera.far = distance * 3;
    camera.updateProjectionMatrix();
    build();
  }
  const find = (list, v) => { let a = 0, b = list.length - 1; while (a < b) { const m = (a + b) >> 1; if (list[m] < v) a = m + 1; else b = m; } return a; };
  const indexAt = (y) => find(way.reach, y);

  const mouse = { x: 0, y: 0 };
  addEventListener('pointermove', (e) => { if (!calm && e.pointerType !== 'touch') { mouse.x = e.clientX / innerWidth - 0.5; mouse.y = e.clientY / innerHeight - 0.5; } }, { passive: true });
  let boost = 0, rush = 1, travel = 0, head = 0, ride = -1, time = 0, prev = 0, shown = false, slow = 0, frames = 0, last = scrollY, pace = 0, raf = 0;
  addEventListener('namedin:flow', () => { boost = 2.6; });

  function frame(now) {
    raf = 0;
    const dt = Math.min((now - prev) / 1000 || 0.016, 0.05), y = scrollY;
    // Слабое устройство: снижаем чёткость, чтобы прокрутка не тормозила.
    if (prev && time > 2.5) {
      frames += 1; slow += now - prev;
      if (frames === 50) { if (slow / frames > 36 && dpr > 1) { dpr = Math.max(1, dpr * 0.8); renderer.setPixelRatio(dpr); renderer.setSize(W, C); } frames = 0; slow = 0; }
    }
    prev = now; time += dt; boost = Math.max(0, boost - dt);
    pace += (clamp((y - last) / dt, -9000, 9000) - pace) * (1 - Math.exp(-dt * 14)); last = y;
    if (calm) rush = 0.6; else rush += ((boost > 0 ? 6 : 1 + Math.min(1, Math.abs(pace) / 3000)) - rush) * (1 - Math.exp(-dt * 3));
    travel += dt * 0.2 * rush;

    // Верх холста на странице: запас сверху и снизу, при движении большая часть — впереди.
    const top = Math.round(clamp(y - spare + clamp(pace * 0.09, -spare, spare), 0, Math.max(0, tall - C)));
    const bottom = y + innerHeight > tall - 8, goal = bottom ? way.S[way.S.length - 1] + 600 : way.S[indexAt(top + C)];
    // На первом экране линия рисуется на глазах; дальше она всегда готова ещё до того, как её увидят.
    if (y > H * 0.25) head = Math.max(head, goal);
    if (calm) head = Math.max(head, goal);
    if (goal > head) head = Math.min(goal, head + Math.max(1100, (goal - head) * 2.2) * dt);
    wire.uniforms.uTravel.value = travel; wire.uniforms.uHead.value = head;
    way.fans.forEach((f, i) => {
      const want = bottom || (calm && !f.first) ? 1 : smooth((y - f.start) / (f.end - f.start));
      // Два шага сглаживания: раскрытие и начинается, и заканчивается без толчка.
      // Чем резче свайп, тем оно быстрее, чтобы блок не остался пустым местом.
      const ease = 1 - Math.exp(-dt * (13 + Math.min(27, Math.abs(pace) / 160)));
      f.aim = (f.aim ?? f.open) + (want - (f.aim ?? f.open)) * ease;
      f.open += (f.aim - f.open) * ease;
      if (Math.abs(want - f.open) < 0.002 && Math.abs(want - f.aim) < 0.002) f.open = f.aim = want;
      wire.uniforms.uOpen.value[i] = f.open;
      if (f.open === f.set) return;
      f.set = f.open; f.el.style.setProperty('--open', f.open.toFixed(3));
      if (f.first) hero.style.setProperty('--gone', f.open.toFixed(3));
      f.rows.forEach((el, r) => el.classList.toggle('lit', f.open > 0.5 + (0.45 * r) / f.rows.length));
    });
    const path = way.path, from = Math.max(0, find(way.keep, top - 260) - 60), to = Math.min(path.length - 1, find(way.S, head) + 1);
    line.geometry.setDrawRange(from * line.geometry.userData.perSegment, Math.max(0, to - from) * line.geometry.userData.perSegment);


    // Облачко держится на волне первого экрана, а при прокрутке скользит по линии вместе с вами.
    const lead = way.fans[0]?.open ?? 1, want = lead < 0.97 ? home : Math.max(home, indexAt(y + H * 0.5));
    if (ride < 0) ride = want;
    ride += (want - ride) * (1 - Math.exp(-dt * 3));
    const i = clamp(Math.floor(ride), 0, path.length - 2), p = path[i], next = path[i + 1], f = clamp(ride - i, 0, 1);
    const born = smooth((time - 0.9) / 1.2), size = clamp(W * 0.062, 46, 96);
    const held = way.middle[i], shut = 1 - lead;
    glass.position.set(held.x * shut + p.x + (next.x - p.x) * f + mouse.x * 26, held.y * shut + p.y + (next.y - p.y) * f - mouse.y * 20 + Math.sin(time * 0.9) * 7, held.z * shut + p.z + 95);
    glass.rotation.set(mouse.y * 0.5 + Math.sin(time * 0.43) * 0.12, mouse.x * 0.9 + Math.sin(time * 0.5) * 0.26, Math.sin(time * 0.37) * 0.07);
    glass.scale.setScalar(Math.max(0.01, size * born));

    camera.position.x = mouse.x * 30; camera.position.y = -(y + H / 2);
    // Камера смотрит на экран, а рисуем и запас вокруг него: перспектива от запаса не меняется.
    camera.setViewOffset(W, H, 0, top - y, W, C);
    renderer.domElement.style.transform = `translate3d(0,${top}px,0)`;
    renderer.render(scene, camera);
    if (!shown) { shown = true; host.append(renderer.domElement); document.documentElement.classList.add('live'); }
    if (!document.hidden) raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!raf && !document.hidden) { prev = 0; raf = requestAnimationFrame(frame); } };
  await document.fonts.ready;
  layout();
  // Шейдеры готовим до показа, чтобы первый скролл не споткнулся.
  // На части телефонов ответ о готовности не приходит: дольше трёх секунд не ждём.
  await Promise.race([renderer.compileAsync(scene, camera).catch(() => {}), new Promise((ok) => setTimeout(ok, 3000))]);
  wake();
  document.addEventListener('visibilitychange', wake);
  let timer = 0;
  // Поворот телефона меняет и окно, и высоту страницы. Решение одно на оба события,
  // иначе перестройка линии отменяла бы пересчёт размеров холста.
  const refit = () => {
    if (host.clientWidth !== W || Math.abs(view.clientHeight - H) > 120) layout();
    else if (Math.abs(document.documentElement.scrollHeight - tall) > 2) build();
  };
  const later = () => { clearTimeout(timer); timer = setTimeout(refit, 140); };
  new ResizeObserver(later).observe(view);
  // Раскрытый вопрос меняет высоту страницы: линия перестраивается под новое место блоков.
  new ResizeObserver(later).observe(main);
  // Телефон забрал память у 3D: показываем плоскую линию, а когда вернул — снова объёмную.
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); cancelAnimationFrame(raf); raf = 1; shown = false;
    document.documentElement.classList.remove('live'); renderer.domElement.remove();
    dispatchEvent(new Event('namedin:flat'));
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => { raf = 0; layout(); wake(); });
}

export const ready = start(document.getElementById('scene'), document.querySelector('main'));
