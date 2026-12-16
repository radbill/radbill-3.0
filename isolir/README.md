# Contoh Halaman Isolir RadBill

Contoh halaman yang ditampilkan kepada pelanggan PPPoE yang sedang diisolir
(di-suspend). Silakan unduh, ubah sesuai identitas ISP Anda, lalu pasang di
server RadBill.

## Isi folder

| File | Fungsi |
| --- | --- |
| `index.html` | Isi halaman: nama ISP, pesan, cara pembayaran, kontak |
| `style.css` | Tampilan: warna, ukuran, tata letak |
| `logo.svg` | Logo contoh; ganti dengan logo Anda |

## Cara mengedit

1. Buka `index.html` dengan editor teks (Notepad++, VS Code, dll.).
2. Cari komentar `UBAH:` lalu ganti teks di bawahnya: nama ISP, rekening,
   alamat, nomor telepon, dan jam layanan.
3. Ganti `logo.svg` dengan logo Anda. Jika memakai `.png` atau `.jpg`, ubah
   juga `src="logo.svg"` di `index.html`.
4. Ubah warna utama di bagian `:root` pada `style.css`, misalnya
   `--primary: #4775ed;`.
5. Pratinjau dengan membuka `index.html` langsung di browser (klik dua kali).

### Aturan penting

- **Jangan memakai file dari domain lain** (Google Fonts, CDN, gambar dari
  internet, script analitik). Pelanggan yang diisolir hanya bisa menjangkau IP
  server RadBill, jadi file dari luar tidak akan termuat.
- Simpan semua file (gambar, CSS) di folder ini dan rujuk dengan **path
  relatif**, misalnya `src="logo.png"` atau `href="style.css"`.
- Subfolder boleh dipakai, misalnya `src="img/banner.jpg"`.
- File atau folder yang namanya diawali titik (misalnya `.git`) tidak akan
  disajikan.
- Link ke portal pelanggan atau halaman pembayaran hanya berfungsi bila
  domainnya mengarah ke IP server RadBill yang sama, bukan lewat Cloudflare
  proxy atau tunnel.
- Saat diisolir, WhatsApp dan aplikasi lain tidak bisa dipakai lewat jaringan
  pelanggan. Tampilkan nomor telepon agar pelanggan bisa menghubungi Anda lewat
  telepon, SMS, atau jaringan lain.

## Cara memasang di server RadBill

1. Salin isi folder ini ke server, misalnya ke `/opt/radbill/isolir/`:

   ```bash
   sudo install -d -m 0755 /opt/radbill/isolir
   sudo cp -R ./* /opt/radbill/isolir/
   sudo chmod -R a+rX /opt/radbill/isolir
   ```

   File `README.md` boleh ikut tersalin; file ini tidak ditampilkan ke
   pelanggan kecuali dibuka langsung lewat `/README.md`. Hapus bila tidak perlu.

2. Aktifkan halaman isolir di `/etc/radbill/radbill.env`:

   ```bash
   ISOLIR_HTTP_ADDR=:8090
   ISOLIR_WEB_DIR=/opt/radbill/isolir
   ```

3. Restart API (hanya perlu saat pertama kali mengaktifkan):

   ```bash
   sudo systemctl restart radbill-api
   ```

4. Di dashboard RadBill, buka **Pengaturan PPPoE → Skrip MikroTik untuk isolir
   PPPoE**, isi **URL halaman isolir** dengan `http://<IP server RadBill>:8090/`,
   lalu salin dan jalankan skripnya di MikroTik.

5. Buka firewall server untuk port 8090 dari rentang pool isolir saja. Contoh
   dengan `ufw` (sesuaikan rentang IP pool isolir Anda):

   ```bash
   sudo ufw allow from 10.90.250.0/24 to any port 8090 proto tcp
   ```

Setelah terpasang, perubahan pada file di `/opt/radbill/isolir/` langsung tampil
tanpa restart. Pembaruan RadBill tidak akan menimpa folder ini.

## Cara kerja singkat

- Alamat `/` menampilkan `index.html`.
- Alamat lain yang bukan file di folder ini dialihkan ke `/`, karena pelanggan
  yang diisolir bisa datang dari URL apa saja.
- Halaman tidak disimpan di cache browser, sehingga tidak tertinggal setelah
  layanan pelanggan aktif kembali.
- Bila `index.html` tidak ditemukan, RadBill menampilkan halaman isolir bawaan.
