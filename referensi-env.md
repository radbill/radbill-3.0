# Referensi Environment Variable (`.env`) RadBill

Dokumen ini menjelaskan fungsi seluruh environment variable yang digunakan oleh aplikasi RadBill dan seluruh layanan pendampingnya (`api`, `worker`, `radius`, `acs`, `radbill-agent`, `radbill-update-agent`, `whatsapp-gateway`, `Updater`, `Installer`, `license_manager`, serta frontend `web` dan `customer-web`).

> [!IMPORTANT]
> Dokumen ini disusun berdasarkan konfigurasi bawaan aplikasi dan contoh `.env.example`. Jangan pernah menyimpan atau membagikan nilai rahasia produksi (seperti `DATABASE_URL`, `JWT_SECRET`, `CREDENTIAL_ENCRYPTION_KEY`, token agent, atau API key) ke repository atau dokumen publik.

---

## Ringkasan Cara Kerja Pembacaan `.env`

| Komponen / Binary | Keterangan |
| --- | --- |
| API, Worker, ACS, WhatsApp Gateway | Membaca `.env` jika ada; environment proses yang sudah di-set lebih diprioritaskan. |
| RADIUS Server (`radius-server`) | Membaca `.env` lalu `conf/.env`. Validasi ketat saat startup. |
| License Manager (`license-server`) | Membaca `.env` khusus layanan server lisensi (terpisah dari API klien). |
| Agent & Updater (`radbill-agent`, `radbill-update-agent`, `Updater`) | Membaca environment proses (umumnya dipasok lewat `EnvironmentFile=` pada unit systemd). |
| Frontend Web & Portal Pelanggan | Variabel `VITE_*` dibaca saat build frontend. |

---

## 1. Aplikasi Inti, Logging & HTTP Server

| Variabel | Default (Kode) | Format / Contoh | Fungsi |
| --- | --- | --- | --- |
| `APP_ENV` | `development` | `development` / `production` | Mode lingkungan aplikasi; memengaruhi perilaku default tertentu seperti `FTTH_ALLOW_PUBLIC_OSM`. |
| `APP_VERSION` | `development` | `3.0.1.31` | Label versi aplikasi yang dilaporkan oleh API dan status sistem. |
| `LOG_FORMAT` | `json` | `json` / `text` | Format output log terstruktur (`slog`). |
| `LOG_LEVEL` | `info` (contoh `.env.example`: `warn`) | `debug`, `info`, `warn`, `error` | Tingkat verbositas log. |
| `HTTP_ADDR` | `:8080` | `:8080`, `127.0.0.1:8080` | Alamat dan port HTTP server API utama RadBill. |
| `PUBLIC_APP_URL` | `""` (contoh: `http://localhost:8080`) | URL lengkap | URL publik frontend/aplikasi yang dapat diakses pengguna (dipakai untuk link email/notifikasi/callback). |
| `PUBLIC_API_URL` | `""` (contoh: `http://localhost:8080`) | URL lengkap | URL publik endpoint API backend. |
| `TRUSTED_PROXY_CIDRS` | `""` | `127.0.0.1/32,10.0.0.0/8` | Daftar CIDR reverse proxy tepercaya (dipisah koma) untuk membaca IP klien dari header proxy. |

---

## 2. Halaman Isolir Pelanggan PPPoE

Disajikan pada port HTTP terpisah untuk pelanggan yang berstatus `suspend`. Isi folder `ISOLIR_WEB_DIR` dapat diubah tanpa restart.

| Variabel | Default (Kode) | Format / Contoh | Fungsi |
| --- | --- | --- | --- |
| `ISOLIR_HTTP_ADDR` | `""` (contoh: `:8090`) | `:8090` | Alamat dan port HTTP halaman isolir. Kosongkan untuk menonaktifkan. |
| `ISOLIR_WEB_DIR` | `isolir` | Path direktori | Lokasi aset statis (`index.html`, CSS, gambar) halaman isolir. Path relatif dicari di sebelah binary API lalu working directory. |

---

## 3. Database PostgreSQL

Digunakan oleh API, Worker, ACS, dan `radius`.

| Variabel | Default (Kode) | Format / Contoh | Fungsi |
| --- | --- | --- | --- |
| `DB_DRIVER` | `pgx` | `pgx` | Driver database (`pgx`). |
| `DATABASE_URL` | `""` (wajib) | `postgres://user:pass@127.0.0.1:5432/radbill?sslmode=disable` | Connection string PostgreSQL. Pada `radius`, wajib menggunakan skema `postgres://` atau `postgresql://`. |
| `DB_MAX_OPEN_CONNS` | `25` | Integer | Jumlah maksimum koneksi database terbuka dalam pool. |
| `DB_MAX_IDLE_CONNS` | `10` | Integer | Jumlah maksimum koneksi idle yang disimpan dalam pool. |
| `DB_CONN_MAX_LIFETIME` | `30m` | Durasi (`30m`, `1h`) | Masa hidup maksimum sebuah koneksi sebelum ditutup dan dibuat ulang. |
| `DB_CONN_MAX_IDLE_TIME` | `5m` | Durasi (`5m`) | Lama maksimum koneksi boleh idle sebelum ditutup. |
| `DB_PING_TIMEOUT` | `5s` | Durasi (`5s`) | Batas waktu pengecekan koneksi awal (`ping`) saat startup. |

