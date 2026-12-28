// Gece göğü: sabit yıldızlar ve havai fişekler. Oyun sırasında sadece çinko ve tombalada patlar.
const c = document.getElementById("gok"), x = c.getContext("2d");
const sakin = matchMedia("(prefers-reduced-motion: reduce)");
const RENK = ["#f4c653", "#fbf1d9", "#8fb4ff", "#ff8a6b"];
let G = 0, Y = 0, yildiz = [], parca = [], calisiyor = false, sonra = 0, sira = 0, son = 0;
function boyut() {
  const d = Math.min(devicePixelRatio || 1, 2); G = innerWidth; Y = innerHeight;
  c.width = G * d; c.height = Y * d; x.setTransform(d, 0, 0, d, 0, 0);
  yildiz = [...Array(Math.round(G * Y / 9000))].map(() => [Math.random() * G, Math.random() ** 1.5 * Y, Math.random() * 1.1 + .3, Math.random() * .5 + .15]);
  ciz();
}
function ciz() {
  x.clearRect(0, 0, G, Y); x.fillStyle = "#fff";
  for (const [a, b, r, o] of yildiz) { x.globalAlpha = o; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }
  x.lineCap = "round";
  for (const p of parca) {
    x.globalAlpha = Math.max(0, p.o) ** 1.3; x.strokeStyle = p.r; x.lineWidth = p.k;
    x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x - p.vx * .05, p.y - p.vy * .05); x.stroke();
  }
  x.globalAlpha = 1;
}
function fisek() {
  const a = G * (.12 + Math.random() * .76), b = Y * (.08 + Math.random() * .34), r = RENK[Math.floor(Math.random() * 4)], h = Math.min(G, Y) * (.3 + Math.random() * .22), n = 54;
  for (let i = 0; i < n; i++) {
    const w = i / n * 6.283 + Math.random() * .1, v = h * (i % 3 ? 1 : .55) * (.88 + Math.random() * .2);
    parca.push({ x: a, y: b, vx: Math.cos(w) * v, vy: Math.sin(w) * v, o: 1, s: .55 + Math.random() * .25, r: i % 3 ? r : RENK[1], k: 1.6 });
  }
}
function kare(z) {
  const dt = Math.min(.04, (z - son) / 1000 || .016); son = z;
  const f = Math.exp(-1.7 * dt);
  for (const p of parca) { p.vx *= f; p.vy = p.vy * f + 46 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.o -= p.s * dt; }
  parca = parca.filter(p => p.o > 0);
  const kutlama = ["giris", "lobi", "bitti"].includes(document.body.dataset.ekran);
  if (z > sonra && (sira > 0 || (kutlama && parca.length < 60))) {
    fisek(); if (sira > 0) sira--;
    sonra = z + (sira ? 260 + Math.random() * 260 : 2600 + Math.random() * 2600);
  }
  ciz();
  if (kutlama || parca.length || sira) requestAnimationFrame(kare); else calisiyor = false;
}
function uyan() { if (!calisiyor && !sakin.matches) { calisiyor = true; son = performance.now(); requestAnimationFrame(kare); } }
export function patlat(n) { if (sakin.matches) return; sira += n; sonra = 0; uyan(); }
export function gokBasla() {
  boyut(); addEventListener("resize", boyut); sonra = performance.now() + 700;
  new MutationObserver(uyan).observe(document.body, { attributes: true, attributeFilter: ["data-ekran"] });
}
