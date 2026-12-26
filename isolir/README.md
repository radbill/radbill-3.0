# Halaman Isolir RadBill

Halaman isolir sederhana, bersih, dan modern untuk pelanggan PPPoE berstatus `suspend` (disajikan melalui `ISOLIR_HTTP_ADDR`, default `:8090` dengan `ISOLIR_WEB_DIR=isolir`).

## Cara Kustomisasi

1. Edit [config.js](config.js) untuk mengganti nama ISP, tagline, poin solusi, nomor WhatsApp/telepon CS, dan teks footer. Perubahan langsung tampil tanpa restart server.
2. Untuk menggunakan logo sendiri, letakkan file gambar (mis. `logo.png`) di folder `isolir/` ini, lalu isi `brand.logoFile: "logo.png"` pada `config.js`.
3. Semua aset bersifat **100% lokal (offline-ready)** tanpa CDN eksternal agar tetap tampil normal saat akses internet pelanggan dibatasi.
