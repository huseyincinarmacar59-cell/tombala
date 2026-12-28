import * as net from "./net.js";
import { kartDagit, sayiCek, kapananlar, doluSira, oduller } from "./kurallar.js";
import { gokBasla, patlat } from "./gok.js";

const $ = s => document.querySelector(s);
const app = $("#app");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const hafiza = {
  al(k) { try { return localStorage.getItem("tombala." + k); } catch { return null; } },
  koy(k, v) { try { v == null ? localStorage.removeItem("tombala." + k) : localStorage.setItem("tombala." + k, v); } catch { /* gizli sekme */ } }
};
const AD = { c1: "Birinci çinko", c2: "İkinci çinko", t: "Tombala" };
const OTOMATIK_SN = 5, ODUL_SN = 8, BITIS_SN = 5;
const YILBASI = Date.UTC(2026, 11, 31, 21, 0, 0); // 1 Ocak 2027 00:00, Türkiye saati

let uid = null, kod = null, oda = null, birak = null, ekran = "giris", kurulu = null, onceki = null, bagli = true;

/* ---------- yardımcılar ---------- */
const benHost = () => oda?.meta?.host === uid;
const tablet = () => oda?.meta?.mode === "tablet";
const tur = () => oda?.round || { no: 0, status: "lobi" };
const cikan = () => tur().drawn || [];
const isim = u => oda?.players?.[u]?.name || oda?.scores?.[u]?.name || "Oyuncu";
const kazananlar = ad => Object.keys(tur().awards?.[ad]?.who || {}).map(isim);
const yol = (...p) => ["rooms", kod, ...p].join("/");
const tas = (n, sinif = "") => `<span class="tas ${sinif}${n === 6 || n === 9 ? " cizgili" : ""}"><b>${n ?? ""}</b></span>`;

function duyur(baslik, alt = "", sure = 3200) {
  const d = document.createElement("div");
  d.className = "duyuru";
  d.innerHTML = `<strong>${esc(baslik)}</strong>${alt ? `<span>${esc(alt)}</span>` : ""}`;
  $("#duyuru").replaceChildren(d);
  setTimeout(() => { d.classList.add("gidiyor"); setTimeout(() => d.remove(), 260); }, sure);
}
const hataMetni = e => /permission/i.test(String(e?.code || e?.message)) ? "Bu odada buna izin yok" : "İnternet bağlantını kontrol edip tekrar dene";
async function dene(is, dugme) {
  if (dugme) dugme.disabled = true;
  try { return await is(); }
  catch (e) { console.error(e); duyur("Olmadı", hataMetni(e)); }
  finally { if (dugme?.isConnected) dugme.disabled = false; }
}
// Geri alınamayan işler iki dokunuş ister.
function ikiDokunus(dugme, soru, is) {
  let t = 0; const eski = dugme.textContent;
  dugme.addEventListener("click", () => {
    if (t) { clearTimeout(t); t = 0; dugme.textContent = eski; is(); return; }
    dugme.textContent = soru; dugme.classList.add("emin");
    t = setTimeout(() => { t = 0; dugme.textContent = eski; dugme.classList.remove("emin"); }, 2600);
  });
}

/* ---------- geri sayım ---------- */
function sayacYaz() {
  const el = $("#sayac"); if (!el) return;
  const kalan = YILBASI - net.simdi();
  if (kalan <= 0) { el.innerHTML = "<strong>Hoş geldin 2027</strong>"; el.classList.add("geldi"); return; }
  const s = Math.floor(kalan / 1000), iki = n => String(n).padStart(2, "0");
  const g = Math.floor(s / 86400);
  el.innerHTML = `<span>2027'ye</span> <strong>${g ? g + " gün " : ""}${iki(Math.floor(s / 3600) % 24)}:${iki(Math.floor(s / 60) % 60)}:${iki(s % 60)}</strong>`;
}
let yeniYilKutlandi = net.simdi() >= YILBASI;
setInterval(() => {
  sayacYaz();
  if (!yeniYilKutlandi && net.simdi() >= YILBASI) {
    yeniYilKutlandi = true; duyur("Mutlu yıllar", "Hoş geldin 2027", 9000); patlat(14);
  }
}, 1000);

