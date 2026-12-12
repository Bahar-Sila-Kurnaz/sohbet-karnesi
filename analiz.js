// WhatsApp dışa aktarımını ayrıştırır ve istatistik çıkarır (saf fonksiyonlar).

const SATIR = /^\[?(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4}),? (\d{1,2})[:.](\d{2})(?:[:.]\d{2})?(?: ?(ÖÖ|ÖS|[AaPp]\.? ?[Mm]\.?))?(?:\]| -) (.*)$/;
const MEDYA = /(dahil edilmedi|media omitted|(image|video|audio|sticker|GIF|document) omitted|<attached:|\(dosya ekli\)|\(file attached\))/i;
const SISTEM = /(uçtan uca şifrel|end-to-end encrypted)/i;
const SILINDI = /^(bu mesaj silindi|bu mesajı sildiniz|this message was deleted|you deleted this message)\.?$/i;
const EMOJI = /\p{Extended_Pictographic}/gu;
// Android dışı aktarımlarda işaret olmayabilir; bilinen bildirim kalıpları da tanınır.
const BILDIRIM = /(grubu(nu)? (siz )?oluşturdu(nuz)?|sizi ekledi|kişisini ekledi|gruba eklendiniz|gruptan ayrıldı|grup (simgesini|açıklamasını|adını) .*(değiştirdi(niz)?|sildi)|created (this )?group|added you)\.?$/i;
const GIZLENEN = new Set(("bir bu şu o da de ve ile ne ben sen biz siz mi mı mu mü ki ya için gibi çok ama daha var yok " +
  "şey kadar bi diye olan olarak her hiç beni seni bana sana onu ona bunu benim senin onun değil hem veya artık bile " +
  "sadece the and you that for with this have not but are was").split(" "));
const GULME = /(a?(ha){2,}h?|ah(ah)+a?|(js){2,}j?|😂|🤣)/i;
const LINK = /https?:\/\/\S+/i;
const SOHBET_ARASI_DK = 6 * 60;

export function ayristir(metin) {
  const ham = [];
  let son = null;
  // iPhone, sistem bildirimlerinin başına görünmez bir işaret koyar; silmeden önce not edilir.
  const temiz = metin.replace(/: \u200e+/g, ": \u0001").replace(/[‎‏‪-‮﻿]/g, "").replace(/[  ]/g, " ");
  for (const satir of temiz.split(/\r?\n/)) {
    const m = satir.match(SATIR);
    if (!m) {
      if (son) son.metin += "\n" + satir;
      continue;
    }
    const [, a, b, yil, saat, dakika, ek, kalan] = m;
    const i = kalan.indexOf(": ");
    // "X gruba katıldı" gibi satırlarda gönderen yoktur.
    son = i > 0 ? { a: +a, b: +b, yil: +yil, saat: +saat, dakika: +dakika, ek, kisi: kalan.slice(0, i), metin: kalan.slice(i + 2) } : null;
    if (son) ham.push(son);
  }
  const ayOnce = ham.some((h) => h.b > 12); // ABD biçimi: ay/gün/yıl
  for (const h of ham) {
    const isaretli = h.metin.startsWith("\u0001");
    h.metin = h.metin.replaceAll("\u0001", "");
    const govde = h.metin.trim();
    h.bildirim = SISTEM.test(govde) || BILDIRIM.test(govde) || (isaretli && !MEDYA.test(govde) && !SILINDI.test(govde));
  }
  // Yalnızca bildirim "gönderen" bir ad kişi değil, grubun adıdır.
  const kisiler = new Set(ham.filter((h) => !h.bildirim).map((h) => h.kisi));
  return ham.filter((h) => kisiler.has(h.kisi) && !SISTEM.test(h.metin)).map((h) => {
    let saat = h.saat;
    const ek = (h.ek || "").replace(/[. ]/g, "").toUpperCase();
    if ((ek === "PM" || ek === "ÖS") && saat < 12) saat += 12;
    if ((ek === "AM" || ek === "ÖÖ") && saat === 12) saat = 0;
    const [gun, ay] = ayOnce ? [h.b, h.a] : [h.a, h.b];
    const tarih = new Date(h.yil < 100 ? 2000 + h.yil : h.yil, ay - 1, gun, saat, h.dakika);
    const govde = h.metin.trim();
    return { tarih, kisi: h.kisi, metin: govde, medya: MEDYA.test(govde), silindi: SILINDI.test(govde) };
  }).sort((x, y) => x.tarih - y.tarih);
}

export function kelimeler(metin) {
  return metin.replace(/https?:\/\/\S+/g, " ").toLocaleLowerCase("tr")
    .split(/[^\p{L}\p{N}]+/u).filter((k) => k && !/^\d+$/.test(k));
}

const enCok = (sayac, n) => Object.entries(sayac).sort((a, b) => b[1] - a[1]).slice(0, n);
const artir = (sayac, k) => { sayac[k] = (sayac[k] || 0) + 1; };
const gunAnahtari = (t) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;

function ortanca(dizi) {
  if (!dizi.length) return null;
  const s = [...dizi].sort((a, b) => a - b);
  const o = s.length >> 1;
  return s.length % 2 ? s[o] : (s[o - 1] + s[o]) / 2;
}

