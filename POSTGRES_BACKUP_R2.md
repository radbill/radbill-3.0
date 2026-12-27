# Dokumentasi Teknis & SOP: Backup Otomatis PostgreSQL RadBill ke Cloudflare R2

Dokumen ini berisi panduan arsitektur, konfigurasi, jadwal otomatisasi, serta Standard
Operating Procedure (SOP) Disaster Recovery (Restore) untuk database PostgreSQL RadBill
yang dipasang oleh Installer (PostgreSQL native di host Linux, peer authentication).

Jika PostgreSQL berjalan di container (`compose.postgresql.yml`), lihat bagian
[6. Catatan untuk PostgreSQL di Docker](#6-catatan-untuk-postgresql-di-docker).

---

## 1. Ringkasan Sistem

| Komponen | Spesifikasi / Konfigurasi |
| :--- | :--- |
| **Database Engine** | PostgreSQL native di host Linux (dipasang Installer) |
| **Nama Database / Role** | `radbill` / `radbill` (owner) |
| **Format Backup** | Custom Archive Compressed (`-Fc`) via `pg_dump` sebagai user `postgres` |
| **Yang dikecualikan** | Isi tabel cache ACS UNLOGGED (`acs_device_documents`, `acs_device_sync_cache`, `acs_unsupported_paths`); strukturnya tetap ikut |
| **Penyimpanan Lokal** | `/var/backups/radbill/daily/` (Retensi: 7 hari) |
| **Penyimpanan Cloud** | Cloudflare R2 (S3-Compatible), bucket privat tanpa enkripsi tambahan |
| **Bucket / Folder R2** | `<NAMA_BUCKET>` / `radbill/` |
| **Remote rclone** | `r2` |
| **Yang di-backup** | Database `radbill` + konfigurasi `/etc/radbill` + data `/var/lib/radbill` |
| **Jadwal Eksekusi** | Crontab harian pukul 02:00 |
| **File Script** | `/usr/local/sbin/radbill-backup-db.sh` |
| **File Log** | `/var/log/radbill/backup-db.log` |

> **Kenapa bukan di `/opt/radbill/bin`?**
> Folder `/opt/radbill` dikelola oleh Installer dan Updater. Script backup disimpan di
> `/usr/local/sbin` agar tidak ikut tertimpa atau terhapus saat update aplikasi.

> **Kenapa folder `daily/`?**
> Updater RadBill juga membuat `pg_dump` sebelum update di
> `/var/backups/radbill/<timestamp>-before-<versi>/`. Backup harian dipisahkan ke
> `daily/` agar rotasi 7 hari tidak menghapus backup milik Updater.

---

## 2. Diagram Alur Kerja Backup

```mermaid
flowchart TD
    A["Cron Daemon 02:00"] -->|Jalankan Script| B["/usr/local/sbin/radbill-backup-db.sh"]
    B --> C["pg_dump -Fc --no-unlogged-table-data radbill"]
    C --> D["Simpan ke /var/backups/radbill/daily/*.dump"]
    B --> E["tar /etc/radbill + /var/lib/radbill"]
    D --> F["rclone copy ke r2:BUCKET/radbill/db"]
    E --> G["rclone copy ke r2:BUCKET/radbill/files"]
    F --> H["Rotasi Lokal: Hapus file > 7 hari"]
    G --> H
    H --> I["Rotasi R2: Hapus objek > 30 hari"]
    I --> J["Tulis status ke /var/log/radbill/backup-db.log"]
```

---

## 3. Konfigurasi Sistem

### A. Persiapan Paket

```bash
sudo apt install -y postgresql-client curl
```

**Pasang rclone dari situs resmi, bukan dari `apt`.** Paket `rclone` di repo Ubuntu
tertinggal jauh (misalnya v1.60 di Ubuntu 26.04) dan menghasilkan error
`NotImplemented: Not Implemented (501)` saat upload ke R2. Untuk server ARM64
(Armbian/Orange Pi/STB):

```bash
sudo apt remove -y rclone        # jika sebelumnya terpasang dari apt
cd /tmp
curl -fLO https://downloads.rclone.org/rclone-current-linux-arm64.deb
sudo dpkg -i rclone-current-linux-arm64.deb
rm rclone-current-linux-arm64.deb
rclone version
```

Untuk server x86_64, ganti `arm64` menjadi `amd64`. Versi yang sudah diuji: v1.76.1.

`postgresql-client` biasanya sudah terpasang oleh Installer. Pastikan versi `pg_dump`
sama atau lebih baru dari versi server PostgreSQL:

```bash
pg_dump --version
sudo -u postgres psql -Atc "SHOW server_version;"
```

### B. Membuat API Token Cloudflare R2

1. Buat bucket di dashboard Cloudflare → **R2** → **Create bucket**, misalnya `radbill-backup`.
2. **R2** → **Manage R2 API Tokens** → **Create API Token**.
3. Pilih izin **Object Read & Write**, batasi hanya ke bucket backup tersebut.
4. Catat **Access Key ID**, **Secret Access Key**, dan **Account ID** (endpoint).

### C. Konfigurasi Rclone (`/root/.config/rclone/rclone.conf`)

Jalankan `rclone config` sebagai `root`, atau tulis langsung file berikut. Jika folder
belum ada (nano menampilkan `Directory '/root/.config/rclone' does not exist`), buat
dulu foldernya:

```bash
mkdir -p /root/.config/rclone
chmod 700 /root/.config/rclone
nano /root/.config/rclone/rclone.conf
```

Isi file:

```ini
[r2]
type = s3
provider = Cloudflare
region = auto
access_key_id = <R2_ACCESS_KEY_ID>
secret_access_key = <R2_SECRET_ACCESS_KEY>
endpoint = https://<ACCOUNT_ID>.r2.cloudflarestorage.com
acl = private
no_check_bucket = true
```

> **Catatan:**
> Parameter `no_check_bucket = true` wajib disertakan jika R2 API Token menggunakan izin
> **Object Read & Write** (bukan Admin) agar rclone tidak ditolak saat mencoba menjalankan
> operasi `CreateBucket`.

Batasi izin file konfigurasi:

```bash
chmod 600 /root/.config/rclone/rclone.conf
```

> **PENTING — jaga kerahasiaan access key R2.**
> Backup disimpan di R2 **tanpa enkripsi**. Isinya data pelanggan dan `radbill.env`
> yang memuat `JWT_SECRET` serta `CREDENTIAL_ENCRYPTION_KEY`. Siapa pun yang memegang
> access key R2 dapat mengunduh dan membaca backup. Karena itu:
> - buat token R2 khusus backup, hanya untuk bucket ini (jangan token Admin);
> - jangan bagikan `rclone.conf` atau token tersebut;
> - jika token bocor, segera hapus/rotasi token di dashboard Cloudflare.

Uji koneksi (ganti `<NAMA_BUCKET>` dengan nama bucket Anda, misalnya `radbill3`):

```bash
echo test > /tmp/coba.txt
rclone copy /tmp/coba.txt r2:<NAMA_BUCKET>/radbill/db
rclone ls r2:<NAMA_BUCKET>/radbill
rclone delete r2:<NAMA_BUCKET>/radbill/db/coba.txt
rm /tmp/coba.txt
```

Jika `rclone ls` menampilkan `db/coba.txt`, koneksi sudah benar.

> **Catatan:** `rclone lsd r2:` (melihat daftar semua bucket) akan gagal dengan
> `AccessDenied 403` bila token hanya diberi akses ke satu bucket. Ini normal dan
> justru lebih aman; script backup tidak membutuhkan izin tersebut.

### D. Tabel ACS yang Tidak Ikut Backup

Parameter modem dari ACS TR-069 bawaan bisa sangat besar (sekitar 1,5 MB per ONT).
Data ini hanya **cache** dan disimpan di tabel `UNLOGGED`, sehingga dikecualikan
dengan opsi `pg_dump --no-unlogged-table-data` (opsi yang sama dengan Updater):

| Tabel | Ikut backup? | Keterangan |
| :--- | :--- | :--- |
| `acs_device_documents`, `acs_device_sync_cache` | Struktur saja | Cache dokumen parameter & ringkasan sync modem, dibaca ulang saat Inform berikutnya |
| `acs_unsupported_paths` | Struktur saja | Cache path yang tidak didukung modem |
| `acs_devices` | **Ya** | Berisi kredensial Connection Request terenkripsi per modem |
| `acs_org_settings`, `acs_tasks`, `acs_faults` | **Ya** | Konfigurasi dan riwayat ACS |

Opsi ini hanya berlaku jika kedua tabel cache benar-benar `UNLOGGED`. Database yang
menjalankan migrasi `0035` sebelum tabel tersebut dibuat UNLOGGED mungkin masih
berupa tabel biasa, sehingga cache tetap ikut ter-backup. Periksa sekali:

```bash
sudo -u postgres psql -d radbill -Atc \
  "SELECT relname, relpersistence FROM pg_class WHERE relname IN ('acs_device_documents','acs_device_sync_cache','acs_unsupported_paths');"
```

Nilai `u` berarti UNLOGGED (benar). Jika masih `p`, ubah dengan:

```sql
ALTER TABLE acs_device_documents SET UNLOGGED;
ALTER TABLE acs_device_sync_cache SET UNLOGGED;
ALTER TABLE acs_unsupported_paths SET UNLOGGED;
```

Setelah restore, kedua tabel cache kosong dan ini normal: halaman parameter modem
akan terisi kembali setelah setiap modem melakukan Inform. Detail lengkap ada di
[docs/ACS_TR069.md](docs/ACS_TR069.md#penyimpanan-dan-backup).

---

### E. Script Backup (`/usr/local/sbin/radbill-backup-db.sh`)

```bash
#!/bin/bash
set -euo pipefail
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

# ================= Konfigurasi =================
DB_NAME="radbill"
BACKUP_DIR="/var/backups/radbill/daily"
DATE=$(date +"%Y-%m-%d_%H%M%S")
DB_FILE="${BACKUP_DIR}/${DB_NAME}_${DATE}.dump"
FILES_FILE="${BACKUP_DIR}/${DB_NAME}-files_${DATE}.tar.gz"
R2_REMOTE="r2:<NAMA_BUCKET>/radbill/"   # garis miring di akhir wajib ada
LOCAL_RETENTION_DAYS=7   # Hapus backup di server lokal jika > 7 hari
R2_RETENTION_DAYS=30     # Hapus backup di Cloudflare R2 jika > 30 hari
LOCK_FILE="/run/radbill-backup-db.lock"
# ===============================================

# Cegah dua proses backup berjalan bersamaan
exec 9>"${LOCK_FILE}"
if ! flock -n 9; then
    echo "[$(date)] Backup lain masih berjalan, keluar."
    exit 1
fi

# 1. Siapkan folder backup lokal (hanya root yang boleh membaca)
mkdir -p "${BACKUP_DIR}"
chown root:root "${BACKUP_DIR}"
chmod 0700 "${BACKUP_DIR}"
umask 077

echo "[$(date)] Memulai backup database: ${DB_NAME}..."

# 2. Dump database sebagai user postgres (peer auth, tanpa password).
#    pg_dump menulis ke stdout dan file dibuat oleh root, karena user postgres
#    tidak punya akses ke /var/backups/radbill (folder milik root).
#    --no-unlogged-table-data: isi tabel cache ACS (acs_device_documents,
#    acs_device_sync_cache, acs_unsupported_paths) tidak ikut, hanya strukturnya.
#    Cache dibaca ulang dari modem pada Inform berikutnya.
#    Dump ditulis ke .part dulu agar file setengah jadi tidak dianggap backup valid.
trap 'rm -f "${DB_FILE}.part"' EXIT
runuser -u postgres -- pg_dump -Fc --no-unlogged-table-data -d "${DB_NAME}" > "${DB_FILE}.part"

# Validasi: file dump harus bisa dibaca pg_restore (tanpa koneksi database)
pg_restore --list "${DB_FILE}.part" > /dev/null
mv "${DB_FILE}.part" "${DB_FILE}"
echo "[$(date)] Backup database berhasil: ${DB_FILE} ($(du -h "${DB_FILE}" | cut -f1))"

# 3. Arsipkan konfigurasi dan data file aplikasi
#    /etc/radbill     : radbill.env (JWT_SECRET, CREDENTIAL_ENCRYPTION_KEY, dll.)
#    /var/lib/radbill : lampiran pelanggan, branding, lisensi
tar -czf "${FILES_FILE}" --ignore-failed-read /etc/radbill /var/lib/radbill
chmod 0600 "${FILES_FILE}"
echo "[$(date)] Arsip file berhasil: ${FILES_FILE} ($(du -h "${FILES_FILE}" | cut -f1))"

# 4. Upload ke Cloudflare R2
echo "[$(date)] Mengunggah ke Cloudflare R2..."
rclone copy "${DB_FILE}" "${R2_REMOTE}db"
rclone copy "${FILES_FILE}" "${R2_REMOTE}files"
echo "[$(date)] Berhasil diunggah ke R2."

# 5. Rotasi lokal: hapus file yang lebih dari 7 hari
find "${BACKUP_DIR}" -type f \( -name "${DB_NAME}_*.dump" -o -name "${DB_NAME}-files_*.tar.gz" \) \
    -mtime +${LOCAL_RETENTION_DAYS} -delete

# 6. Rotasi R2: hapus objek yang lebih dari 30 hari
rclone delete --min-age ${R2_RETENTION_DAYS}d "${R2_REMOTE}db"
rclone delete --min-age ${R2_RETENTION_DAYS}d "${R2_REMOTE}files"

echo "[$(date)] Proses backup dan rotasi selesai dengan sukses!"
```

Izin eksekusi file:

```bash
sudo chown root:root /usr/local/sbin/radbill-backup-db.sh
sudo chmod 0750 /usr/local/sbin/radbill-backup-db.sh
```

Uji sekali secara manual (sekaligus simulasi environment `cron` yang `PATH`-nya minim)
sebelum dijadwalkan:

```bash
sudo env -i HOME=/root PATH=/usr/bin:/bin /usr/local/sbin/radbill-backup-db.sh
```

---

### F. Penjadwalan Otomatis (`crontab -e`)

Entri crontab pada user `root` (`sudo crontab -e`):

```cron
0 2 * * * /usr/local/sbin/radbill-backup-db.sh >> /var/log/radbill/backup-db.log 2>&1
```

> **Catatan Zona Waktu:**
> Waktu eksekusi mengacu pada jam server. Cek zona waktu server menggunakan `timedatectl`.
> Jika server menggunakan zona waktu `Asia/Jakarta` (WIB), crontab `0 2 * * *` akan
> berjalan pada pukul 02:00 dini hari WIB.

> **Catatan Log:**
> Log backup tidak perlu dibersihkan manual. Installer sudah memasang
> `radbill-logrotate.timer` dengan aturan `/var/log/radbill/*.log` di
> `/etc/radbill/logrotate.conf`, sehingga `backup-db.log` ikut dipotong, dikompres,
> dan log lama dihapus otomatis bersama log RadBill lainnya. Cek dengan:
>
> ```bash
> head -1 /etc/radbill/logrotate.conf
> ```
>
> Hasilnya harus `/var/log/radbill/*.log {`.

---

## 4. Standard Operating Procedure (SOP) Restore / Pemulihan Database

Format `-Fc` (*PostgreSQL Custom Format*) memungkinkan pemulihan yang cepat dan
fleksibel menggunakan utility bawaan `pg_restore`.

> **Sebelum restore, selalu hentikan service RadBill** agar tidak ada proses yang
> menulis ke database selama pemulihan, lalu buat backup kondisi saat ini sebagai
> jaring pengaman:
>
> ```bash
> sudo systemctl stop radbill-api radbill-worker radbill-radius radbill-acs radbill-whatsapp-gateway
> sudo /usr/local/sbin/radbill-backup-db.sh
> ```
>
> `radbill-acs` hanya ada jika ACS TR-069 bawaan diaktifkan; abaikan error jika unit
> tersebut tidak ada.

### Skenario 1: Restore dari File Lokal (Tersedia dalam 7 Hari Terakhir)

1. Cek daftar file backup lokal yang tersedia:
   ```bash
   sudo ls -la /var/backups/radbill/daily/
   ```

2. Hentikan service RadBill (lihat catatan di atas).

3. Jalankan restore:
   ```bash
   sudo -u postgres pg_restore --clean --if-exists -d radbill < /var/backups/radbill/daily/<NAMA_FILE>.dump
   ```

4. Jalankan kembali service:
   ```bash
   sudo systemctl start radbill-api radbill-worker radbill-radius radbill-acs radbill-whatsapp-gateway
   ```

---

### Skenario 2: Restore dari Cloudflare R2 (Disaster Recovery)

Jika server rusak total atau data lokal sudah terhapus:

1. **Siapkan server baru** dengan menjalankan Installer RadBill versi yang sama
   (atau lebih baru) dengan versi saat backup dibuat. Installer akan membuat user
   `radbill`, role dan database `radbill`, serta service systemd.

2. **Pasang rclone dan buat ulang remote `r2`** (bagian 3.C) dengan access key R2.

3. **Lihat daftar file yang tersimpan di R2:**
   ```bash
   rclone ls r2:<NAMA_BUCKET>/radbill/db
   rclone ls r2:<NAMA_BUCKET>/radbill/files
   ```

4. **Unduh file backup yang diinginkan:**
   ```bash
   sudo mkdir -p /root/restore
   rclone copy r2:<NAMA_BUCKET>/radbill/db/<NAMA_FILE>.dump /root/restore/
   rclone copy r2:<NAMA_BUCKET>/radbill/files/<NAMA_FILE_FILES>.tar.gz /root/restore/
   ```

5. **Hentikan service RadBill:**
   ```bash
   sudo systemctl stop radbill-api radbill-worker radbill-radius radbill-acs radbill-whatsapp-gateway
   ```

6. **Pulihkan konfigurasi dan file aplikasi.** Langkah ini penting: tanpa
   `CREDENTIAL_ENCRYPTION_KEY` yang sama, kredensial terenkripsi di database (NAS,
   gateway, dll.) tidak bisa dibaca.
   ```bash
   sudo cp -a /etc/radbill /etc/radbill.fresh-install    # simpan hasil install baru
   sudo tar -xzf /root/restore/<NAMA_FILE_FILES>.tar.gz -C /
   ```
   Bandingkan `/etc/radbill/radbill.env` dengan `/etc/radbill.fresh-install/radbill.env`
   bila ada variabel baru dari versi Installer yang lebih baru.

7. **Restore database:**
   ```bash
   sudo -u postgres pg_restore --clean --if-exists -d radbill < /root/restore/<NAMA_FILE>.dump
   ```

8. **Jalankan service dan verifikasi:**
   ```bash
   sudo systemctl start radbill-api radbill-worker radbill-radius radbill-acs radbill-whatsapp-gateway
   sudo systemctl status radbill-api --no-pager
   sudo journalctl -u radbill-api -n 100 --no-pager
   ```
   Saat startup, API menjalankan migrasi skema sehingga backup dari versi lama akan
   dinaikkan ke skema versi terpasang. Tabel cache ACS (`acs_device_documents`,
   `acs_device_sync_cache`, `acs_unsupported_paths`) kosong setelah restore dan terisi lagi saat modem Inform.

9. **Bersihkan file sementara:**
   ```bash
   sudo rm -rf /root/restore
   ```

> **Penjelasan opsi `pg_restore`:**
> - `--clean`: Menghapus objek database lama sebelum me-restore objek baru.
> - `--if-exists`: Mencegah error jika tabel atau objek belum ada saat proses pembersihan.
> - `-d radbill`: Menentukan target nama database tujuan.
>
> Restore dijalankan sebagai `postgres`, sehingga kepemilikan objek tetap kembali ke
> role `radbill` seperti saat backup dibuat.

---

## 5. Pemeliharaan dan Troubleshooting

### Memeriksa Riwayat Log Backup
```bash
sudo tail -n 50 /var/log/radbill/backup-db.log
# Jika backup-db.log kosong karena sudah di-rotate oleh logrotate:
sudo zcat -f /var/log/radbill/backup-db.log* | tail -n 50
```

### Menjalankan Backup Manual
Kapan pun dibutuhkan (misal sebelum migrasi server atau perubahan besar):
```bash
sudo /usr/local/sbin/radbill-backup-db.sh
```

Updater RadBill sudah membuat `pg_dump` sendiri sebelum update di
`/var/backups/radbill/<timestamp>-before-<versi>/radbill.pgdump`, tetapi file itu
hanya tersimpan lokal dan tidak dikirim ke R2.

### Uji Restore Berkala (disarankan sebulan sekali)
Backup yang tidak pernah diuji belum tentu bisa dipulihkan. Uji ke database sementara
tanpa mengganggu produksi:
```bash
sudo -u postgres createdb radbill_restore_test
sudo -u postgres pg_restore -d radbill_restore_test --no-owner < /var/backups/radbill/daily/<NAMA_FILE>.dump
sudo -u postgres psql -d radbill_restore_test -c "\dt"
sudo -u postgres dropdb radbill_restore_test
```

### Memeriksa Kuota / File di Cloudflare R2
```bash
# Cek daftar file (nama asli, sudah didekripsi)
rclone ls r2:<NAMA_BUCKET>/radbill

# Cek total ukuran storage yang terpakai
rclone size r2:<NAMA_BUCKET>/radbill
```

### Masalah Umum

| Gejala | Penyebab & Solusi |
| :--- | :--- |
| `runuser: command not found` di log cron | `PATH` bawaan `cron` hanya `/usr/bin:/bin` (tanpa `/usr/sbin`). Pastikan baris `export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"` ada di atas script backup. |
| `pg_dump: error: server version mismatch` | Versi `pg_dump` lebih lama dari server. Pasang `postgresql-client` versi yang sesuai. |
| `NotImplemented: Not Implemented` (501) saat upload | rclone dari `apt` terlalu lama. Pasang versi resmi (bagian 3.A). |
| `AccessDenied` saat `rclone lsd r2:` | Normal jika token dibatasi ke satu bucket. Uji dengan `rclone ls r2:<NAMA_BUCKET>/radbill`. |
| `AccessDenied` saat `rclone copy` | Token R2 tidak punya izin ke bucket, atau `no_check_bucket = true` belum diset. |
| `Backup lain masih berjalan` | Proses sebelumnya masih jalan atau macet. Cek `ps aux \| grep radbill-backup`. |
| File masuk ke folder lokal, bukan ke R2 | `R2_REMOTE` tidak diawali `r2:`. Pastikan formatnya `r2:<NAMA_BUCKET>/radbill/`. |
| Disk penuh | Kurangi `LOCAL_RETENTION_DAYS`, atau hapus backup Updater lama di `/var/backups/radbill/`. |

---

## 6. Catatan untuk PostgreSQL di Docker

Jika database berjalan dari `compose.postgresql.yml` (bukan native), ganti langkah dump
dan restore pada script dan SOP:

```bash
# Backup (ganti baris pg_dump di script; pg_restore --list dijalankan di host atau dihapus)
docker compose -f compose.postgresql.yml exec -T postgres \
    pg_dump -U radbill -Fc --no-unlogged-table-data -d radbill > "${DB_FILE}.part"

# Restore
docker compose -f compose.postgresql.yml exec -T postgres \
    pg_restore -U radbill --clean --if-exists -d radbill < /tmp/<NAMA_FILE>.dump
```

Sesuaikan nama service (`postgres`) dan user dengan isi `compose.postgresql.yml`.
Pada mode ini baris `runuser -u postgres -- pg_dump ...` di script diganti dengan
perintah `docker compose ... pg_dump ... > "${DB_FILE}.part"` di atas.