---

## 4. Keamanan, Autentikasi & Enkripsi

| Variabel | Default (Kode) | Format / Contoh | Fungsi |
| --- | --- | --- | --- |
| `JWT_SECRET` | `change-me` | String acak panjang | Kunci penandatanganan token JWT sesi. **Wajib diganti** di produksi. |
| `CREDENTIAL_ENCRYPTION_KEY` | `""` | String acak (berbeda dari `JWT_SECRET`) | Kunci enkripsi untuk kredensial sensitif (NAS, secret, ACS Connection Request). **Wajib** di API, Worker, dan `radius` (tidak boleh kosong atau `change-me`). |
| `CUSTOMER_AUTH_OTP_BYPASS` | `false` | `true` / `false` | Mengaktifkan bypass verifikasi OTP login portal pelanggan (**hanya untuk dev/testing**, jangan aktifkan di produksi). |
| `CUSTOMER_AUTH_OTP_BYPASS_CODE` | `""` | Kode OTP statis | Kode OTP statis yang diterima bila `CUSTOMER_AUTH_OTP_BYPASS=true`. |

---

## 5. Organisasi Default, Admin Awal & Penyimpanan File

| Variabel | Default (Kode) | Format / Contoh | Fungsi |
| --- | --- | --- | --- |
| `DEFAULT_ORG_ID` | `default-org` | String ID | ID organisasi bawaan yang dibuat saat inisialisasi awal. |
| `DEFAULT_ORG_NAME` | `Default Organization` | String | Nama tampilan organisasi bawaan. |
| `DEFAULT_ORG_SLUG` | `default` | Slug huruf kecil | Slug unik organisasi bawaan. |
| `DEFAULT_ADMIN_USERNAME` | Nilai `DEFAULT_ORG_SLUG` | String | Username akun admin awal. |
| `DEFAULT_ADMIN_EMAIL` | `admin@local.test` | Email | Email akun admin awal. |
| `DEFAULT_ADMIN_PASSWORD` | `change-me` | Password kuat | Password akun admin awal. **Wajib diganti** sebelum deploy produksi. |
| `BRANDING_STORAGE_DIR` | `data/organization-branding` | Path direktori | Direktori penyimpanan logo/ikon branding organisasi. |
| `CUSTOMER_ATTACHMENT_STORAGE_DIR` | `data/customer-attachments` | Path direktori | Direktori penyimpanan lampiran berkas pelanggan. |
| `BRANDING_MAX_UPLOAD_BYTES` | `2097152` (2 MiB) | Integer (byte) | Batas ukuran maksimum unggahan file branding. |
| `ORGANIZATION_HARD_DELETE_RETENTION` | `720h` (30 hari) | Durasi | Masa tunggu setelah organisasi diarsipkan sebelum penghapusan permanen (*hard delete*) diizinkan. |
| `RADIUS_HOTSPOT_ACCOUNT_LIMIT` | `100000` | Integer (`0` = tanpa batas) | Batas jumlah akun hotspot yang belum diarsipkan per organisasi. Pembuatan/generate/import ditolak jika melampaui batas. |

---

## 6. Server RADIUS

Validasi batas nilai dan budget memori (maksimum 512 MiB untuk gabungan queue + cache duplikat) diterapkan saat startup.

| Variabel | Default (Kode) | Rentang / Format | Fungsi |
| --- | --- | --- | --- |
| `RADIUS_AUTH_ADDR` | `:1812` | Host:port UDP | Alamat bind paket autentikasi RADIUS (kosongkan host untuk dual-stack IPv6+IPv4 bila didukung). |
| `RADIUS_ACCT_ADDR` | `:1813` | Host:port UDP | Alamat bind paket accounting RADIUS. |
| `RADIUS_METRICS_ADDR` | `127.0.0.1:9191` | Host:port HTTP | Alamat endpoint internal metrik & `/statusz` server RADIUS. **Wajib diisi**. |
| `RADIUS_WORKERS` | `8` | `1–64` | Jumlah worker pemroses paket RADIUS. |
| `RADIUS_AUTH_QUEUE_SIZE` | `1024` | `1–65536` | Kapasitas antrean paket autentikasi. |
| `RADIUS_ACCT_QUEUE_SIZE` | `1024` | `1–65536` | Kapasitas antrean paket accounting. |
| `RADIUS_AUTH_WEIGHT` | `3` | `1–100` | Bobot penjadwalan (prioritas) antrean Auth dibanding Acct. |
| `RADIUS_ACCT_WEIGHT` | `1` | `1–100` | Bobot penjadwalan antrean Accounting. |
| `RADIUS_SCHEDULER_MAX_WAIT_MS` | `250` | `1–60000` (ms) | Waktu tunggu maksimum penjadwal agar satu jenis antrean tidak mengalami *starvation*. |
| `RADIUS_MAX_QUEUE_RESIDENCE_MS` | `500` | `10–60000` (ms) | Batas umur maksimum paket di dalam antrean sebelum di-drop. |
| `RADIUS_DUP_CACHE_SIZE` | `8192` | `64–262144` | Jumlah entri maksimum cache deteksi paket duplikat/retransmit. |
| `RADIUS_DUP_CACHE_TTL_SEC` | `15` | `5–30` (detik) | Masa simpan entri pada cache duplikat. |
| `RADIUS_DB_CONNECT_TIMEOUT_SEC` | `3` | `1–60` (detik) | Batas waktu koneksi database dari server RADIUS. |
| `RADIUS_DB_STATEMENT_TIMEOUT_MS` | `2000` | `100–600000` (ms) | Batas waktu eksekusi query SQL pada server RADIUS. |
| `RADIUS_SHUTDOWN_DRAIN_SEC` | `15` | `1–300` (detik) | Waktu tunggu *graceful shutdown* untuk menguras antrean paket aktif. |
| `RADIUS_SOCKET_RCVBUF_BYTES` | `4194304` (4 MiB) | `65536–maxint` (byte) | Ukuran receive buffer socket UDP RADIUS. |
| `RADIUS_REQUIRE_MESSAGE_AUTHENTICATOR` | `false` | `true` / `false` | Opsi untuk mewajibkan atribut 80 `Message-Authenticator` setelah semua NAS mendukungnya (saat ini belum dibaca oleh binary server RADIUS). |

