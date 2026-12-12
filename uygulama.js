import { ayristir, ozetle } from "./analiz.js";
import { zipMetni } from "./zip.js";

const $ = (id) => document.getElementById(id);
const sayi = (n) => Math.round(n).toLocaleString("tr-TR");
let mesajlar = [];

// Sohbet içeriği her zaman textContent ile yazılır, HTML olarak yorumlanmaz.
function el(etiket, metin = "", sinif = "") {
  const e = document.createElement(etiket);
  e.textContent = metin;
  if (sinif) e.className = sinif;
  return e;
}

function sure(dk) {
  if (dk === null) return "–";
  if (dk < 1) return "<1 dk";
  return dk < 60 ? `${Math.round(dk)} dk` : `${(dk / 60).toFixed(1).replace(".", ",")} sa`;
}

function cubuklar(hedef, satirlar) {
  const enBuyuk = Math.max(1, ...satirlar.map((s) => s[1]));
  hedef.replaceChildren(...satirlar.map(([ad, deger]) => {
    const satir = el("div", "", "satir"), yol = el("div", "", "yol"), dolu = el("i");
    dolu.style.width = `${(deger / enBuyuk) * 100}%`;
    yol.append(dolu);
    satir.append(el("span", ad, "ad"), yol, el("span", sayi(deger), "deger"));
    return satir;
  }));
  if (!satirlar.length) hedef.append(el("p", "Gösterilecek veri yok."));
}

function goster() {
  const o = ozetle(mesajlar, $("kisi").value || null);
  const [gun, gunSayisi] = o.enYogunGun;
  const enSaat = o.saatler.indexOf(Math.max(...o.saatler));
  $("ozet").replaceChildren(...[
    [sayi(o.toplam), "mesaj"],
    [sayi(o.aktifGun), "aktif gün"],
    [new Date(`${gun}T12:00`).toLocaleDateString("tr-TR"), `en yoğun gün (${sayi(gunSayisi)} mesaj)`],
    [`${String(enSaat).padStart(2, "0")}:00`, "en hareketli saat"],
  ].map(([b, a]) => {
    const kart = el("div", "", "kart");
    kart.append(el("b", b), el("span", a));
    return kart;
  }));

  $("kisiler").replaceChildren(...o.kisiler.map((p) => {
    const tr = el("tr");
    tr.append(...[p.ad, sayi(p.mesaj), sayi(p.kelime), sayi(p.medya), sayi(p.baslatma), sure(p.cevapDk), p.emojiler.join(" ")]
      .map((h) => el("td", h)));
    return tr;
  }));

  cubuklar($("saatler"), o.saatler.map((v, s) => [`${String(s).padStart(2, "0")}:00`, v]));
  cubuklar($("gunler"), ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"].map((g, i) => [g, o.haftaGunleri[i]]));
  cubuklar($("aylar"), o.aylar.map(([a, v]) => [a.split("-").reverse().join("."), v]));
  cubuklar($("kelimeler"), o.kelimeler);
  cubuklar($("emojiler"), o.emojiler);
}

function yukle(metin, etiket) {
  const yeni = ayristir(metin);
  if (!yeni.length) {
    $("durum").textContent = "Bu dosyada WhatsApp mesajı bulunamadı.";
    return;
  }
  mesajlar = yeni;
  const herkes = el("option", "Herkes");
  herkes.value = "";
  $("kisi").replaceChildren(herkes, ...ozetle(mesajlar).kisiler.map((p) => {
    const secenek = el("option", p.ad);
    secenek.value = p.ad;
    return secenek;
  }));
  $("durum").textContent = etiket;
  $("sonuc").hidden = false;
  goster();
}

async function oku(dosya) {
  if (!dosya) return;
  $("durum").textContent = "Okunuyor...";
  try {
    const zip = /\.zip$/i.test(dosya.name);
    yukle(zip ? await zipMetni(await dosya.arrayBuffer()) : await dosya.text(), dosya.name);
  } catch (h) {
    $("durum").textContent = `Dosya okunamadı: ${h.message}`;
  }
}

function ornek() {
  const adlar = ["Deniz", "Ege", "Derya"];
  const sozler = ["günaydın ☀️", "ders notu var mı", "haha çok iyi 😂", "yarın sınav var", "kahve içelim mi ☕", "tamamdır", "ödev teslimi cuma", "devre labı kaçta", "geliyorum", "<Medya dahil edilmedi>"];
  const iki = (n) => String(n).padStart(2, "0");
  let tohum = 7;
  const rastgele = (n) => (tohum = (tohum * 16807) % 2147483647) % n;
  const saatler = [9, 12, 13, 17, 19, 20, 21, 21, 22, 22, 23, 0];
  const satirlar = [];
  for (let gun = 0; gun < 90; gun += 1) {
    // Her gün 0-2 kısa konuşma.
    for (let k = rastgele(3); k > 0; k -= 1) {
      const t = new Date(2026, 8, 1 + gun, saatler[rastgele(saatler.length)], rastgele(60));
      for (let m = 3 + rastgele(10); m > 0; m -= 1) {
        t.setMinutes(t.getMinutes() + 1 + rastgele(7));
        satirlar.push(`${iki(t.getDate())}.${iki(t.getMonth() + 1)}.${t.getFullYear()} ${iki(t.getHours())}:${iki(t.getMinutes())} - ${adlar[[0, 0, 0, 1, 1, 2][rastgele(6)]]}: ${sozler[rastgele(sozler.length)]}`);
      }
    }
  }
  return satirlar.join("\n");
}

$("dosya").addEventListener("change", (e) => { oku(e.target.files[0]); e.target.value = ""; });
$("ornek").addEventListener("click", () => yukle(ornek(), "Örnek (uydurma) sohbet gösteriliyor"));
$("kisi").addEventListener("change", goster);
addEventListener("dragover", (e) => e.preventDefault());
addEventListener("drop", (e) => { e.preventDefault(); oku(e.dataTransfer.files[0]); });
