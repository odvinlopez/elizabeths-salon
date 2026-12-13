import * as THREE from './vendor/three.module.js';

import { SERVICES } from './data.js';

const PROJECTS = SERVICES.map((s) => ({ name: s.name, src: `assets/covers/${s.icon}.jpg` }));
const N = PROJECTS.length;
const COLS = 4, ROWS = 3;
const TILE_W = 1.5, TILE_H = 1.25, TILE_D = 0.065, GAP = 0.024;
const FOV = 38;
const AUTOPLAY_MS = 4200;

const wrap = (i) => ((i % N) + N) % N;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const pad = (n) => String(n).padStart(2, '0');

// Muelle críticamente amortiguado analítico.
function spring(x, v, target, omega, dt) {
  const offset = x - target;
  const decay = Math.exp(-omega * dt);
  const impulse = (v + omega * offset) * dt;
  return [target + (offset + impulse) * decay, (v - omega * impulse) * decay];
}

const stage = document.getElementById('stage');
const fallbackImg = document.getElementById('fallback');
const nameEl = document.getElementById('name');
const countEl = document.getElementById('count');
const prevBtn = document.getElementById('prev');
const nextBtn = document.getElementById('next');
const playBtn = document.getElementById('play');

const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
let reduced = reducedQuery.matches;

// ---- Estado ----
let phase = 0, target = 0, phaseVel = 0;
let dragging = false, pointerDown = false, dragStart = 0, downX = 0, downY = 0, pointerId = null;
let lastInput = -Infinity, snapped = true;
let lastInteraction = performance.now();
let playing = !reduced;
let visible = false, pageVisible = !document.hidden;
let shownIndex = -1;

// ---- Etiquetas y controles ----
function updateLabel() {
  const i = wrap(Math.round(phase));
  if (i === shownIndex) return;
  shownIndex = i;
  nameEl.textContent = PROJECTS[i].name;
  countEl.textContent = `${pad(i + 1)} / ${pad(N)}`;
  if (!gl) { fallbackImg.src = PROJECTS[i].src; fallbackImg.alt = PROJECTS[i].name; }
}

function setPlaying(p) {
  playing = p;
  playBtn.dataset.paused = String(!p);
  playBtn.setAttribute('aria-label', p ? 'Pausar' : 'Reproducir');
}

function markInput() {
  lastInteraction = performance.now();
}

function go(step) {
  markInput();
  target = Math.round(target) + step;
  snapped = true;
  if (reduced || !gl) jump();
  wake();
}

function goHome() {
  markInput();
  const r = Math.round(target);
  target = r - wrap(r);
  snapped = true;
  if (reduced || !gl) jump();
  wake();
}

function jump() {
  target = Math.round(target);
  phase = target;
  phaseVel = 0;
  updateLabel();
  render();
}

// ---- WebGL ----
let gl = null;
let renderer, scene, camera, wall, raycaster, textures, sideMat, frontMat, backMat;
const tiles = [];
const hover = []; // { v, vel }
let hoverIndex = -1;
let px = 0, py = 0, pxv = 0, pyv = 0, tpx = 0, tpy = 0;
let entry = 0, entryStarted = false;

try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  gl = renderer.getContext();
} catch (e) {
  gl = null;
}

if (gl) {
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.domElement.setAttribute('aria-hidden', 'true');
  stage.appendChild(renderer.domElement);

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  raycaster = new THREE.Raycaster();

  scene.add(new THREE.HemisphereLight(0xfff6df, 0x172b23, 2.4));
  const key = new THREE.DirectionalLight(0xffffff, 3);
  key.position.set(-3, 6, 8);
  scene.add(key);

  // Seis texturas compartidas por todas las piezas.
  const loader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  textures = PROJECTS.map((p) => {
    const t = loader.load(p.src, () => wake());
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, maxAniso);
    return t;
  });

  // Cantos satinados en el azul acero de la marca.
  sideMat = new THREE.MeshStandardMaterial({ color: 0x3c4a6b, roughness: 0.7, metalness: 0.15 });
  frontMat = new THREE.MeshBasicMaterial({ map: textures[0] });
  backMat = new THREE.MeshBasicMaterial({ map: textures[1] });
  const mats = [sideMat, sideMat, sideMat, sideMat, frontMat, backMat];

  wall = new THREE.Group();
  scene.add(wall);

  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const geo = new THREE.BoxGeometry(TILE_W, TILE_H, TILE_D);
      const uv = geo.attributes.uv;
      // Caras +z (vértices 16–19) y −z (20–23): recorte de la portada.
      for (let k = 16; k < 24; k++) {
        const u = uv.getX(k), v = uv.getY(k);
        uv.setXY(k, (u + col) / COLS, (v + 2 - row) / ROWS);
      }
      uv.needsUpdate = true;
      const mesh = new THREE.Mesh(geo, mats);
      mesh.userData = {
        col, row, index: tiles.length,
        cx: (col - 1.5) * (TILE_W + GAP),
        cy: (1 - row) * (TILE_H + GAP),
      };
      wall.add(mesh);
      tiles.push(mesh);
      hover.push({ v: 0, vel: 0 });
    }
  }
} else {
  fallbackImg.hidden = false;
}

