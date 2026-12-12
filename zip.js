// Küçük zip okuyucu: arşivdeki sohbet .txt dosyasını tarayıcının kendi açıcısıyla çıkarır.
const SINIR = 100 * 1024 * 1024;

export async function zipMetni(tampon) {
  const v = new DataView(tampon);
  let son = tampon.byteLength - 22;
  while (son >= 0 && v.getUint32(son, true) !== 0x06054b50) son -= 1;
  if (son < 0) throw new Error("Geçerli bir zip dosyası değil");

  let konum = v.getUint32(son + 16, true);
  const adaylar = [];
  for (let i = 0; i < v.getUint16(son + 10, true); i += 1) {
    const adUzunluk = v.getUint16(konum + 28, true);
    const ad = new TextDecoder().decode(new Uint8Array(tampon, konum + 46, adUzunluk));
    if (/\.txt$/i.test(ad)) {
      adaylar.push({ ad, yontem: v.getUint16(konum + 10, true), boyut: v.getUint32(konum + 20, true),
        acikBoyut: v.getUint32(konum + 24, true), yerel: v.getUint32(konum + 42, true) });
    }
    konum += 46 + adUzunluk + v.getUint16(konum + 30, true) + v.getUint16(konum + 32, true);
  }
  const d = adaylar.find((a) => /_chat|whatsapp/i.test(a.ad)) || adaylar[0];
  if (!d) throw new Error("Zip içinde .txt dosyası yok");
  if (d.acikBoyut > SINIR) throw new Error("Sohbet dosyası çok büyük");

  const bas = d.yerel + 30 + v.getUint16(d.yerel + 26, true) + v.getUint16(d.yerel + 28, true);
  const veri = new Uint8Array(tampon, bas, d.boyut);
  if (d.yontem === 0) return new TextDecoder().decode(veri);
  if (d.yontem !== 8) throw new Error("Desteklenmeyen sıkıştırma türü");
  const akis = new Blob([veri]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Response(akis).text();
}
