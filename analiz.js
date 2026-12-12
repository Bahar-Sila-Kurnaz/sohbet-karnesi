// WhatsApp dışa aktarımını ayrıştırır ve istatistik çıkarır (saf fonksiyonlar).

const SATIR = /^\[?(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4}),? (\d{1,2})[:.](\d{2})(?:[:.]\d{2})?(?: ?(ÖÖ|ÖS|[AaPp]\.? ?[Mm]\.?))?(?:\]| -) (.*)$/;
const MEDYA = /(dahil edilmedi|media omitted|(image|video|audio|sticker|GIF|document) omitted|<attached:|\(dosya ekli\)|\(file attached\))/i;
const SISTEM = /(uçtan uca şifrel|end-to-end encrypted)/i;
const SILINDI = /^(bu mesaj silindi|bu mesajı sildiniz|this message was deleted|you deleted this message)\.?$/i;
const EMOJI = /\p{Extended_Pictographic}/gu;
const GIZLENEN = new Set(("bir bu şu o da de ve ile ne ben sen biz siz mi mı mu mü ki ya için gibi çok ama daha var yok " +
  "şey kadar bi diye olan olarak her hiç beni seni bana sana onu ona bunu benim senin onun değil hem veya artık bile " +
  "sadece the and you that for with this have not but are was").split(" "));
const SOHBET_ARASI_DK = 6 * 60;

export function ayristir(metin) {
  const ham = [];
  let son = null;
  const temiz = metin.replace(/[‎‏‪-‮﻿]/g, "").replace(/[  ]/g, " ");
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
  return ham.filter((h) => !SISTEM.test(h.metin)).map((h) => {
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
  let onceki = null, toplam = 0;

  for (const m of mesajlar) {
    const p = (kisiler[m.kisi] ??= { ad: m.kisi, mesaj: 0, kelime: 0, medya: 0, baslatma: 0, cevaplar: [], emoji: Object.create(null) });
    const fark = onceki ? (m.tarih - onceki.tarih) / 60000 : Infinity;
    if (fark >= SOHBET_ARASI_DK) p.baslatma += 1;
    else if (onceki.kisi !== m.kisi) p.cevaplar.push(fark);
    onceki = m;

    p.mesaj += 1;
    if (m.medya) p.medya += 1;
    const bos = m.medya || m.silindi;
    const ks = bos ? [] : kelimeler(m.metin);
    const es = bos ? [] : m.metin.match(EMOJI) || [];
    p.kelime += ks.length;
    es.forEach((e) => artir(p.emoji, e));

    if (secili && m.kisi !== secili) continue;
    toplam += 1;
    saatler[m.tarih.getHours()] += 1;
    haftaGunleri[(m.tarih.getDay() + 6) % 7] += 1;
    artir(gunler, gunAnahtari(m.tarih));
    artir(aylar, gunAnahtari(m.tarih).slice(0, 7));
    ks.filter((k) => k.length > 2 && !GIZLENEN.has(k)).forEach((k) => artir(sayacK, k));
    es.forEach((e) => artir(sayacE, e));
  }

  return {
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
