# Cash Clearance & Dana Sharing

Aplikasi web statis (HTML5 + Tailwind CSS CDN + Vanilla JavaScript + ExcelJS) yang siap di-deploy ke **Cloudflare Pages** tanpa konfigurasi build, terintegrasi dengan **Google Apps Script**, **Google Sheets**, dan **Google Drive**.

---

## Struktur Proyek

```text
├── index.html          # UI utama (Desktop Sidebar + Mobile Bottom Nav)
├── config.js           # URL Web App Apps Script & pemetaan PJ/Divisi/Excel
├── mock-data.js        # Data simulasi otomatis (aktif saat APPS_SCRIPT_URL kosong)
├── app.js              # Logika Dashboard, Kompresi Nota Canvas, & Export ExcelJS
├── template.xlsx       # File template Excel Anda (sheet: FM Cash Clearance & Lampiran Nota)
├── backend/
│   └── Code.gs         # Script Google Apps Script (Web App API)
└── README.md
```

> **Catatan Penting:** Letakkan file `template.xlsx` milik Anda di root folder proyek (sejajar dengan `index.html`).

---

## 1. Mode Demo (Preview Lokal Sekarang Juga)

Selama `APPS_SCRIPT_URL` di `config.js` masih kosong (`""`), aplikasi otomatis berjalan dalam **Mode Demo Lokal**:
- Data transaksi & jatah bulanan menggunakan data contoh di `localStorage`.
- Input pengajuan baru, kompresi foto nota, dan tampilan "Lihat Nota" langsung berfungsi.
- Untuk mengetes **Download Excel**, jalankan lewat local HTTP server (bukan `file://`) agar browser mengizinkan `fetch('./template.xlsx')`:
  ```bash
  npx serve .
  ```
  atau gunakan ekstensi **Live Server** di VS Code.

---

## 2. Setup Backend Google Apps Script

1. **Siapkan Google Sheets & Google Drive:**
   - Buat 1 Google Spreadsheet baru dan salin **Spreadsheet ID** dari URL-nya (`https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/edit`).
   - Buat 2 folder di Google Drive:
     - Folder **Arsip Foto Nota** (salin **Folder ID** dari URL-nya).
     - Folder **Arsip Laporan Excel** (salin **Folder ID** dari URL-nya).
2. **Pasang Script `backend/Code.gs`:**
   - Dari Google Spreadsheet, buka menu **Extensions > Apps Script**.
   - Hapus isi default, lalu tempel seluruh isi file `backend/Code.gs`.
   - Isi konstanta di bagian atas `Code.gs`:
     - `SPREADSHEET_ID`
     - `FOLDER_ID_NOTA`
     - `FOLDER_ID_EXCEL`
     - `ADMIN_PIN` *(default `"admin123"` — ganti dengan PIN/password rahasia Admin Anda)*
3. **Buat Sheet Otomatis:**
   - Di editor Apps Script, pilih fungsi `setupInitialSheets` pada dropdown toolbar lalu klik **Run**.
   - Berikan izin akses (Authorize) saat diminta.
   - Sheet `Transaksi` dan `Jatah_Bulanan` (beserta 1 baris contoh bulan berjalan) akan terbuat otomatis.
4. **Deploy sebagai Web App:**
   - Klik **Deploy > New deployment**.
   - Pilih type **Web app**.
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
   - Klik **Deploy** dan salin **Web App URL** (`https://script.google.com/macros/s/.../exec`).
5. **Hubungkan ke Frontend:**
   - Buka `config.js`, tempel URL tersebut ke `APPS_SCRIPT_URL`:
     ```js
     APPS_SCRIPT_URL: "https://script.google.com/macros/s/XXXX/exec",
     ```

---

## 3. Deploy ke Cloudflare Pages (Tanpa Build Step)

### Opsi A — Upload Langsung (Direct Upload)
1. Masuk ke **Cloudflare Dashboard > Workers & Pages > Create > Pages > Upload assets**.
2. Beri nama proyek (misal `cash-clearance`).
3. Upload seluruh folder proyek ini (`index.html`, `config.js`, `mock-data.js`, `app.js`, `template.xlsx`). *(Folder `backend/` tidak wajib ikut ter-upload, atau boleh diabaikan).*
4. Klik **Deploy site** — selesai!

### Opsi B — Via GitHub / GitLab
1. Push folder proyek ke repository GitHub/GitLab.
2. Di Cloudflare Pages, hubungkan repository tersebut dengan pengaturan:
   - **Framework preset:** `None`
   - **Build command:** *(kosongkan)*
   - **Build output directory:** `/` (root)
3. Klik **Save and Deploy**.

---

## 4. Hak Akses Role (Member vs Admin)

- **Member (default saat web dibuka):**
  - Melihat **Info Dana (Dashboard)** & tombol **Lihat Nota**.
  - Mengisi form **Input Pengajuan**.
- **Admin (klik "Masuk Mode Admin" & masukkan `ADMIN_PIN`):**
  - Seluruh akses **Member** ditambah:
  - Tombol **Atur Jatah Dana** langsung dari Dashboard (menyimpan ke sheet `Jatah_Bulanan`).
  - Tombol **Edit** & **Hapus** pada setiap baris transaksi (termasuk ganti/hapus foto nota di Google Drive).
  - Tombol **Ganti PIN Admin** langsung dari web (tersimpan di `PropertiesService` Apps Script tanpa perlu Kelola Deployment ulang).
  - Menu **Download Laporan Excel** & Backup ke Google Drive.
