// Tombala kuralları. Ekrandan ve sunucudan bağımsız, saf fonksiyonlar.
export function rastgele(n) {
  const sinir = Math.floor(4294967296 / n) * n, b = new Uint32Array(1);
  do crypto.getRandomValues(b); while (b[0] >= sinir);
  return b[0] % n;
}
function karistir(d) {
  for (let i = d.length - 1; i > 0; i--) { const j = rastgele(i + 1); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}
const SUTUN = [...Array(9)].map((_, s) => {
  const bas = s === 0 ? 1 : s * 10, son = s === 8 ? 90 : s * 10 + 9;
  return [...Array(son - bas + 1)].map((_, i) => bas + i);
});
// 3 sıra x 9 sütun. Her sırada 5 sayı, her sütunda en az 1 sayı. Boş kareler 0.
export function kartYap() {
  let desen;
  do desen = [0, 1, 2].map(() => new Set(karistir([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 5)));
  while (![...Array(9).keys()].every(s => desen.some(r => r.has(s))));
  const kart = Array(27).fill(0);
  for (let s = 0; s < 9; s++) {
    const siralar = [0, 1, 2].filter(r => desen[r].has(s));
    const sayilar = karistir([...SUTUN[s]]).slice(0, siralar.length).sort((a, b) => a - b);
    siralar.forEach((r, i) => { kart[r * 9 + s] = sayilar[i]; });
  }
  return kart;
}
export function kartDagit(uidler) {
  const kartlar = {}, gorulen = new Set();
  for (const u of uidler) {
    let k;
    do k = kartYap(); while (gorulen.has(k.join()));
    gorulen.add(k.join()); kartlar[u] = k;
  }
  return kartlar;
}
export function sayiCek(cikan) {
  const kalan = [];
  for (let n = 1; n <= 90; n++) if (!cikan.includes(n)) kalan.push(n);
  return kalan.length ? kalan[rastgele(kalan.length)] : null;
}
// Oyuncunun gerçekten kapattığı sayılar. Çıkmamış sayı hiçbir zaman sayılmaz.
export function kapananlar(kart, isaret, cikan, otomatik) {
  const c = new Set(cikan);
  return new Set((kart || []).filter(n => n && c.has(n) && (otomatik || (isaret && isaret["n" + n]))));
}
export const doluSira = (kart, kapali) =>
  [0, 1, 2].filter(r => kart.slice(r * 9, r * 9 + 9).every(n => !n || kapali.has(n)));

export const ODULLER = [["c1", 1], ["c2", 2], ["t", 3]];
// Aynı sayıda tamamlayan herkes ödülü paylaşır; sonraki sayı çekilince ödül kapanır.
export function oduller(oda) {
  const tur = oda.round, cikan = tur.drawn || [], k = cikan.length;
  const sonuc = structuredClone(tur.awards || {});
  let degisti = false;
  for (const [uid, kart] of Object.entries(oda.cards || {})) {
    const o = oda.players?.[uid];
    const sira = doluSira(kart, kapananlar(kart, oda.marks?.[uid], cikan, o?.auto)).length;
    for (const [ad, gerek] of ODULLER) {
      if (sira < gerek) continue;
      sonuc[ad] ??= { at: k, who: {} };
      if (sonuc[ad].at === k && !sonuc[ad].who[uid]) { sonuc[ad].who[uid] = true; degisti = true; }
    }
  }
  return degisti ? sonuc : null;
}