---

## 7. Worker Otomatisasi Billing, Notifikasi & Scheduled Jobs

### 7.1 Runtime & Monitoring Status Sistem

| Variabel | Default (Kode) | Format / Contoh | Fungsi |
| --- | --- | --- | --- |
| `WORKER_HTTP_ADDR` | `:8091` | `:8091` | Endpoint HTTP internal worker untuk health, readiness, `/statusz`, dan metrik Prometheus. |
| `WORKER_WATCHDOG_INTERVAL` | `15s` | Durasi | Interval sampling watchdog & metrik resource worker. |
| `WORKER_SHUTDOWN_TIMEOUT_SECONDS` | `20` | Integer (detik) | Batas waktu *graceful shutdown* worker. |
| `SYSTEM_STATUS_WORKER_URL` | `http://127.0.0.1:8091/statusz` | URL HTTP | URL `/statusz` worker yang dipolling oleh API untuk dashboard status sistem. |
| `SYSTEM_STATUS_RADIUS_URL` | `http://127.0.0.1:9191/statusz` | URL HTTP | URL `/statusz` RADIUS yang dipolling oleh API untuk dashboard status sistem. |
| `SYSTEM_STATUS_ACS_URL` | Otomatis dari `ACS_NBI_ADDR` (`http://<addr>/healthz`) | URL HTTP atau `off`/`disabled`/`none`/`false` | URL healthcheck ACS untuk dashboard status sistem. Isi `off`/`false` untuk menonaktifkan pengecekan. |
| `SYSTEM_STATUS_TIMEOUT` | `2s` | Durasi | Timeout request HTTP saat API memeriksa status layanan pendamping. |

### 7.2 Otomatisasi Billing, Addon, Plan Change & RADIUS Expiry

| Variabel | Default (Kode) | Format | Fungsi |
| --- | --- | --- | --- |
| `BILLING_AUTOMATION_INTERVAL_SECONDS` | `300` (5 menit) | Detik | Interval sweep siklus hidup invoice. |
| `BILLING_AUTOMATION_BATCH_SIZE` | `100` | Integer | Jumlah maksimum langganan/invoice yang dimuat per batch. |
| `BILLING_AUTOMATION_BATCH_PAUSE` | `50ms` | Durasi | Jeda kooperatif setelah satu batch penuh selesai agar tidak membebani DB. |
| `BILLING_AUTOMATION_CONCURRENCY` | `2` (maks `32`) | Integer | Jumlah organisasi yang diproses paralel untuk otomatisasi billing. |
| `INVOICE_CATCHUP_MAX_PERIODS` | `24` | Integer | Batas maksimum periode invoice yang dikejar dalam satu proses catch-up langganan. |
| `SUBSCRIPTION_ADDON_INTERVAL_SECONDS` | `60` | Detik | Interval sweep otomatisasi addon langganan. |
| `SUBSCRIPTION_PLAN_CHANGE_INTERVAL_SECONDS` | `60` | Detik | Interval sweep perubahan paket terjadwal. |
| `SUBSCRIPTION_PLAN_CHANGE_CONCURRENCY` | `2` (maks `32`) | Integer | Jumlah organisasi paralel untuk proses perubahan paket terjadwal. |
| `RADIUS_EXPIRY_INTERVAL_SECONDS` | `300` (5 menit) | Detik | Interval sinkronisasi akun RADIUS yang sudah kedaluwarsa. |
| `RADIUS_EXPIRY_CONCURRENCY` | `2` (maks `32`) | Integer | Jumlah organisasi paralel untuk sinkronisasi akun RADIUS kedaluwarsa. |

### 7.3 Pengiriman Notifikasi (Dispatcher & Rate Limit)