/* ---------- odaya bağlanma ---------- */
function baglan(k) {
  birak?.(); kod = k; oda = null; onceki = null; hafiza.koy("oda", k);
  birak = net.dinle(yol(), v => {
    if (!v?.meta) { odadanDus("Bu oda artık yok"); return; }
    if (v.meta.host !== uid && !v.players?.[uid]) { odadanDus(oda ? "Odadan çıkarıldın" : "Bu odada kaydın yok, tekrar gir"); return; }
    const ilk = !oda; oda = v;
    if (ilk) varlik();
    olaylar(); hostIsleri(); ciz();
    onceki = structuredClone(oda.round || null);
  }, () => odadanDus("Odaya bağlanılamadı"));
}
function odadanDus(neden) {
  birak?.(); birak = null; clearTimeout(cekTimer); clearTimeout(bitisTimer); cekTimer = bitisTimer = 0;
  if (kod) hafiza.koy("oda", null);
  kod = oda = onceki = null; ekran = "giris"; panelKapat(); ciz();
  if (neden) duyur(neden);
}
function varlik() {
  if (!kod || !oda?.players?.[uid]) return;
  net.kopunca(yol("players", uid, "online"), false).then(() => net.yaz(yol("players", uid, "online"), true)).catch(() => {});
}
net.baglanti(b => {
  if (b) { bagli = true; $("#baglanti").hidden = true; varlik(); }
  else { bagli = false; setTimeout(() => { $("#baglanti").hidden = bagli || !kod; }, 2500); }
});
let kilit = null;
async function ekraniAcikTut() {
  if (kilit || document.visibilityState !== "visible" || !("wakeLock" in navigator)) return;
  try { kilit = await navigator.wakeLock.request("screen"); kilit.addEventListener("release", () => { kilit = null; }); } catch { /* pil tasarrufu */ }
}
document.addEventListener("visibilitychange", () => { if (oda) ekraniAcikTut(); });

async function odaKur(mode, ad) {
  for (let i = 0; i < 12; i++) {
    const k = String(1000 + Math.floor(Math.random() * 9000));
    const eski = await net.oku("rooms/" + k + "/meta");
    if (eski && eski.createdAt > net.simdi() - 172800000) continue;
    const yeni = { meta: { host: uid, mode, createdAt: net.ZAMAN }, round: { no: 0, status: "lobi" } };
    if (mode === "telefon") yeni.players = { [uid]: { name: ad, joinedAt: net.ZAMAN, online: true, auto: false } };
    await net.yaz("rooms/" + k, yeni);
    baglan(k); return;
  }
  throw new Error("Boş oda bulunamadı");
}
async function odayaGir(k, ad) {
  const v = await net.oku("rooms/" + k);
  if (!v?.meta) { duyur("Böyle bir oda yok", "Kodu kontrol et"); return; }
  const ayni = Object.entries(v.players || {}).find(([u, o]) => u !== uid && o.name.toLocaleLowerCase("tr") === ad.toLocaleLowerCase("tr"));
  if (ayni) { duyur("Bu isim odada var", "Başka bir isim yaz"); return; }
  if (v.meta.host !== uid || v.meta.mode === "telefon")
    await net.guncelle(`rooms/${k}/players/${uid}`, { name: ad, joinedAt: v.players?.[uid]?.joinedAt || net.ZAMAN, online: true, auto: v.players?.[uid]?.auto || false });
  baglan(k);
}
async function odadanCik() {
  const k = kod, silinsin = !benHost() && tur().status !== "oyun";
  birak?.(); birak = null;
  net.kopuncaIptal(yol("players", uid, "online")).catch(() => {});
  if (!benHost()) (silinsin ? net.yaz(yol("players", uid), null) : net.yaz(yol("players", uid, "online"), false)).catch(() => {});
  const donebilir = !silinsin;
  odadanDus();
  if (donebilir) { hafiza.koy("oda", k); ciz(true); }
}

