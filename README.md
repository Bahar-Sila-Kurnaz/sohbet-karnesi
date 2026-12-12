# Sohbet Karnesi 📊

WhatsApp sohbet dışa aktarımını (`.txt` veya `.zip`) tarayıcıda analiz eden web uygulaması.

**Canlı site:** https://bahar-sila-kurnaz.github.io/sohbet-karnesi/

## Neler gösterir?

- Kişi başına mesaj, kelime, medya sayısı, sohbeti başlatma ve cevap süresi
- Saat, gün ve ay dağılımı
- En çok kullanılan kelimeler ve emojiler
- Kişiye göre filtreleme

## Gizlilik

Dosya yalnızca tarayıcıda işlenir. Sayfa dış kütüphane kullanmaz ve güvenlik politikası (CSP) ağ isteklerini engeller.

## Geliştirme

```bash
npm test
python -m http.server 8000 --bind 127.0.0.1
```