| Variabel | Default (Kode) | Rentang / Format | Fungsi |
| --- | --- | --- | --- |
| `NOTIFICATION_DISPATCH_CONCURRENCY` | `4` (maks `32`) | Integer | Jumlah organisasi paralel dalam loop pengiriman notifikasi. |
| `NOTIFICATION_DISPATCH_INTERVAL_SECONDS` | `5` | Detik | Interval polling antrean notifikasi yang siap dikirim. |
| `NOTIFICATION_DISPATCH_BATCH_SIZE` | `25` | Integer | Jumlah maksimum notifikasi yang diklaim per siklus. |
| `NOTIFICATION_DISPATCH_RATE_LIMIT_PER_SECOND` | `5` | `1–1000` | Batas kecepatan kirim notifikasi per detik per proses worker. |
| `NOTIFICATION_DISPATCH_BURST` | `10` | `1–1000` | Ukuran lonjakan (*burst*) yang diizinkan sebelum rate limit stabil berlaku. |
| `NOTIFICATION_TENANT_MIN_INTERVAL_SECONDS` | `5` | `>= 0` (detik, `0` = nonaktif) | Jeda minimum antar pengiriman notifikasi untuk tenant/organisasi yang sama. |
| `NOTIFICATION_TEMPORARY_ERROR_BUDGET` | `3` | `1–100` | Batas toleransi error sementara dari provider sebelum sisa batch dijeda. |
| `NOTIFICATION_TEMPORARY_ERROR_COOLDOWN_SECONDS` | `60` | `> 0` (detik) | Lama jeda (*cooldown*) setelah error budget sementara habis. |

### 7.4 Scheduled Jobs (Planner, Dispatcher & Timeout)

| Variabel | Default (Kode) | Format | Fungsi |
| --- | --- | --- | --- |
| `SCHEDULED_JOB_PLANNER_INTERVAL_SECONDS` | `60` | Detik | Interval planner menjadwalkan job harian/berkala. |
| `SCHEDULED_JOB_DISPATCH_INTERVAL_SECONDS` | `5` | Detik | Interval dispatcher umum (fallback). |
| `SCHEDULED_JOB_DISPATCH_BATCH_SIZE` | `25` | Integer | Batas batch dispatcher umum sekaligus fallback batas atas kompatibilitas lama. |
| `SCHEDULED_JOB_INVOICE_DISPATCH_INTERVAL_SECONDS` | `5` | Detik | Interval polling job pembuatan invoice (`INVOICE`). |
| `SCHEDULED_JOB_INVOICE_DISPATCH_BATCH_SIZE` | `1` | Integer | Jumlah job invoice yang diambil per siklus. |
| `SCHEDULED_JOB_LIFECYCLE_DISPATCH_INTERVAL_SECONDS` | `5` | Detik | Interval polling job siklus hidup langganan (`LIFECYCLE`). |
| `SCHEDULED_JOB_LIFECYCLE_DISPATCH_BATCH_SIZE` | `5` | Integer | Jumlah job lifecycle yang diambil per siklus. |
| `SCHEDULED_JOB_REMINDER_DISPATCH_INTERVAL_SECONDS` | `5` | Detik | Interval polling job pengingat tagihan (`REMINDER`). |
| `SCHEDULED_JOB_REMINDER_DISPATCH_BATCH_SIZE` | `25` | Integer | Jumlah job reminder yang diambil per siklus. |
| `SCHEDULED_JOB_RADIUS_DISPATCH_INTERVAL_SECONDS` | `5` | Detik | Interval polling job sinkronisasi RADIUS (`RADIUS`). |
| `SCHEDULED_JOB_RADIUS_DISPATCH_BATCH_SIZE` | `25` | Integer | Jumlah job sinkronisasi RADIUS yang diambil per siklus. |
| `SCHEDULED_JOB_INVOICE_TIMEOUT` | `30m` | Durasi | Timeout per percobaan untuk job pembuatan invoice. |
| `SCHEDULED_JOB_LIFECYCLE_TIMEOUT` | `30m` | Durasi | Timeout per percobaan untuk job siklus hidup langganan. |
| `SCHEDULED_JOB_REMINDER_TIMEOUT` | `5m` | Durasi | Timeout per percobaan untuk job pengingat invoice. |
| `SCHEDULED_JOB_RADIUS_SYNC_TIMEOUT` | `5m` | Durasi | Timeout per percobaan untuk job sinkronisasi RADIUS. |

---

## 8. Pembersihan Sesi Stale & Retensi Histori `radacct`

### 8.1 Pembersihan Sesi Stale