/* ---------- oda sahibinin işleri ---------- */
let cekTimer = 0, cekAnahtar = "", bitisTimer = 0;
function hostIsleri() {
  if (!benHost()) return;
  const t = tur();
  if (t.status !== "oyun") { clearTimeout(cekTimer); clearTimeout(bitisTimer); cekTimer = bitisTimer = 0; cekAnahtar = ""; return; }
  const yeni = oduller(oda);
  if (yeni) { net.yaz(yol("round", "awards"), yeni).catch(console.error); return; }
  if (t.awards?.t) {
    clearTimeout(cekTimer); cekTimer = 0; cekAnahtar = "";
    bitisTimer ||= setTimeout(eliBitir, BITIS_SN * 1000);
    return;
  }
  const n = cikan().length, a = t.autoDraw && n < 90 ? t.no + ":" + n : "";
  const odulVar = Object.values(t.awards || {}).some(o => o.at === n);
  const anahtar = a && a + (odulVar ? "!" : "");
  if (anahtar !== cekAnahtar) {
    clearTimeout(cekTimer); cekAnahtar = anahtar;
    cekTimer = a ? setTimeout(() => cek().catch(console.error), (odulVar ? ODUL_SN : n ? OTOMATIK_SN : 1.5) * 1000) : 0;
  }
}
async function cek() {
  if (tur().status !== "oyun" || tur().awards?.t) return;
  const bekle = cikan().length;
  await net.islem(yol("round", "drawn"), d => {
    d = d || [];
    if (d.length !== bekle) return d.length ? undefined : d; // bu arada sayı çekilmiş
    const n = sayiCek(d);
    return n ? [...d, n] : undefined;
  });
}
async function elBaslat() {
  const uidler = Object.keys(oda.players || {});
  if (!uidler.length) { duyur("Henüz kimse yok", "Önce oyuncular odaya girsin"); return; }
  await net.guncelle(yol(), {
    cards: kartDagit(uidler), marks: null,
    round: { no: (tur().no || 0) + 1, status: "oyun", autoDraw: !!tur().autoDraw }
  });
}
function eliBitir() {
  bitisTimer = 0;
  if (!benHost() || tur().status !== "oyun") return;
  const g = { "round/status": "bitti" }, a = tur().awards || {};
  for (const u of Object.keys(oda.cards || {})) {
    const s = oda.scores?.[u] || {};
    g["scores/" + u] = {
      name: isim(u), el: (s.el || 0) + 1,
      t: (s.t || 0) + (a.t?.who?.[u] ? 1 : 0), c1: (s.c1 || 0) + (a.c1?.who?.[u] ? 1 : 0), c2: (s.c2 || 0) + (a.c2?.who?.[u] ? 1 : 0)
    };
  }
  net.guncelle(yol(), g).catch(e => { console.error(e); bitisTimer = setTimeout(eliBitir, 3000); });
}

/* ---------- duyurular ---------- */
function olaylar() {
  const t = tur();
  if (t.status === "oyun") ekraniAcikTut();
  if (!onceki) return;
  if (onceki.no !== t.no) { panelKapat(); return; }
  for (const ad of ["c1", "c2", "t"]) {
    const eski = Object.keys(onceki.awards?.[ad]?.who || {}).length, yeni = Object.keys(t.awards?.[ad]?.who || {}).length;
    if (yeni > eski) { duyur(AD[ad], kazananlar(ad).join(", "), ad === "t" ? 5000 : 3200); patlat(ad === "t" ? 12 : 3); }
  }
  if (onceki.status !== t.status) panelKapat();
}

