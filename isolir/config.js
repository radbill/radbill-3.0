/**
 * Konfigurasi Halaman Isolir RadBill
 * ----------------------------------
 * Ubah data di bawah ini sesuai identitas ISP Anda.
 * Perubahan langsung tampil tanpa perlu restart server API.
 *
 * Catatan:
 * - Pelanggan yang sedang diisolir hanya bisa mengakses IP server RadBill.
 * - Jangan memakai URL gambar/font/script dari internet (CDN).
 * - Untuk memakai logo sendiri, taruh file gambar (mis. "logo.png") di
 *   folder isolir ini lalu isi `logoFile: "logo.png"`.
 */
window.ISOLIR_CONFIG = {
  brand: {
    name: "RadBill",
    tagline: "Radius & Billing",
    // Kosongkan "" untuk logo bawaan, atau isi nama file lokal mis. "logo.png"
    logoFile: ""
  },

  content: {
    badge: "Status: Layanan Diisolir",
    headline: "Layanan internet Anda untuk sementara sedang diisolir",
    subheadline:
      "Akses internet dibatasi sementara karena terdapat tagihan yang belum diselesaikan.",
    solutionHeading: "Ini solusi buat Anda:",
    solutions: [
      "Lakukan pembayaran tagihan melalui channel pembayaran resmi yang tersedia.",
      "Selalu simpan atau screenshot bukti pembayaran Anda.",
      "Layanan aktif otomatis dalam 1–5 menit setelah lunas. Jika belum aktif, kirim bukti bayar ke CS kami."
    ],
    bannerText:
      "Sudah bayar tepat waktu, tapi layanan masih terisolir? Hubungi layanan pelanggan kami."
  },

  support: {
    whatsapp: "0812-3456-7890",
    hours: "07.00 – 22.00 WIB"
  },

  footer: {
    left: "RadBill Billing System",
    right: "#BillingRadius"
  }
};