| Variabel | Default (Kode) | Format | Fungsi |
| --- | --- | --- | --- |
| `RADIUS_STALE_SESSION_ENABLED` | `true` | `true` / `false` | Mengaktifkan pembersihan otomatis sesi accounting yang menggantung (*stale*). |
| `RADIUS_STALE_SESSION_SWEEP_INTERVAL` | `10m` | Durasi | Interval pemeriksaan sesi stale. |
| `RADIUS_STALE_SESSION_DEFAULT_ACCT_INTERVAL` | `10m` | Durasi | Asumsi interval `Acct-Interim-Update` bila tidak tersedia dari NAS/sesi. |
| `RADIUS_STALE_SESSION_MULTIPLIER` | `2` | Integer | Pengali interval accounting sebelum sesi dianggap terlambat update. |
| `RADIUS_STALE_SESSION_GRACE` | `5m` | Durasi | Masa tenggang tambahan sebelum sesi stale ditutup. |
| `RADIUS_STALE_SESSION_BATCH_SIZE` | `500` | Integer | Jumlah sesi maksimum yang ditutup per batch. |
| `RADIUS_STALE_SESSION_MAX_BATCHES` | `10` | Integer | Jumlah maksimum batch per siklus sweep. |
| `RADIUS_STALE_SESSION_CONCURRENCY` | `2` (maks `32`) | Integer | Jumlah organisasi yang diproses paralel untuk cleanup sesi stale. |

### 8.2 Retensi Histori `radacct`

> [!WARNING]
> Fitur ini menghapus permanen sesi `radacct` yang sudah selesai dan lebih tua dari N hari (dengan pengecualian keamanan untuk hotspot/akun berkuota yang belum diarsipkan). Pastikan kebijakan retensi sesuai kebutuhan audit sebelum mengaktifkannya.

| Variabel | Default (Kode) | Format | Fungsi |
| --- | --- | --- | --- |
| `RADIUS_ACCT_RETENTION_ENABLED` | `false` | `true` / `false` | Mengaktifkan penghapusan permanen histori `radacct` lama. |
| `RADIUS_ACCT_RETENTION_DAYS` | `180` | Integer (hari) | Masa simpan histori `radacct` selesai sebelum boleh dihapus. |
| `RADIUS_ACCT_RETENTION_INTERVAL` | `24h` | Durasi | Interval eksekusi sweep retensi. |
| `RADIUS_ACCT_RETENTION_BATCH_SIZE` | `5000` | Integer | Jumlah baris yang dihapus per batch. |
| `RADIUS_ACCT_RETENTION_MAX_BATCHES` | `20` | Integer | Batas maksimum batch per siklus sweep. |
| `RADIUS_ACCT_RETENTION_BATCH_PAUSE` | `200ms` | Durasi | Jeda antar batch penghapusan untuk menjaga beban I/O database. |

---

## 9. Push Notification Firebase (FCM)

### 9.1 Kredensial & Aktivasi FCM

Saat `FCM_ENABLED=true`, seluruh variabel `FIREBASE_*` dan kredensial Firebase Admin wajib tersedia agar startup readiness check push notification lulus.

| Variabel | Default (Kode) | Fungsi |
| --- | --- | --- |
| `FCM_ENABLED` | `false` | Mengaktifkan channel push notification Firebase Cloud Messaging. |
| `FIREBASE_WEB_API_KEY` | `""` | API key proyek web Firebase. |
| `FIREBASE_AUTH_DOMAIN` | `""` | Domain autentikasi Firebase (`<project>.firebaseapp.com`). |
| `FIREBASE_PROJECT_ID` | `""` | ID proyek Firebase. |
| `FIREBASE_STORAGE_BUCKET` | `""` | Nama storage bucket Firebase. |
| `FIREBASE_MESSAGING_SENDER_ID` | `""` | Sender ID FCM dari konsol Firebase. |
| `FIREBASE_APP_ID` | `""` | App ID aplikasi web Firebase. |
| `FIREBASE_VAPID_PUBLIC_KEY` | `""` | Public key VAPID untuk web push subscription. |
| `GOOGLE_APPLICATION_CREDENTIALS` | `""` | Path file JSON service account Firebase Admin SDK (alternatif: Application Default Credentials / workload identity). |

### 9.2 Housekeeping & Pruning Token Push (Worker)

Loop housekeeping `push-installation-cleanup` berjalan otomatis pada proses `worker` untuk menonaktifkan token *stale* yang sudah lama tidak aktif/berhasil terkirim, lalu menghapus permanen baris instalasi nonaktif yang melewati masa retensi.

| Variabel | Default (Kode) | Format | Fungsi |
| --- | --- | --- | --- |
| `PUSH_INSTALLATION_CLEANUP_ENABLED` | `true` | `true` / `false` | Mengaktifkan loop housekeeping pembersihan token push FCM di worker. |
| `PUSH_INSTALLATION_CLEANUP_INTERVAL` | `6h` | Durasi | Interval eksekusi sweep pembersihan token push. |
| `PUSH_INSTALLATION_STALE_DAYS` | `180` | Integer (hari, min `1`) | Batas hari tanpa aktivitas (`last_seen_at` & `last_success_at`) sebelum token aktif ditandai nonaktif (`stale`). |
| `PUSH_INSTALLATION_INACTIVE_RETENTION_DAYS` | `90` | Integer (hari, min `1`) | Masa retensi baris token nonaktif (`active = FALSE`) sebelum dihapus permanen dari database. |
| `PUSH_INSTALLATION_CLEANUP_BATCH_SIZE` | `500` | Integer | Jumlah maksimum baris yang diproses per batch per organisasi. |
| `PUSH_INSTALLATION_CLEANUP_MAX_BATCHES` | `20` | Integer | Batas maksimum batch per organisasi dalam satu siklus sweep. |
| `PUSH_INSTALLATION_CLEANUP_BATCH_PAUSE` | `100ms` | Durasi | Jeda antar batch pembersihan untuk menjaga beban I/O database. |