/* ---------- ekranlar ---------- */
function ciz(zorla) {
  const ad = oda ? (tur().status === "lobi" ? "lobi" : tur().status === "bitti" ? "bitti" : tablet() && benHost() ? "tablet" : "telefon") : ekran;
  const anahtar = ad + ":" + (oda ? kod + ":" + tur().no : "");
  const e = EKRAN[ad];
  if (zorla || anahtar !== kurulu) {
    kurulu = anahtar; document.body.dataset.ekran = ad;
    app.className = "ekran " + ad; app.innerHTML = e.html(); e.kur?.(); sayacYaz(); scrollTo(0, 0);
    app.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: "ease-out" });
  }
  e.guncel?.();
  if (panelAcik) panelIcerik();
}
const ustBar = () => `<header class="ust"><span class="odakod">Oda <b>${esc(kod)}</b></span><span id="sayac"></span><button class="hayalet" id="cik">Çık</button></header>`;
const cikKur = () => ikiDokunus($("#cik"), "Emin misin?", odadanCik);
const isimKutusu = () => `<label>Adın<input id="ad" maxlength="14" autocomplete="off" autocapitalize="words" enterkeyhint="done" value="${esc(hafiza.al("ad") || "")}"></label>`;
function isimAl() {
  const ad = $("#ad").value.trim().replace(/\s+/g, " ").slice(0, 14);
  if (!ad) { duyur("Adını yaz"); $("#ad").focus(); return null; }
  hafiza.koy("ad", ad); return ad;
}
const git = e => { ekran = e; ciz(); };

function skorTablosu() {
  const s = oda.scores || {}, u = new Set([...Object.keys(s), ...Object.keys(oda.players || {})]);
  const satir = [...u].map(id => ({ id, ad: isim(id), t: 0, c1: 0, c2: 0, el: 0, ...s[id] }))
    .sort((a, b) => b.t - a.t || b.c2 - a.c2 || b.c1 - a.c1 || a.ad.localeCompare(b.ad, "tr"));
  if (!satir.length) return `<p class="bos">Henüz oyuncu yok.</p>`;
  return `<table class="skor"><thead><tr><th scope="col">Oyuncu</th><th scope="col">Tombala</th><th scope="col">1. çinko</th><th scope="col">2. çinko</th><th scope="col">El</th></tr></thead><tbody>${
    satir.map(r => `<tr${r.id === uid ? ' class="ben"' : ""}><th scope="row">${esc(isim(r.id))}</th><td class="t">${r.t}</td><td>${r.c1}</td><td>${r.c2}</td><td>${r.el}</td></tr>`).join("")}</tbody></table>`;
}
const cikanTahta = () => { const c = cikan(), son = c.at(-1); return `<div class="tahta">${[...Array(90)].map((_, i) => `<span class="${c.includes(i + 1) ? "var" : ""}${son === i + 1 ? " son" : ""}">${i + 1}</span>`).join("")}</div>`; };
const odulHtml = () => ["c1", "c2", "t"].map(a => { const k = kazananlar(a); return `<li class="${k.length ? "alindi" : ""}"><span>${AD[a]}</span><b>${k.length ? esc(k.join(", ")) : "Bekliyor"}</b></li>`; }).join("");
const cekisHtml = () => `<div class="cekis"><button id="cek" class="ana">Sayı çek</button><button id="oto" class="ikinci" aria-pressed="false">Otomatik çek</button></div>`;
function cekisKur() {
  let son = 0;
  $("#cek").addEventListener("click", () => { const z = performance.now(); if (z - son < 700) return; son = z; dene(cek); });
  $("#oto").addEventListener("click", () => dene(() => net.yaz(yol("round", "autoDraw"), !tur().autoDraw)));
}
function cekisGuncel() {
  const b = $("#cek"); if (!b) return;
  const bitti = !!tur().awards?.t, dolu = cikan().length >= 90, oto = !!tur().autoDraw;
  b.disabled = bitti || dolu || oto;
  b.textContent = bitti ? "El bitiyor" : dolu ? "Sayılar bitti" : oto ? `${OTOMATIK_SN} saniyede bir çekiliyor` : "Sayı çek";
  $("#oto").setAttribute("aria-pressed", oto); $("#oto").textContent = oto ? "Durdur" : "Otomatik çek"; $("#oto").disabled = bitti;
}
let gosterilen = "";
function sonSayi(boy) {
  const c = cikan(), anahtar = kurulu + c.length;
  if (gosterilen === anahtar && $("#son").childElementCount) return;
  const oynat = gosterilen && c.length; gosterilen = anahtar;
  $("#son").innerHTML = c.length ? tas(c.at(-1), boy + (oynat ? " dus" : "")) : tas(null, boy + " kapali");
  $("#onceki").innerHTML = c.slice(-6, -1).reverse().map(n => tas(n, "kucuk")).join("");
  $("#adet").textContent = c.length ? `${c.length}. sayı` : "İlk sayı bekleniyor";
}

