/**
 * Konfigurasi Aplikasi Cash Clearance & Dana Sharing
 * --------------------------------------------------
 * Tempelkan URL Web App Google Apps Script Anda di APPS_SCRIPT_URL.
 * Jika dibiarkan kosong (""), aplikasi otomatis berjalan dalam Mode Demo (Mock Data)
 * sehingga seluruh fitur UI, input, dan export Excel dapat langsung diuji.
 */
window.APP_CONFIG = {
  APPS_SCRIPT_URL: "",

  // Path file template Excel di root folder proyek
  TEMPLATE_PATH: "./template.xlsx",

  // Daftar PJ & pemetaan default ke Kategori Dana
  PJ_LIST: [
    { name: "Anjas", defaultCategory: "Gizidat", role: "Tim Gizidat" },
    { name: "Arip", defaultCategory: "Gizidat", role: "Tim Gizidat" },
    { name: "Mirza", defaultCategory: "Zymuno", role: "Tim Zymuno" },
    { name: "Yoga", defaultCategory: "Zymuno", role: "Tim Zymuno" },
    { name: "Veni", defaultCategory: "Admin", role: "Admin Operasional" },
    { name: "Mia", defaultCategory: "CS", role: "Customer Service" }
  ],

  // Daftar kategori/divisi pada Dashboard & Form
  CATEGORIES: [
    { key: "Gizidat", label: "Gizidat", subtitle: "PJ: Anjas + Arip", color: "emerald" },
    { key: "Zymuno", label: "Zymuno", subtitle: "PJ: Mirza + Yoga", color: "blue" },
    { key: "Admin", label: "Admin", subtitle: "PJ: Veni", color: "violet" },
    { key: "CS", label: "CS", subtitle: "PJ: Mia", color: "cyan" },
    { key: "Leader", label: "Leader", subtitle: "Kategori Khusus Leader", color: "amber" },
    { key: "Dana Cadangan", label: "Dana Cadangan", subtitle: "Alokasi Dana Cadangan", color: "slate" }
  ],

  // Pengaturan kompresi foto nota di browser
  IMAGE_COMPRESSION: {
    maxWidth: 1200,
    quality: 0.85,
    mimeType: "image/jpeg"
  },

  // Konfigurasi pemetaan sheet ExcelJS
  EXCEL: {
    mainSheetName: "FM Cash Clearance",
    dateCell: "F8",
    startRow: 14,
    lampiranSheetName: "Lampiran Nota",
    // Fallback kolom Lampiran Nota jika header tidak terdeteksi otomatis dari template.xlsx
    lampiranFallback: {
      startRow: 5,
      columns: {
        no: 1,          // A
        tanggal: 2,     // B
        keterangan: 3,  // C
        nominal: 4,     // D
        jumlahOrang: 5, // E
        nota: 6         // F
      }
    }
  }
};