---

## 10. WhatsApp Gateway

Gateway bersifat opsional. API, worker, dan proses gateway wajib memakai `WHATSAPP_GATEWAY_TOKEN` yang sama (minimal 32 karakter).

| Variabel | Default (Kode) | Format / Contoh | Fungsi |
| --- | --- | --- | --- |
| `WHATSAPP_GATEWAY_URL` | `""` (contoh: `http://127.0.0.1:8097`) | URL HTTP | URL gateway WhatsApp yang dihubungi oleh API dan worker. |
| `WHATSAPP_GATEWAY_TOKEN` | `""` | String acak >= 32 karakter | Token autentikasi bersama antara gateway, API, dan worker. |
| `WHATSAPP_GATEWAY_ADDR` | `127.0.0.1:8097` | Host:port | Alamat bind HTTP server layanan WhatsApp gateway. |
| `WHATSAPP_GATEWAY_DATA_DIR` | `data/whatsapp-gateway` | Path direktori | Direktori penyimpanan sesi/database perangkat WhatsApp. |
| `WHATSAPP_GATEWAY_DEVICE_NAME` | `RadBill` | String | Nama perangkat companion yang tampil di aplikasi WhatsApp tertaut. |
| `WHATSAPP_BOT_API_URL` | `""` (fallback ke port lokal `HTTP_ADDR`) | URL HTTP | Origin URL API RadBill untuk callback bot WhatsApp. |
| `WHATSAPP_CHAT_MEDIA_DIR` | `data/whatsapp-chat-media` | Path direktori | Direktori penyimpanan lampiran media chat WhatsApp. |

---

## 11. Peta / Basemap FTTH

Menggunakan URL style MapLibre/MapTiler atau endpoint TileJSON `*/tiles.json`, atau URL raster tile langsung.

| Variabel | Default (Kode) | Fungsi |
| --- | --- | --- |
| `FTTH_MAP_STYLE_URL` | `""` | URL style peta dasar (mode jalan/vektor). |
| `FTTH_TERRAIN_STYLE_URL` | `""` | URL style peta topografi/terrain. |
| `FTTH_TERRAIN_TILE_URL` | `""` | URL raster tile terrain langsung (opsional jika `FTTH_TERRAIN_STYLE_URL` kosong). |
| `FTTH_SATELLITE_STYLE_URL` | `""` | URL style peta citra satelit. |
| `FTTH_SATELLITE_TILE_URL` | `""` | URL raster tile satelit langsung (opsional jika `FTTH_SATELLITE_STYLE_URL` kosong). |
| `FTTH_ALLOW_PUBLIC_OSM` | `true` saat `APP_ENV=development`, selain itu `false` | Mengizinkan fallback ke tile publik OpenStreetMap bila style/tile kustom belum diisi. |

---

## 12. Cloudflare Turnstile (CAPTCHA)

CAPTCHA otomatis aktif jika **kedua** key (`TURNSTILE_SITE_KEY` dan `TURNSTILE_SECRET_KEY`) diisi.

| Variabel | Default (Kode) | Fungsi |
| --- | --- | --- |
| `TURNSTILE_SITE_KEY` | `""` | Site key publik Cloudflare Turnstile untuk widget frontend. |
| `TURNSTILE_SECRET_KEY` | `""` | Secret key server-side untuk verifikasi token Turnstile. |
| `TURNSTILE_VERIFY_URL` | `https://challenges.cloudflare.com/turnstile/v0/siteverify` | Endpoint verifikasi token Turnstile. |
| `TURNSTILE_TIMEOUT` | `5s` | Batas waktu HTTP request ke endpoint verifikasi Turnstile. |

---

## 13. Sistem Lisensi RadBill

### 13.1 Sisi Aplikasi Klien (API RadBill)

License gate hanya berlaku pada API administratif; Worker dan RADIUS tidak membaca variabel ini.

| Variabel | Default (Kode) | Fungsi |
| --- | --- | --- |
| `RADBILL_LICENSE_SERVER_URL` | `""` | URL server verifikasi lisensi. |
| `RADBILL_LICENSE_MANAGER_URL` | `""` | URL portal/manager lisensi. |
| `RADBILL_LICENSE_KEY` | `""` | Kunci lisensi instalasi RadBill. |
| `RADBILL_LICENSE_PUBLIC_KEY` | `""` | Public key Ed25519 (64 karakter hex) dari `server.keys` License Manager untuk validasi tanda tangan lisensi. |
| `RADBILL_LICENSE_CACHE_FILE` | `data/license/license.cache` | Lokasi file cache status lisensi lokal. |
| `RADBILL_LICENSE_INSTALLATION_ID_FILE` | `data/license/installation-id` | Lokasi file penyimpan ID unik instalasi. |
| `RADBILL_LICENSE_GRACE_PERIOD` | `72h` | Masa tenggang operasional offline saat server lisensi tidak terjangkau. |
| `RADBILL_LICENSE_CHECK_INTERVAL` | `1h` | Interval pengecekan ulang status lisensi ke server. |
| `RADBILL_LICENSE_REQUEST_TIMEOUT` | `10s` | Timeout permintaan HTTP ke server lisensi. |