const EKRAN = {
  giris: {
    html: () => `<div class="kapak"><h1>Tombala</h1><p id="sayac" class="buyuk"></p></div>
      <div class="dugmeler">${hafiza.al("oda") ? `<button class="ana" id="don">Odaya dön (${esc(hafiza.al("oda"))})</button>` : ""}
      <button class="${hafiza.al("oda") ? "ikinci" : "ana"}" id="gir">Odaya gir</button><button class="ikinci" id="kur">Oda kur</button></div>`,
    kur() {
      $("#gir").onclick = () => git("gir"); $("#kur").onclick = () => git("kur");
      if ($("#don")) $("#don").onclick = () => baglan(hafiza.al("oda"));
    }
  },
  gir: {
    html: () => `<form class="kutu" novalidate><h2>Odaya gir</h2>${isimKutusu()}
      <label>Oda kodu<input id="kod" class="kod" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" placeholder="0000"></label>
      <button class="ana">Gir</button><button type="button" class="hayalet" id="geri">Geri</button></form>`,
    kur() {
      $("#geri").onclick = () => git("giris");
      $("#kod").oninput = e => { e.target.value = e.target.value.replace(/\D/g, ""); };
      $("form").onsubmit = e => {
        e.preventDefault(); const ad = isimAl(); if (!ad) return;
        const k = $("#kod").value; if (k.length !== 4) { duyur("Oda kodu 4 rakam"); $("#kod").focus(); return; }
        dene(() => odayaGir(k, ad), e.submitter);
      };
    }
  },
  kur: {
    html: () => `<div class="kutu"><h2>Oda kur</h2>
      <button class="secenek" id="tab"><b>Tablet ortada dursun</b><span>Bu cihaz sayıları çeker ve büyük gösterir. Kart herkesin telefonunda.</span></button>
      <hr>${isimKutusu()}
      <button class="secenek" id="tel"><b>Tablet yok, telefondan oynayalım</b><span>Sayıları sen çekersin, kendi kartınla da oynarsın.</span></button>
      <button class="hayalet" id="geri">Geri</button></div>`,
    kur() {
      $("#geri").onclick = () => git("giris");
      $("#tab").onclick = e => dene(() => odaKur("tablet"), e.currentTarget);
      $("#tel").onclick = e => { const ad = isimAl(); if (ad) dene(() => odaKur("telefon", ad), e.currentTarget); };
    }
  },
  lobi: {
    html: () => `${ustBar()}<div class="lobi-ic"><section class="davet"><p>Telefonundan gir, bu kodu yaz</p><div class="kocaman">${esc(kod).split("").map(r => `<span>${r}</span>`).join("")}</div><p class="adres">${esc(location.host + location.pathname.replace(/index\.html$/, ""))}</p></section>
      <section class="masa"><h2 id="kac"></h2><ul id="oyuncular"></ul></section></div>
      <footer>${benHost() ? `<button class="ana" id="baslat">Eli başlat</button>` : `<p class="bekle">Oda sahibi eli başlatınca kartın gelecek.</p>`}</footer>`,
    kur() { cikKur(); if ($("#baslat")) $("#baslat").onclick = e => dene(elBaslat, e.currentTarget); },
    guncel() {
      const o = Object.entries(oda.players || {}).sort((a, b) => a[1].joinedAt - b[1].joinedAt);
      $("#kac").textContent = o.length ? `Masada ${o.length} kişi` : "Masa boş";
      const ul = $("#oyuncular"), var_ = new Set(o.map(([u]) => u));
      [...ul.children].forEach(li => var_.has(li.dataset.u) || li.remove());
      for (const [u, p] of o) {
        let li = [...ul.children].find(x => x.dataset.u === u);
        if (!li) {
          li = document.createElement("li"); li.dataset.u = u; li.innerHTML = "<span></span>";
          if (benHost() && u !== uid) {
            const b = document.createElement("button"); b.className = "hayalet"; b.textContent = "Çıkar"; b.setAttribute("aria-label", p.name + " odadan çıkar");
            ikiDokunus(b, "Emin misin?", () => dene(() => net.yaz(yol("players", u), null))); li.append(b);
          }
          ul.append(li);
        }
        li.firstChild.textContent = p.name + (u === uid ? " (sen)" : ""); li.classList.toggle("kopuk", p.online === false);
      }
      if ($("#baslat")) $("#baslat").disabled = !o.length;
    }
  },
  tablet: {
    html: () => `${ustBar()}<div class="tablet-ic"><section class="cekilis"><div id="son"></div><p id="adet"></p><div id="onceki"></div>${cekisHtml()}</section>
      <section class="sag"><div id="tahta"></div><ul class="oduller" id="oduller"></ul><button class="hayalet" id="skor">Skor tablosu</button></section></div>`,
    kur() { gosterilen = ""; cikKur(); cekisKur(); $("#skor").onclick = () => panelAc("skor"); },
    guncel() { sonSayi("dev"); $("#tahta").innerHTML = cikanTahta(); $("#oduller").innerHTML = odulHtml(); cekisGuncel(); }
  },
  telefon: {
    html: () => {
      const k = oda.cards?.[uid];
      return `${ustBar()}<section class="cekilis"><div id="son"></div><div class="yan"><p id="adet"></p><div id="onceki"></div></div></section>
      <ul class="oduller" id="oduller"></ul>
      ${k ? `<section class="kart r${[...uid].reduce((a, c) => a + c.charCodeAt(0), 0) % 4}" aria-label="Kartın"><div class="izgara">${k.map(n => n ? `<button data-n="${n}" aria-pressed="false"><b>${n}</b></button>` : "<i></i>").join("")}</div></section>`
        : `<p class="bekle kutu">Bu el başladığında odada değildin. Sonraki elde kartın gelecek.</p>`}
      <div class="alt">${k ? `<label class="anahtar"><input type="checkbox" role="switch" id="kendi"><i></i><span>Sayıları otomatik kapat</span></label>` : ""}
      <div class="ikili"><button class="ikinci" id="cikanlar">Çıkan sayılar</button><button class="ikinci" id="skor">Skor tablosu</button></div></div>
      ${benHost() ? `<footer>${cekisHtml()}</footer>` : ""}`;
    },
    kur() {
      gosterilen = ""; cikKur(); if (benHost()) cekisKur();
      $("#skor").onclick = () => panelAc("skor"); $("#cikanlar").onclick = () => panelAc("cikan");
      if ($("#kendi")) $("#kendi").onchange = e => {
        const g = { ["players/" + uid + "/auto"]: e.target.checked };
        // Otomatik kapanınca o ana kadar kapananlar kartta kalsın.
        if (!e.target.checked) for (const n of oda.cards[uid]) if (n && cikan().includes(n)) g[`marks/${uid}/n${n}`] = true;
        dene(() => net.guncelle(yol(), g));
      };
      app.querySelector(".izgara")?.addEventListener("click", e => {
        const b = e.target.closest("button"); if (!b || b.getAttribute("aria-pressed") === "true") return;
        const n = +b.dataset.n;
        if (!cikan().includes(n)) {
          b.animate([0, -5, 5, -3, 0].map(x => ({ transform: `translateX(${x}px)` })), 240);
          duyur(`${n} henüz çıkmadı`, "", 1500); return;
        }
        if (tur().status === "oyun") dene(() => net.yaz(yol("marks", uid, "n" + n), true));
      });
    },
    guncel() {
      sonSayi("orta"); $("#oduller").innerHTML = odulHtml(); cekisGuncel();
      const k = oda.cards?.[uid]; if (!k || !$(".izgara")) return;
      const auto = !!oda.players?.[uid]?.auto, kapali = kapananlar(k, oda.marks?.[uid], cikan(), auto), dolu = doluSira(k, kapali);
      $("#kendi").checked = auto;
      [...$(".izgara").children].forEach((b, i) => {
        if (b.dataset.n) b.setAttribute("aria-pressed", kapali.has(+b.dataset.n));
        b.classList.toggle("dolu", dolu.includes(Math.floor(i / 9)));
      });
    }
  },
  bitti: {
    html: () => `${ustBar()}<div class="son-ic"><section class="kazanan"><p>Tombala</p><h1>${esc(kazananlar("t").join(", "))}</h1><ul class="oduller">${odulHtml()}</ul></section>
      <section class="kutu genis"><h2>Skor tablosu</h2><div id="tablo"></div></section></div>
      <footer>${benHost() ? `<button class="ana" id="baslat">Yeni el</button>` : `<p class="bekle">Yeni eli oda sahibi başlatır.</p>`}</footer>`,
    kur() { cikKur(); if ($("#baslat")) $("#baslat").onclick = e => dene(elBaslat, e.currentTarget); },
    guncel() { $("#tablo").innerHTML = skorTablosu(); }
  }
};