// secili verilirse grafikler ve kelimeler o kişiye göre; kişi tablosu her zaman herkes için.
export function ozetle(mesajlar, secili = null) {
  const kisiler = Object.create(null), sayacK = Object.create(null), sayacE = Object.create(null);
  const gunler = Object.create(null), aylar = Object.create(null);
  const saatler = Array(24).fill(0), haftaGunleri = Array(7).fill(0);
  const isi = Array.from({ length: 7 }, () => Array(24).fill(0));
  let enUzun = null, seriKisi = null, seriAdet = 0;
  let onceki = null, toplam = 0;

  for (const m of mesajlar) {
    const p = (kisiler[m.kisi] ??= { ad: m.kisi, mesaj: 0, kelime: 0, medya: 0, baslatma: 0, gece: 0, sabah: 0, soru: 0, gulme: 0, link: 0, silinen: 0, ustUste: 0, cevaplar: [], emoji: Object.create(null) });
    const fark = onceki ? (m.tarih - onceki.tarih) / 60000 : Infinity;
    if (fark >= SOHBET_ARASI_DK) p.baslatma += 1;
    else if (onceki.kisi !== m.kisi) p.cevaplar.push(fark);
    seriAdet = seriKisi === m.kisi && fark < SOHBET_ARASI_DK ? seriAdet + 1 : 1;
    seriKisi = m.kisi;
    p.ustUste = Math.max(p.ustUste, seriAdet);
    onceki = m;

    const saat = m.tarih.getHours();
    if (saat < 6) p.gece += 1;
    else if (saat < 10) p.sabah += 1;
    if (m.silindi) p.silinen += 1;

    p.mesaj += 1;
    if (m.medya) p.medya += 1;
    const bos = m.medya || m.silindi;
    const ks = bos ? [] : kelimeler(m.metin);
    const es = bos ? [] : m.metin.match(EMOJI) || [];
    p.kelime += ks.length;
    if (!bos) {
      if (m.metin.includes("?")) p.soru += 1;
      if (GULME.test(m.metin)) p.gulme += 1;
      if (LINK.test(m.metin)) p.link += 1;
    }
    es.forEach((e) => artir(p.emoji, e));

    if (secili && m.kisi !== secili) continue;
    toplam += 1;
    saatler[m.tarih.getHours()] += 1;
    haftaGunleri[(m.tarih.getDay() + 6) % 7] += 1;
    artir(gunler, gunAnahtari(m.tarih));
    isi[(m.tarih.getDay() + 6) % 7][saat] += 1;
    if (ks.length && (!enUzun || ks.length > enUzun.kelime)) enUzun = { kisi: m.kisi, kelime: ks.length, tarih: m.tarih };
    artir(aylar, gunAnahtari(m.tarih).slice(0, 7));
    ks.filter((k) => k.length > 2 && !GIZLENEN.has(k)).forEach((k) => artir(sayacK, k));
    es.forEach((e) => artir(sayacE, e));
  }

  // Takvim günleri arasındaki fark UTC ile hesaplanır (yaz saati etkilemesin).
  const gunNo = Object.keys(gunler).sort().map((g) => Date.parse(g) / 86400000);
  let seri = 0, enUzunSeri = 0, sessizlik = 0;
  gunNo.forEach((g, i) => {
    seri = i && g - gunNo[i - 1] === 1 ? seri + 1 : 1;
    enUzunSeri = Math.max(enUzunSeri, seri);
    if (i) sessizlik = Math.max(sessizlik, g - gunNo[i - 1] - 1);
  });

  return {
    isi,
    enUzun,
    enUzunSeri,
    sessizlik,
    ilkGun: Object.keys(gunler).sort()[0] || null,
    toplam,
    aktifGun: Object.keys(gunler).length,
    enYogunGun: enCok(gunler, 1)[0] || null,
    saatler,
    haftaGunleri,
    aylar: Object.entries(aylar).sort(),
    kelimeler: enCok(sayacK, 20),
    emojiler: enCok(sayacE, 10),
    kisiler: Object.values(kisiler)
      .map(({ cevaplar, emoji, ...p }) => ({ ...p, cevapDk: ortanca(cevaplar), emojiler: enCok(emoji, 3).map((e) => e[0]) }))
      .sort((a, b) => b.mesaj - a.mesaj),
  };
}

// Her ödül, ilgili ölçüde açık ara veya ilk sırada olan kişiye verilir.
export function oduller(kisiler) {
  if (kisiler.length < 2) return [];
  const sec = (simge, ad, olcu, yazi, kucukIyi = false) => {
    const adaylar = kisiler.filter((p) => olcu(p) !== null && (kucukIyi || olcu(p) > 0));
    if (!adaylar.length) return null;
    const kazanan = adaylar.reduce((a, b) => ((kucukIyi ? olcu(b) < olcu(a) : olcu(b) > olcu(a)) ? b : a));
    return { simge, ad, kisi: kazanan.ad, aciklama: yazi(olcu(kazanan)) };
  };
  return [
    sec("🦉", "Gece kuşu", (p) => p.gece, (n) => `00-06 arası ${n} mesaj`),
    sec("🌅", "Erkenci", (p) => p.sabah, (n) => `06-10 arası ${n} mesaj`),
    sec("⚡", "Şimşek cevap", (p) => p.cevapDk, (n) => `ortanca ${Math.max(1, Math.round(n))} dk`, true),
    sec("🚪", "Sohbet başlatıcı", (p) => p.baslatma, (n) => `${n} kez ilk yazan`),
    sec("😂", "Gülme şampiyonu", (p) => p.gulme, (n) => `${n} gülen mesaj`),
    sec("❓", "Soru makinesi", (p) => p.soru, (n) => `${n} soru`),
    sec("📜", "Destan yazarı", (p) => (p.mesaj > p.medya ? p.kelime / (p.mesaj - p.medya) : null), (n) => `mesaj başı ${n.toFixed(1).replace(".", ",")} kelime`),
    sec("🔫", "Makineli tüfek", (p) => p.ustUste, (n) => `üst üste ${n} mesaj`),
  ].filter(Boolean);
}