function resize() {
  if (!gl) return;
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h) return;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(w, h, false);
  const aspect = w / h;
  camera.aspect = aspect;
  const dist = Math.max(8.4, 6.8 / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * aspect));
  camera.position.set(0, 0, dist);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  render();
}

function applyScene() {
  const base = Math.floor(phase);
  const fraction = phase - base;
  const b = wrap(base);
  if (frontMat.map !== textures[b]) frontMat.map = textures[b];
  if (backMat.map !== textures[wrap(b + 1)]) backMat.map = textures[wrap(b + 1)];

  for (const m of tiles) {
    const { col, row, cx, cy, index } = m.userData;
    const delay = col * 0.11 + row * 0.075;
    const local = clamp(fraction * 1.48 - delay, 0, 1);
    const eased = local * local * (3 - 2 * local);
    const arc = Math.sin(Math.PI * eased);
    const h = hover[index].v;
    m.position.set(
      cx + arc * 0.12 * (col - 1.5),
      cy + arc * 0.12 * (1 - row),
      arc * (0.65 + row * 0.12) + h * 0.16,
    );
    m.rotation.set(
      arc * (row - 1) * 0.12 - h * 0.06 * (1 - row || 0.5),
      Math.PI * eased + h * 0.05 * Math.sign(col - 1.5),
      0,
    );
  }

  const e = reduced ? 1 : 1 - Math.pow(1 - entry, 3);
  wall.scale.setScalar(0.9 + 0.1 * e);
  wall.position.y = -0.35 * (1 - e);
  wall.rotation.set(-0.09 + py * 0.065, -0.19 + px * 0.11, -0.045);
}

function render() {
  if (!gl) return;
  applyScene();
  renderer.render(scene, camera);
}

// ---- Bucle: solo mientras algo se esté asentando ----
let raf = 0, lastT = 0;

function canRun() {
  return gl && visible && pageVisible;
}

function wake() {
  if (!canRun() || raf) return;
  lastT = performance.now();
  raf = requestAnimationFrame(tick);
}

function tick(now) {
  raf = 0;
  if (!canRun()) return;
  const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000));
  lastT = now;
  let active = false;

  // Entrada
  if (entryStarted && entry < 1) {
    entry = reduced ? 1 : Math.min(1, entry + dt / 0.67);
    active = active || entry < 1;
  }

  // Ajuste al entero tras 140 ms sin entrada
  if (!snapped && !dragging && now - lastInput > 140) {
    target = Math.round(target);
    snapped = true;
    if (reduced) jump();
  }
  if (!snapped) active = true;

  // Fase
  if (!reduced && (phase !== target || phaseVel !== 0)) {
    const omega = dragging ? 14 : 3.6;
    let [np, nv] = spring(phase, phaseVel, target, omega, dt);
    if (!dragging) {
      const maxStep = 0.85 * dt;
      np = phase + clamp(np - phase, -maxStep, maxStep);
      nv = clamp(nv, -0.85, 0.85);
    }
    phase = np; phaseVel = nv;
    if (!dragging && Math.abs(phase - target) < 1e-4 && Math.abs(phaseVel) < 5e-4) {
      phase = target; phaseVel = 0;
    } else active = true;
    updateLabel();
  }

  // Seguimiento del puntero y elevación por hover
  if (!reduced) {
    [px, pxv] = spring(px, pxv, tpx, 3.6, dt);
    [py, pyv] = spring(py, pyv, tpy, 3.6, dt);
    if (Math.abs(px - tpx) + Math.abs(py - tpy) > 1e-4 || Math.abs(pxv) + Math.abs(pyv) > 1e-4) active = true;
    else { px = tpx; py = tpy; pxv = pyv = 0; }

    for (let i = 0; i < hover.length; i++) {
      const s = hover[i];
      const goal = i === hoverIndex && !dragging ? 1 : 0;
      [s.v, s.vel] = spring(s.v, s.vel, goal, 9, dt);
      if (Math.abs(s.v - goal) > 1e-4 || Math.abs(s.vel) > 1e-4) active = true;
      else { s.v = goal; s.vel = 0; }
    }
  }

  render();
  if (active) raf = requestAnimationFrame(tick);
}

// ---- Entrada: rueda ----
stage.addEventListener('wheel', (e) => {
  e.preventDefault();
  const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
  const dx = e.deltaX * scale, dy = e.deltaY * scale;
  const d = clamp(Math.abs(dx) > Math.abs(dy) ? dx : dy, -150, 150);
  target += d * 0.0035;
  lastInput = performance.now();
  snapped = false;
  markInput();
  wake();
}, { passive: false });