/* ---------- alttan açılan panel ---------- */
const panel = $("#panel"), perde = $("#perde");
let panelAcik = null, panelOdak = null;
const kaydir = (y, ms = 340) => { panel.style.transition = ms ? `transform ${ms}ms cubic-bezier(.32,.72,0,1)` : "none"; panel.style.transform = `translate(-50%, ${y})`; };
function panelIcerik() {
  $("#panel-baslik").textContent = panelAcik === "skor" ? "Skor tablosu" : "Çıkan sayılar";
  $("#panel-ic").innerHTML = panelAcik === "skor" ? skorTablosu() : cikanTahta();
}
function panelAc(ne) {
  panelOdak = document.activeElement; panelAcik = ne; panelIcerik();
  panel.hidden = perde.hidden = false; kaydir("100%", 0); panel.offsetHeight; kaydir("0px"); perde.classList.add("acik"); $("#panel-kapat").focus({ preventScroll: true });
}
function panelKapat() {
  if (!panelAcik) return; panelAcik = null; kaydir("100%", 260); perde.classList.remove("acik");
  setTimeout(() => { if (!panelAcik) panel.hidden = perde.hidden = true; }, 270); if (panelOdak?.isConnected) panelOdak.focus({ preventScroll: true });
}
perde.onclick = $("#panel-kapat").onclick = panelKapat;
addEventListener("keydown", e => { if (e.key === "Escape") panelKapat(); });
{
  const tut = $("#tutamac"); let bas = null, iz = [];
  tut.addEventListener("pointerdown", e => { tut.setPointerCapture(e.pointerId); bas = e.clientY - new DOMMatrix(getComputedStyle(panel).transform).m42; iz = [[e.clientY, e.timeStamp]]; });
  tut.addEventListener("pointermove", e => {
    if (bas === null) return; iz.push([e.clientY, e.timeStamp]); iz = iz.slice(-5);
    const y = e.clientY - bas; kaydir((y < 0 ? y * .18 : y) + "px", 0);
  });
  const birakti = e => {
    if (bas === null) return; const y = e.clientY - bas, [a, z] = [iz[0], iz.at(-1)], hiz = (z[0] - a[0]) / Math.max(1, z[1] - a[1]) * 1000; bas = null;
    y + hiz * .2 > panel.offsetHeight * .4 ? panelKapat() : kaydir("0px");
  };
  tut.addEventListener("pointerup", birakti); tut.addEventListener("pointercancel", birakti);
}

/* ---------- açılış ---------- */
gokBasla();
ciz();
net.giris().then(u => { uid = u; document.body.classList.add("hazir"); const k = hafiza.al("oda"); if (k) baglan(k); })
  .catch(e => { console.error(e); duyur("Sunucuya ulaşılamadı", "İnternetini kontrol edip sayfayı yenile", 8000); });
