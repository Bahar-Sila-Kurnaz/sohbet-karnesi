import test from "node:test";
import assert from "node:assert/strict";
import { ayristir, ozetle, oduller } from "./analiz.js";

test("Android biçimi, çok satırlı mesaj ve sistem satırı", () => {
  const m = ayristir("12.12.2026 14:05 - Ali: merhaba\nikinci satır\n12.12.2026 14:06 - Ali gruba katıldı\n12.12.2026 14:08 - Ayşe: <Medya dahil edilmedi>");
  assert.equal(m.length, 2);
  assert.equal(m[0].metin, "merhaba\nikinci satır");
  assert.equal(m[1].medya, true);
});

test("iPhone ve ABD biçimleri", () => {
  const [a] = ayristir("‎[1.02.2026, 09:15:33] Ali: selam");
  assert.deepEqual([a.tarih.getDate(), a.tarih.getMonth(), a.tarih.getHours()], [1, 1, 9]);
  const [b] = ayristir("12/31/26, 11:05 PM - Bob: hi");
  assert.deepEqual([b.tarih.getDate(), b.tarih.getMonth(), b.tarih.getHours()], [31, 11, 23]);
});

test("istatistikler ve kişi filtresi", () => {
  const m = ayristir("01.01.2026 10:00 - Ali: kahve kahve 😂\n01.01.2026 10:04 - Ayşe: kahve\n02.01.2026 10:00 - Ayşe: selam");
  const o = ozetle(m);
  assert.equal(o.toplam, 3);
  assert.deepEqual(o.kelimeler[0], ["kahve", 3]);
  const ayse = o.kisiler.find((p) => p.ad === "Ayşe");
  assert.deepEqual([ayse.mesaj, ayse.cevapDk, ayse.baslatma], [2, 4, 1]);
  assert.equal(ozetle(m, "Ali").toplam, 1);
});

test("rekorlar ve ödüller", () => {
  const o = ozetle(ayristir("01.01.2026 02:00 - Ali: hahaha nasılsın?\n01.01.2026 02:01 - Ali: orada mısın\n02.01.2026 08:00 - Ayşe: günaydın\n06.01.2026 12:00 - Ali: https://ornek.com"));
  assert.deepEqual([o.enUzunSeri, o.sessizlik, o.ilkGun], [2, 3, "2026-01-01"]);
  const ali = o.kisiler[0];
  assert.deepEqual([ali.gece, ali.soru, ali.gulme, ali.link, ali.ustUste], [2, 1, 1, 1, 2]);
  const kazanan = Object.fromEntries(oduller(o.kisiler).map((x) => [x.ad, x.kisi]));
  assert.deepEqual([kazanan["Gece kuşu"], kazanan["Erkenci"]], ["Ali", "Ayşe"]);
});

test("grup adı kişi sayılmaz", () => {
  const m = ayristir([
    "[1.02.2026, 09:00:00] oris mango: \u200eMesajlar ve aramalar uçtan uca şifrelidir.",
    "[1.02.2026, 09:00:01] oris mango: \u200eBu grubu siz oluşturdunuz",
    "[1.02.2026, 09:00:02] oris mango: \u200eAli sizi ekledi",
    "[1.02.2026, 09:01:00] Ali: selam",
    "\u200e[1.02.2026, 09:02:00] Ayşe: \u200egörüntü dahil edilmedi",
  ].join("\n"));
  assert.deepEqual(m.map((x) => x.kisi), ["Ali", "Ayşe"]);
  assert.equal(m[1].medya, true);
});

test("işaretsiz bildirim de grup adını kişi yapmaz", () => {
  const m = ayristir("1.02.2026 09:00 - oris mango: Ali sizi ekledi\n1.02.2026 09:01 - Ali: selam");
  assert.deepEqual(m.map((x) => x.kisi), ["Ali"]);
});