// ---- Entrada: arrastre y clic ----
function setNdc(e) {
  const r = stage.getBoundingClientRect();
  const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
  const ny = -(((e.clientY - r.top) / r.height) * 2 - 1);
  return { nx, ny };
}

function updateHover(e) {
  if (!gl || reduced || dragging) return;
  const { nx, ny } = setNdc(e);
  tpx = clamp(nx, -1, 1);
  tpy = clamp(ny, -1, 1);
  raycaster.setFromCamera({ x: nx, y: ny }, camera);
  const hit = raycaster.intersectObjects(tiles, false)[0];
  hoverIndex = hit ? hit.object.userData.index : -1;
  wake();
}

stage.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  pointerDown = true;
  pointerId = e.pointerId;
  downX = e.clientX; downY = e.clientY;
  dragStart = phase;
});

stage.addEventListener('pointermove', (e) => {
  if (pointerDown && e.pointerId === pointerId) {
    const dx = e.clientX - downX, dy = e.clientY - downY;
    if (!dragging && Math.hypot(dx, dy) > 6) {
      dragging = true;
      hoverIndex = -1;
      stage.classList.add('dragging');
      try { stage.setPointerCapture(pointerId); } catch (_) {}
    }
    if (dragging) {
      target = dragStart - dx / Math.max(220, window.innerWidth * 0.42) + dy / Math.max(250, window.innerHeight * 0.6);
      lastInput = performance.now();
      snapped = false;
      markInput();
      wake();
    }
    return;
  }
  if (e.pointerType === 'mouse') updateHover(e);
});

function endPointer(e, cancelled) {
  if (!pointerDown || e.pointerId !== pointerId) return;
  const wasDragging = dragging;
  pointerDown = false;
  dragging = false;
  stage.classList.remove('dragging');
  try { if (stage.hasPointerCapture(pointerId)) stage.releasePointerCapture(pointerId); } catch (_) {}
  pointerId = null;
  if (wasDragging) {
    lastInput = performance.now();
    snapped = false;
    if (reduced) { target = Math.round(target); jump(); }
    wake();
  } else if (!cancelled) {
    go(1); // clic sin arrastre: siguiente servicio (nunca navega)
  }
  if (e.pointerType === 'mouse' && !cancelled) updateHover(e);
}
stage.addEventListener('pointerup', (e) => endPointer(e, false));
stage.addEventListener('pointercancel', (e) => endPointer(e, true));
stage.addEventListener('pointerleave', () => {
  if (dragging) return;
  hoverIndex = -1; tpx = 0; tpy = 0;
  wake();
});

// ---- Teclado y botones ----
stage.closest('section').addEventListener('keydown', (e) => {
  if (e.target.closest('button') && (e.key === 'Enter' || e.key === ' ')) return;
  switch (e.key) {
    case 'ArrowRight': case 'ArrowDown': go(1); break;
    case 'ArrowLeft': case 'ArrowUp': go(-1); break;
    case 'Home': goHome(); break;
    default: return;
  }
  e.preventDefault();
});
prevBtn.addEventListener('click', () => go(-1));
nextBtn.addEventListener('click', () => go(1));
playBtn.addEventListener('click', () => { setPlaying(!playing); markInput(); });

// Reproducción automática: avanza cuando está asentado, visible y en marcha.
setInterval(() => {
  if (!playing || !visible || !pageVisible || dragging || pointerDown) return;
  if (phase !== target || !snapped) return;
  if (performance.now() - lastInteraction < AUTOPLAY_MS) return;
  go(1);
}, 300);

// ---- Visibilidad ----
const io = new IntersectionObserver((entries) => {
  visible = entries[0].isIntersecting;
  if (visible && !entryStarted) { entryStarted = true; markInput(); }
  if (visible) { lastT = performance.now(); wake(); }
}, { threshold: 0.15 });
io.observe(stage);

document.addEventListener('visibilitychange', () => {
  pageVisible = !document.hidden;
  if (pageVisible) wake();
});

reducedQuery.addEventListener('change', (e) => {
  reduced = e.matches;
  if (reduced) {
    setPlaying(false);
    hoverIndex = -1;
    hover.forEach((s) => { s.v = 0; s.vel = 0; });
    px = py = tpx = tpy = pxv = pyv = 0;
    entry = 1;
    jump();
  }
});

if (gl) new ResizeObserver(resize).observe(stage);

// ---- Limpieza ----
function destroy() {
  io.disconnect();
  if (raf) cancelAnimationFrame(raf);
  if (!gl) return;
  tiles.forEach((m) => m.geometry.dispose());
  [sideMat, frontMat, backMat].forEach((m) => m.dispose());
  textures.forEach((t) => t.dispose());
  renderer.dispose();
}
window.addEventListener('pagehide', (e) => { if (!e.persisted) destroy(); });

// ---- Inicio ----
setPlaying(playing);
if (!gl) entry = 1;
updateLabel();
resize();