### 13.2 Sisi Server Lisensi (License Manager)

Hanya relevan bila Anda menjalankan layanan server lisensi.

| Variabel | Default (Kode) | Fungsi |
| --- | --- | --- |
| `LICENSE_SERVER_ADDR` | `:9000` (atau dari `PORT`) | Alamat listen utama server lisensi. |
| `PORT` | `""` | Fallback port jika `LICENSE_SERVER_ADDR` tidak diisi. |
| `LICENSE_SERVER_ADMIN_ADDR` | `""` | Alamat listen terpisah khusus endpoint admin lisensi (opsional). |
| `LICENSE_SERVER_CLIENT_ADDR` | `""` | Alamat listen terpisah khusus portal klien lisensi (opsional). |
| `LICENSE_SERVER_VERIFY_ADDR` | `""` | Alamat listen terpisah khusus endpoint verifikasi lisensi (opsional). |
| `ADMIN_USER` | `""` (wajib saat `Validate()`) | Username admin License Manager. |
| `ADMIN_PASS` | `""` (wajib >= 12 karakter, bukan default) | Password admin License Manager. |
| `RADBILL_API_KEY` | `""` (wajib >= 32 karakter) | API key bersama untuk otentikasi komunikasi lisensi. |
| `LICENSE_SERVER_DISABLE_TOKEN_MISMATCH` | `false` | Mematikan pemeriksaan kecocokan token (jangan aktifkan di produksi). |
| `LICENSE_SERVER_SECURE_COOKIES` | `false` | Mengaktifkan atribut cookie `Secure` (aktifkan bila memakai HTTPS). |
| `RESET_COOLDOWN_HOURS` | `24` | Jeda minimum (jam) antar permintaan reset instalasi lisensi. |
| `LICENSE_FILE_PATH` | `licenses.json` | Lokasi file penyimpanan data lisensi. |
| `LICENSE_SETTINGS_FILE_PATH` | `settings.json` | Lokasi file penyimpanan pengaturan server lisensi. |
| `LICENSE_KEY_FILE_PATH` | `server.keys` | Lokasi file pasangan kunci Ed25519 penandatangan lisensi. |
| `RESEND_API_KEY` | `""` | API key Resend untuk pengiriman email dari License Manager. |
| `RESEND_FROM_EMAIL` | `""` | Alamat email pengirim Resend. |
| `RESEND_FROM_NAME` | `License Manager` | Nama pengirim email Resend. |

---

## 14. WireGuard & Firewall Agent (`radbill-agent`)

### 14.1 Konfigurasi di API RadBill (Client)

| Variabel | Default (Kode) | Fungsi |
| --- | --- | --- |
| `RADBILL_AGENT_URL` | `""` (contoh: `http://127.0.0.1:9091`) | URL `radbill-agent`. Kosongkan untuk menonaktifkan provisioning WireGuard/firewall otomatis. |
| `RADBILL_AGENT_TOKEN` | `""` | Token Bearer autentikasi ke `radbill-agent`. **Wajib** diisi pada proses agent. |
| `RADBILL_AGENT_TIMEOUT` | `10s` | Timeout permintaan HTTP dari API ke `radbill-agent`. |

### 14.2 Konfigurasi pada Proses `radbill-agent`

| Variabel | Default (Kode) | Fungsi |
| --- | --- | --- |
| `RADBILL_AGENT_HTTP_ADDR` | `127.0.0.1:9091` | Alamat bind HTTP API agent (disarankan tetap loopback). |
| `RADBILL_AGENT_INTERFACES` | `wg0` | Daftar interface WireGuard yang diizinkan dikelola (dipisah koma). |
| `RADBILL_AGENT_WG_BINARY` | `wg` | Path/nama binary `wg`. |
| `RADBILL_AGENT_WG_QUICK_BINARY` | `wg-quick` | Path/nama binary `wg-quick`. |
| `RADBILL_AGENT_NFT_BINARY` | `nft` | Path/nama binary `nft` (nftables) untuk manajemen firewall RADIUS. |
| `RADBILL_AGENT_SYSTEMCTL_BINARY` | `systemctl` | Path/nama binary `systemctl` untuk metrik/restart layanan terkelola. |
| `RADBILL_AGENT_FIREWALL_STATE` | `/var/lib/radbill-agent/radius-firewall.json` | File desired state firewall RADIUS yang disimpan atomik dan dipulihkan saat boot. |
| `NOTIFY_SOCKET` | Diatur otomatis oleh systemd | Socket `sd_notify` untuk memberi sinyal `READY=1` ke systemd setelah firewall dipulihkan. |

---

## 15. Update Agent & GitHub Updater (`radbill-update-agent` & `Updater`)

