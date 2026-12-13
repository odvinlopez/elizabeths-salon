import { SERVICES, WHATSAPP, EXTRA_PHOTOS, MAPS_URL } from './data.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// WhatsApp en todos los enlaces
const waUrl = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent("Hola Elizabeth's, quiero reservar una cita.")}`;
document.querySelectorAll('.wa-link').forEach((a) => { a.href = waUrl; });

// Servicios por categoría
const cats = [...new Set(SERVICES.map((s) => s.cat))];
document.getElementById('cats').innerHTML = cats.map((c) => `
  <div class="cat">
    <h3 class="h3">${esc(c)}</h3>
    <ul class="svc">${SERVICES.filter((s) => s.cat === c).map((s) => `
      <li><img src="assets/icons/${esc(s.icon)}.svg" alt="" width="44" height="44">
        <div><strong>${esc(s.name)}</strong><span>${esc(s.desc)}</span></div></li>`).join('')}
    </ul>
  </div>`).join('');

// Galería de fotos reales
const photos = SERVICES.filter((s) => s.photo && s.photo !== 'trenzas');
document.getElementById('gallery').insertAdjacentHTML('afterbegin', photos.map((s) => `
  <figure class="g-item"><img src="assets/fotos/${esc(s.photo)}.jpg" alt="${esc(s.name)} hecho en el salón" loading="lazy">
  <figcaption>${esc(s.name)}</figcaption></figure>`).join('') + EXTRA_PHOTOS.map((p) => `
  <figure class="g-item"><img src="${esc(p.src)}" alt="${esc(p.alt)}" loading="lazy" style="object-position:${esc(p.pos || 'center')}">
  <figcaption>${esc(p.caption)}</figcaption></figure>`).join(''));

// Enlace a Google Maps
document.querySelectorAll('.maps-link').forEach((a) => { a.href = MAPS_URL; });

// Video: silenciado, en bucle, se pausa fuera de pantalla y respeta "reducir movimiento"
const vid = document.getElementById('vid');
const vidBtn = document.getElementById('vidBtn');
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
let wantPlay = !reduce.matches;
let onScreen = false;
const syncVid = () => {
  const play = wantPlay && onScreen && !document.hidden;
  if (play) vid.play().catch(() => {}); else vid.pause();
  vidBtn.dataset.paused = String(!wantPlay);
  vidBtn.setAttribute('aria-label', wantPlay ? 'Pausar video' : 'Reproducir video');
};
vidBtn.addEventListener('click', () => { wantPlay = !wantPlay; syncVid(); });
const vio = new IntersectionObserver((e) => { onScreen = e[0].isIntersecting; syncVid(); }, { threshold: 0.3 });
vio.observe(vid);
document.addEventListener('visibilitychange', syncVid);
reduce.addEventListener('change', (e) => { if (e.matches) { wantPlay = false; syncVid(); } });

// Horario (hora del Este de EE. UU.). Minutos desde medianoche.
const HOURS = [ // 0 = domingo
  [9 * 60, 17 * 60], [10 * 60, 20 * 60], [10 * 60, 20 * 60], [10 * 60, 20 * 60],
  [10 * 60, 20 * 60], [9 * 60, 20 * 60], [9 * 60, 20 * 60],
];
const ROWS = [
  { label: 'Lunes a jueves', days: [1, 2, 3, 4], time: '10:00 a. m. – 8:00 p. m.' },
  { label: 'Viernes y sábado', days: [5, 6], time: '9:00 a. m. – 8:00 p. m.' },
  { label: 'Domingo', days: [0], time: '9:00 a. m. – 5:00 p. m.' },
];
const fmt = (m) => {
  const h = Math.floor(m / 60), mm = m % 60, h12 = ((h + 11) % 12) + 1;
  return `${h12}${mm ? ':' + String(mm).padStart(2, '0') : ''} ${h < 12 ? 'a. m.' : 'p. m.'}`;
};
function nowEastern() {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
    .formatToParts(new Date());
  const get = (t) => parts.find((p) => p.type === t).value;
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  return { day, min: (+get('hour') % 24) * 60 + +get('minute') };
}
function renderHours() {
  const { day, min } = nowEastern();
  document.getElementById('hours').innerHTML = ROWS.map((r) =>
    `<li class="${r.days.includes(day) ? 'today' : ''}"><span>${r.label}</span><span>${r.time}</span></li>`).join('');
  const [o, c] = HOURS[day];
  const st = document.getElementById('status');
  if (min >= o && min < c) {
    st.className = 'status open';
    st.textContent = `Abierto ahora · cierra a las ${fmt(c)}`;
  } else {
    const nd = min < o ? day : (day + 1) % 7;
    const names = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
    st.className = 'status closed';
    st.textContent = `Cerrado ahora · abre ${nd === day ? 'hoy' : names[nd]} a las ${fmt(HOURS[nd][0])}`;
  }
}
renderHours();
setInterval(renderHours, 60000);

// Ver fotos en grande: toca una foto de la galería para abrirla
const lb = document.getElementById('lb');
const lbImg = document.getElementById('lbImg');
const lbCap = document.getElementById('lbCap');
const lbCount = document.getElementById('lbCount');
const gal = document.getElementById('gallery');
const galImgs = () => [...gal.querySelectorAll('.g-item img')];
let lbIdx = 0;
const prepImgs = () => galImgs().forEach((img) => {
  if (img.dataset.zoom) return;
  img.dataset.zoom = '1';
  img.tabIndex = 0;
  img.setAttribute('role', 'button');
  img.setAttribute('aria-label', `Ver en grande: ${img.alt || 'foto'}`);
});
prepImgs();
new MutationObserver(prepImgs).observe(gal, { childList: true });
function showLb(i) {
  const imgs = galImgs();
  if (!imgs.length) return;
  lbIdx = (i + imgs.length) % imgs.length;
  const img = imgs[lbIdx];
  lbImg.src = img.currentSrc || img.src;
  lbImg.alt = img.alt;
  const cap = img.closest('figure').querySelector('figcaption');
  lbCap.textContent = cap && !cap.hidden ? cap.textContent : '';
  lbCount.textContent = `${lbIdx + 1} / ${imgs.length}`;
}
function openLb(img) {
  showLb(galImgs().indexOf(img));
  if (!lb.open) lb.showModal();
}
gal.addEventListener('click', (e) => {
  const img = e.target.closest('.g-item img');
  if (img) openLb(img);
});
gal.addEventListener('keydown', (e) => {
  const img = e.target.closest('.g-item img');
  if (img && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openLb(img); }
});
lb.addEventListener('close', () => { lbImg.removeAttribute('src'); const imgs = galImgs(); imgs[lbIdx] && imgs[lbIdx].focus(); });
document.getElementById('lbClose').addEventListener('click', () => lb.close());
document.getElementById('lbPrev').addEventListener('click', () => showLb(lbIdx - 1));
document.getElementById('lbNext').addEventListener('click', () => showLb(lbIdx + 1));
lb.addEventListener('click', (e) => { if (e.target === lb) lb.close(); });
lb.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') { e.preventDefault(); showLb(lbIdx - 1); }
  if (e.key === 'ArrowRight') { e.preventDefault(); showLb(lbIdx + 1); }
});
let tx = null;
lb.addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; }, { passive: true });
lb.addEventListener('touchend', (e) => {
  if (tx === null) return;
  const dx = e.changedTouches[0].clientX - tx; tx = null;
  if (Math.abs(dx) > 50) showLb(lbIdx + (dx < 0 ? 1 : -1));
});