Digunakan untuk integrasi menu **Platform > Pembaruan Sistem**.

| Variabel | Default (Kode) | Fungsi |
| --- | --- | --- |
| `RADBILL_UPDATE_AGENT_URL` | `""` (contoh: `http://127.0.0.1:9092`) | URL `radbill-update-agent` yang dipanggil oleh API RadBill. |
| `RADBILL_UPDATE_AGENT_TOKEN` | `""` | Token autentikasi bersama antara API dan `radbill-update-agent`. **Wajib** pada proses agent. |
| `RADBILL_UPDATE_AGENT_CLIENT_TIMEOUT` | `10s` | Timeout request HTTP dari API ke `radbill-update-agent`. |
| `RADBILL_UPDATE_AGENT_HTTP_ADDR` | `127.0.0.1:9092` | Alamat bind HTTP server `radbill-update-agent`. |
| `RADBILL_UPDATE_AGENT_STATE` | `/var/lib/radbill-update/state.json` | Lokasi file state status pembaruan RadBill (`whatsapp.json` disimpan di folder yang sama). |
| `RADBILL_UPDATE_AGENT_TIMEOUT` | `30m` | Batas waktu eksekusi proses pembaruan RadBill. |
| `RADBILL_UPDATE_CHECK_INTERVAL` | `24h` | Interval pengecekan otomatis pembaruan RadBill. |
| `RADBILL_WHATSAPP_CHECK_INTERVAL` | `24h` | Interval pengecekan otomatis pembaruan binary `whatsapp-updater`. |
| `RADBILL_UPDATE_COMMAND` | `/usr/local/sbin/radbill-update` | Path command/launcher pembaruan yang diizinkan dijalankan oleh agent root. |
| `RADBILL_GITHUB_REPOSITORY` | `""` | Repository GitHub (`owner/repo`) sumber rilis untuk `Updater --check-online`. |
| `RADBILL_GITHUB_API_URL` | `https://api.github.com` | Base URL GitHub API (berguna bila memakai proxy/GitHub Enterprise). |
| `RADBILL_GITHUB_TOKEN_FILE` | `/etc/radbill/github-token` | Path file token GitHub read-only untuk akses repository private. |

---

## 16. Built-in ACS TR-069 (`acs`)

| Variabel | Default (Kode) | Format / Contoh | Fungsi |
| --- | --- | --- | --- |
| `ACS_CWMP_ADDR` | `:7547` | `:7547`, `127.0.0.1:7547` | Alamat bind endpoint CWMP yang dihubungi oleh modem/CPE TR-069. |
| `ACS_NBI_ADDR` | `127.0.0.1:7557` | `127.0.0.1:7557` | Alamat bind Northbound Interface (NBI) yang diakses oleh RadBill API. |
| `ACS_TRUST_PROXY` | `false` | `true` / `false` | Set `true` hanya bila port CWMP berada di belakang reverse proxy (nginx) agar membaca header `X-Forwarded-For`. |
| `ACS_PUBLIC_URL` | `""` | `https://acs.isp.com` | URL publik ACS yang dicetak pada output perintah CLI `acs org` untuk dikonfigurasi pada modem. |

---

## 17. Frontend Web (`web` & `customer-web`)

Dibaca saat proses **build** oleh Vite (`import.meta.env`).

| Variabel | Default (Kode) | Proyek | Fungsi |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | `/api` | `web` (Admin Dashboard) | Base URL API backend yang dipanggil oleh admin frontend. |
| `VITE_API_URL` | `/api` | `customer-web` (Portal Pelanggan) | Base URL API backend yang dipanggil oleh portal pelanggan. |

---

## 18. AI Assistant (CS AI WhatsApp — Platform Default)

Digunakan oleh API RadBill sebagai kredensial LLM default level server/platform untuk organisasi yang memilih mode kredensial **`platform`** (Hybrid). Organisasi yang memilih mode **`byok`** menggunakan kredensial terenkripsi masing-masing (dienkripsi dengan `CREDENTIAL_ENCRYPTION_KEY`).

| Variabel | Default (Kode) | Format / Contoh | Fungsi |
| --- | --- | --- | --- |
| `AI_PLATFORM_PROVIDER` | `gemini` | `gemini` / `openai_compatible` | Provider LLM default level platform untuk AI Assistant. |
| `AI_PLATFORM_BASE_URL` | `""` | `https://api.openai.com/v1`, `http://127.0.0.1:11434/v1` | Base URL opsional untuk endpoint `openai_compatible` atau server model lokal/self-hosted (Ollama, vLLM, OpenRouter, Groq). |
| `AI_PLATFORM_MODEL` | `gemini-2.5-flash` | `gemini-2.5-flash`, `gpt-4o-mini`, `llama3.1` | Nama model LLM default level platform. |
| `AI_PLATFORM_API_KEY` | `""` | String rahasia API key | API key provider LLM default level platform. Wajib diisi untuk mode `platform` (kecuali endpoint lokal `openai_compatible` dengan `AI_PLATFORM_BASE_URL` yang tidak membutuhkan API key). |

---
