# Audit Finalis SEVENT X 2026 — Rehat

> **Tujuan dokumen ini:** Basis utama tim (*anw nama team mau apa yak?*) untuk menaikkan skor dari **90,72 / 100** ke posisi podium final. Setiap temuan di bawah diverifikasi langsung terhadap kode aktual di repositori ini, `Project-Description.md`, proposal PDF finalis, dan rubrik penilaian 3 juri.
>
> **Label klaim:** `FAKTA` (terbukti dari kode/dokumen/penilaian juri), `ASUMSI` (belum divalidasi lapangan), `REKOMENDASI` (usulan perbaikan tim).
> **Bukan nasihat medis atau hukum:** Rehat bukan alat diagnosis, tidak mengubah program latihan secara otomatis, dan tidak menggantikan fisioterapis.

---

## 1. Peta Penilaian Juri & Titik Ungkit Skor (`FAKTA`)

| Kriteria | Bobot | Pak Faisal | Pak Amru | Pak Yudha | Rata-rata | Catatan Strategis |
|---|---:|---:|---:|---:|---:|---|
| Kesesuaian Tema | 25% | 96 | 90 | 94 | **93,3** | Sudah kuat, jaga konsistensi narasi. |
| **Fungsionalitas & Implementasi Kode** | **30%** | **86** | 90 | 93 | **89,7** | **Bobot terbesar (30%).** Selisih 7 poin antara Pak Faisal (86) dan Pak Yudha (93) = titik ungkit poin tertinggi. |
| Inovasi & Orisinalitas | 20% | 90 | 90 | 92 | **90,7** | Kuat di pendekatan edge `< 300 ms` + dual-sensor, tapi perlu bukti validasi nyata agar tidak dianggap sekadar klaim proposal. |
| Urgensi Masalah | 15% | 94 | **85** | 94 | **91,0** | Pak Amru memberi 85 — indikasi kuat butuh **bukti wawancara klinis/fisioterapis nyata**, bukan hanya sitasi literatur. |
| **UI/UX & Accessibility** | **10%** | **84** | **85** | 92 | **87,0** | **Skor kriteria terendah.** Pak Faisal (84) & Pak Amru (85) sama-sama memotong di sini. |
| **Total Akhir** | **100%** | **90,30** | **88,75** | **93,10** | **90,72** | Target realistis podium: **≥ 94,00**. |

### Catatan Langsung Pak Yudha (Skor 93,10)
> *"Pendekatan dual-sensor lewat HP di armband dan opsi BLE pod nRF52840 dengan batas aman terapis di bawah 300 ms sangat relevan untuk pasien stroke lansia di rumah. Langkah berikutnya pastikan **validasi akurasi sudut di berbagai tipe HP** dan **uji usability langsung bersama fisioterapis serta pasien** segera dijalankan."*

**Kesimpulan strategis (`REKOMENDASI`):**
1. **Jangan tambah fitur baru yang melebar (scope creep).** Tiga juri sudah menyukai konsep inti Rehat.
2. **Tutup 3 celah besar penentu podium:**
   - Jalankan **validasi kuantitatif multi-HP** (Android + iPhone vs goniometer/busur derajat) + **wawancara & uji usability fisioterapis** (gunakan `SOAL-INTERVIEW.md`).
   - Bereskan **kontradiksi antara klaim proposal dan aplikasi live** (agar saat juri klik langsung di demo final tidak ketemu fitur yang "setengah jadi" atau beda perilaku).
   - Poles **UI/UX & Aksesibilitas** (kontras dark mode yang gagal WCAG, border input yang terlalu tipis, ukuran font/tombol vs janji `≥ 18 px` & `≥ 48 px`, serta kepadatan teks).

---

## 2. Domain 1 — Kelengkapan Website vs Proposal (`FAKTA`)

Audit terhadap `Project-Description.md` dan Tabel 1, Tabel 4, Tabel 5, Tabel 13, serta Lampiran I proposal PDF.

| Area / Fitur di Proposal | Klaim Proposal | Kondisi Aktual di Kodebase | Status | Bukti Kode & Celah Kritis |
|---|---|---|---|---|
| **F01–F04** Auth, RBAC, Profil, Program & Batas Aman Terapis | Terapis buat program & batas per pasien; Caregiver A minta data Pasien B → `403`. | Berjalan penuh dengan Supabase Auth + Prisma + RLS + `AuditLog` + versi batas (`SafetyEnvelope`). | **Terpenuhi** | `prisma/schema.prisma`, `src/app/api/_domain/care.ts`, `src/app/dashboard/`. |
| **F05** Sensor HP di Edge (`< 300 ms`), Offline Queue, Fail-safe | `PhoneSource` + `ReplaySource`, kalibrasi 3 detik, filter komplementer `α = 0,98`, sensor hilang `> 500 ms` → jeda, sinkron saat online. | Berjalan penuh. `EnvelopeChecker` & `TiltFilter` murni di client. | **Terpenuhi** | `src/lib/rehab/angle.ts`, `src/lib/rehab/envelope.ts`, `src/lib/sensor/`. |
| **F06** Peringatan L1 & L2 | Proposal TC-04 & draft soal menyebut L2 dipicu **3x pelanggaran berulang** + push notifikasi ke pendamping. | **Kontradiksi:** `EnvelopeChecker` hanya punya `CUE_ONLY` atau `CUE_AND_PAUSE` (pilihan terapis), **tidak ada aturan 3x berulang**. Push notifikasi FCM ke HP pendamping juga **belum terhubung** (baru tampil di dashboard & `/care` saat dibuka). | **Kontradiksi / Parsial** | `src/lib/rehab/envelope.ts:13-27`, `src/lib/landing/content.ts:179-181`. |
| **F07** Jadwal Harian & Checklist Latihan (`ScheduledSession`) | Mockup Gambar 29 menampilkan checklist *"Angkat lengan 3 set × 10"*, *"Latihan tanpa sensor"*, status Selesai/Tidak bisa/Ditunda. | Tabel `ScheduledSession` ada di `prisma/schema.prisma`, tetapi **belum tampil sebagai checklist harian di `/phone`**. Pasien langsung memilih posisi HP (`PlacementPicker`) dan menekan `Start latihan`. | **Parsial** | `prisma/schema.prisma:116`, `src/app/phone/PhoneApp.tsx`. |
| **F08** Pendamping Mencatat atas Nama Pasien (`reportedBy: CAREGIVER`) & CareLink | Pendamping bisa mencatat sesi atas nama pasien; semua log menyimpan `reported_by`. | Skema & API mendukung `reportedBy`, tetapi di `/care` pendamping hanya memantau (Home, Live, Report, Guide) + pause jarak jauh. Alur pencatatan langsung oleh pendamping ada di `/phone` (pilih "Pendamping" di `WhoAreYou`), bukan di `/care`. | **Parsial** | `src/app/care/CareApp.tsx`, `src/app/phone/PhoneApp.tsx:1458`. |
| **F09** Mode Pod BLE (XIAO nRF52840 / ESP32) & Rekam Seharian | Proposal Tabel 1 & `Project-Description.md` menuliskan *"opsi BLE pod nRF52840"* dan *"Rekam penggunaan lengan seharian oleh pod: Termasuk dalam purwarupa"*. | **Belum ada firmware** (`firmware/` tidak ada di repo). `BleSource` masih merujuk komentar `ESP32 + MPU6050` (bukan nRF52840), dan tab IoT di `/phone` adalah **simulasi timed fake scan (900 ms)** yang memutar `ReplaySource`. | **Belum (Simulasi)** | `src/lib/sensor/bleSource.ts:1-5`, `src/components/rehab/IoTPage.tsx:5-9, 65-69`. |
| **Kalibrasi K4 & Cek Sample Rate `< 30 Hz`** | Proposal Tabel 5 & 13: cek arah pemasangan sensor saat kalibrasi & beri peringatan jika sample rate `< 30 Hz`. | `angle.ts` sengaja *axis-free* (jadi tidak mengecek arah pemasangan salah) dan hanya cek `spreadDeg > maxSpreadDeg` atau `< 20` sampel. Peringatan di UI dashboard berbunyi *"Data lambat: kurang dari 20 sampel/detik"*, bukan `30 Hz`. | **Kontradiksi Kecil** | `src/lib/rehab/angle.ts:4-7, 26-48`, Lampiran UI dashboard. |
| **NFR Usability (Tabel 4)** | *"Teks ≥ 18 px, target sentuh ≥ 48 px, kontras WCAG AA."* | `Button` `sm` hanya `36 px` (`h-9`, `14 px`), `md` `44 px` (`h-11`, `16 px`). Banyak keterangan penting di `/phone` & `/care` memakai `text-sm` (`14 px`) atau `text-xs` (`12 px`). Ada bug kontras dark mode (`1.54:1` & `2.03:1`). | **Parsial** | `src/components/ui/Button.tsx:29-33, 196-197`, `src/app/globals.css`. |
| **Validasi Kuantitatif (T2–T4, TC-07–TC-10)** | Proposal sendiri masih kontradiktif: T3 menargetkan galat `≤ 8°`, sementara TC-07 menargetkan `≤ 5°`. Validasi multi-HP, sensitivitas `≥ 90%`, alarm palsu `≤ 10%`, dan `SUS ≥ 70` belum dijalankan. | Belum ada data hasil uji lapangan di repo maupun presentasi. | **Belum** | Proposal PDF Tabel 2 & Tabel 13; Catatan Pak Yudha. |

### Cara Menutup Celah Domain 1 Sebelum Final (`REKOMENDASI`)
1. **Jujur & selaras soal Mode Pod:** Jangan pernah klaim saat presentasi bahwa firmware nRF52840 sudah berjalan. Posisikan tegas: *"Tier 0 (Mode HP) sudah jalan 100% end-to-end dengan biaya hardware Rp0. Tier 1 (BLE Pod) sudah punya antarmuka `SensorSource` + `BleSource` + simulasi UI agar siap disambungkan tanpa ubah logika aplikasi."* Sinkronkan komentar `bleSource.ts` dan pastikan proposal/slide konsisten.
2. **Sinkronkan angka proposal vs kode:** Samakan target galat sudut (pilih satu angka, misalnya `≤ 8°` untuk studi kelayakan awal, lalu laporkan **angka hasil ukur tim sendiri** di minimal 3 HP: Android menengah, Android murah, iPhone — sesuai aturan `AGENTS.md`). Samakan juga ambang sample rate (`20 Hz` vs `30 Hz`) dan mekanisme L2 (`onBreach` pilihan terapis, bukan klaim "3x berulang" jika memang tidak diimplementasikan).
3. **Tambahkan penjelas singkat di `/care` atau lengkapi alur `reportedBy: CAREGIVER`:** Pastikan saat demo ke juri, alur *"pendamping mencatat sesi atas nama pasien"* jelas terlihat tanpa membingungkan juri apakah harus buka `/phone` atau `/care`.

---

## 3. Domain 2 — Kesinambungan User Flow & Anti-Slop Copywriting

### A. Peta Friksi User Journey (`FAKTA`)

1. **Alur Pasien (`/phone`) — Pemisahan "Program Terapis" vs "Pilih Posisi HP":**
   - Saat ini pasien di `/phone` diminta memilih sisi (`Kiri`/`Kanan`) dan segmen tubuh (`Bicep`, `Forearm`, `Tangan`, `Paha`, `Betis`, `Kaki`, `Dada`, `Kepala`) secara manual di `PlacementPicker`, padahal di `AGENTS.md` MVP hanya memvalidasi 2 latihan lengan (bahu/bicep & siku/forearm).
   - **Risiko:** Pasien lansia pasca-stroke bingung memilih dari 8 bagian tubuh (termasuk Dada/Kepala/Kaki yang tidak punya validasi klinis di MVP).
   - **Rekomendasi:** Jika pasien sudah login dan punya program aktif dari terapis, tampilkan **kartu latihan hari ini dari terapis** paling atas (1 ketuk langsung pilih segmen & batas otomatis); sembunyikan pemilih 8 segmen ke dalam disclosure *"Pilih posisi lain"*.

2. **Alur Jeda & Tombol Darurat (`/phone`):**
   - Saat `running`, tombol merah di dock bawah berbunyi **`Aku sakit`** (`PhoneApp.tsx:1446`). Saat `paused`, tombol merah berbunyi **`Stop, aku sakit`** (`PhoneApp.tsx:1332`).
   - Di luar itu masih ada tombol **`SOS`** (`EmergencyCall`) di halaman utama/IoT.
   - **Risiko:** Pasien lansia atau pendamping yang panik bisa bingung bedanya *"Aku sakit"* (hanya menghentikan sesi & menampilkan pesan teks) vs *"SOS"* (menghubungi 119 / minta bantuan terapis).
   - **Rekomendasi:** Standarisasi label dan beri aksi tindak lanjut yang jelas saat pasien menekan *"Stop, aku sakit"* — langsung munculkan opsi 1-ketuk *"Kabari terapis"* atau *"Telepon 119"* di layar akhir sesi.

3. **Alur Pendamping (`/care`) vs Pasien (`/phone`):**
   - Pendamping punya dua pintu masuk yang berbeda rasa: bisa buka `/care` untuk memantau, atau buka `/phone` lalu pilih *"Saya pendamping"* untuk mengoperasikan latihan di HP pasien.
   - **Risiko:** Tanpa penjelasan 1 kalimat yang lugas, juri atau pengguna baru mengira `/care` tidak bisa dipakai untuk memulai sesi.
   - **Rekomendasi:** Di halaman `/care`, pertahankan penjelasan singkat bahwa `/care` = pantau dari HP pendamping, sedangkan HP yang diikat di lengan pasien membuka `/phone`.

4. **Alur Tab IoT (`/phone`):**
   - Di `IoTPage.tsx:95`, setelah fake scan 900 ms muncul kotak hijau: **`Sensor nyambung ke HP. Data gerakan diterima dan diproses buat mantau latihan.`** Baru di bawah tombol `Mulai latihan` (font lebih pudar) tertulis *"Gerakannya simulasi dulu, firmware pod belum ada."*
   - **Risiko:** Juri yang teliti (seperti Pak Faisal/Pak Yudha) bisa menilai kotak hijau itu menyesatkan karena mengatakan sensor sudah tersambung padahal baru simulasi.
   - **Rekomendasi:** Ubah teks di kotak hijau tersebut agar jujur sejak awal: *"Mode simulasi pod siap. Data gerakan memakai rekaman demo karena firmware pod belum terpasang."*

### B. Audit Copywriting Anti-Slop (`/antislop-copywriting`)

Secara umum, copywriting di `src/lib/landing/content.ts` dan sebagian besar aplikasi **sudah jauh lebih manusiawi** dibanding template AI generik (tidak banyak buzzword seperti *revolusioner*, *seamless*, *game-changer*). Namun ada **2 pola masalah nyata** yang menurunkan keterbacaan:

1. **Pola "Tembok Teks" & Pengulangan Legalistik (Over-explaining):**
   - Pada beberapa pembaruan terakhir di `/dashboard` dan `/phone`, paragraf penjelas memanjang jadi 3–4 kalimat formal yang terasa seperti catatan kaki hukum atau teks buatan AI (*"Jumlah sesi latihan yang tercatat dalam 7 hari terakhir. Angka ini menunjukkan aktivitas latihan pasien, bukan tingkat pemulihan. Evaluasi pemulihan tetap dilakukan oleh terapis."*).
   - Untuk lansia dan terapis sibuk, teks 3 kalimat di bawah satu angka metrik tidak akan dibaca — malah membuat kartu terasa penuh dan sesak.
2. **Campuran Register Bahasa yang Tidak Konsisten:**
   - Di `/phone` masih bercampur bahasa sangat santai (*"Lagi nyari perangkat…"*, *"Nggak terpantau = nggak aman"*, *"Aku sakit"*) dengan bahasa sangat baku (*"Gunakan fitur ini untuk menarik perhatian pasien melalui HP yang sedang terhubung"*, *"Konfirmasi Penyelesaian Permintaan Bantuan"*).
   - Sesuai `AGENTS.md`: pilih satu suara yang konsisten — **santai tapi jelas dan tenang** (pakai *kamu*, *nggak*, hindari *Anda/apabila*, tapi jangan kekanak-kanakan atau bertele-tele).

**Contoh Perbaikan Copywriting Konkret (`REKOMENDASI`):**

| Lokasi | Teks Sekarang (Terlalu Panjang / Kaku / Kurang Tepat) | Usulan Revisi (Ringkas, Manusiawi, Sesuai Konteks) |
|---|---|---|
| `/phone` IoT (`IoTPage.tsx:95`) | *"Sensor nyambung ke HP. Data gerakan diterima dan diproses buat mantau latihan."* | *"Simulasi pod siap. Gerakan masih memakai data demo (firmware pod belum terpasang)."* |
| `/phone` Mode Lokal | *"Kamu sedang menggunakan aplikasi tanpa terhubung ke akun terapis. Sesi latihan hanya tersimpan di perangkat ini dan tidak dikirim ke terapis. Hubungkan akun untuk menerima pengaturan latihan dari terapis dan mengirimkan hasil sesi."* | *"Mode lokal: sesi cuma tersimpan di HP ini. Masuk dengan kode terapis biar batas latihan tersinkron dan hasil terkirim."* |
| `/dashboard` Kartu Ringkasan Sesi | *"Jumlah sesi latihan yang tercatat dalam 7 hari terakhir. Angka ini menunjukkan aktivitas latihan pasien, bukan tingkat pemulihan. Evaluasi pemulihan tetap dilakukan oleh terapis."* | *"Catatan aktivitas 7 hari terakhir. Bukan ukuran pemulihan — evaluasi tetap di tangan terapis."* |
| `/dashboard` QR Pairing | *"Scan QR Code ini menggunakan HP pasien. Jika tidak bisa memindai, masukkan kode berikut pada halaman latihan di HP pasien."* | *"Scan QR ini pakai kamera HP pasien, atau ketik kodenya di halaman `/phone`."* |
| `/phone` Tab `running` vs `paused` | `Aku sakit` (saat jalan) & `Stop, aku sakit` (saat jeda) | Samakan jadi **`Berhenti — saya nyeri`** atau **`Stop, nyeri`** agar tidak ambigu antara "sakit flu" vs "nyeri saat gerak". |

---

## 4. Domain 3 — UI/UX Anti AI-Slop, Shneiderman's 8 Golden Rules & 4 Pilar Khusus

Kriteria **UI/UX & Accessibility (87,0)** adalah skor terendah dari juri (Pak Faisal 84, Pak Amru 85). Berikut hasil audit berbasis kode dan pengukuran nyata.

### A. 4 Pilar Analisis Khusus

#### a) Color Contrast — *If it isn't readable, it isn't usable* (`FAKTA`, diukur dengan `contrast-check.py`)

Semua angka di bawah dihitung eksak dengan rumus luminansi relatif WCAG 2.2 terhadap token di `src/app/globals.css`:

| Pasangan Token | Hex Depan / Belakang | Rasio Eksak | Target WCAG AA | Status |
|---|---|---:|---:|---|
| Light: `text` / `surface` | `#14201d` / `#ffffff` | **16,75 : 1** | ≥ 4,5 : 1 | PASS |
| Light: `text` / `bg` | `#14201d` / `#eef3f2` | **14,94 : 1** | ≥ 4,5 : 1 | PASS |
| Light: `muted` / `surface` | `#3a4642` / `#ffffff` | **9,84 : 1** | ≥ 4,5 : 1 | PASS |
| Light: `muted` / `bg` | `#3a4642` / `#eef3f2` | **8,78 : 1** | ≥ 4,5 : 1 | PASS |
| Light: `primary-fg` / `primary` | `#ffffff` / `#0f766e` | **5,47 : 1** | ≥ 4,5 : 1 | PASS |
| Light: `primary` / `primary-soft` | `#0f766e` / `#ccfbf1` | **4,86 : 1** | ≥ 4,5 : 1 | PASS |
| Light: `danger-fg` / `danger` | `#ffffff` / `#b42318` | **6,57 : 1** | ≥ 4,5 : 1 | PASS |
| Light: `danger` / `danger-soft` | `#b42318` / `#fee4e2` | **5,45 : 1** | ≥ 4,5 : 1 | PASS |
| Light: `warning` / `warning-soft` | `#8a5a00` / `#fef0c7` | **5,22 : 1** | ≥ 4,5 : 1 | PASS |
| Light: `success` / `success-soft` | `#067647` / `#dcfae6` | **5,11 : 1** | ≥ 4,5 : 1 | PASS |
| Dark: `text` / `surface` | `#e7f0ed` / `#121c19` | **15,00 : 1** | ≥ 4,5 : 1 | PASS |
| Dark: `muted` / `surface` | `#a3b7b1` / `#121c19` | **8,26 : 1** | ≥ 4,5 : 1 | PASS |
| Dark: `primary-fg` / `primary` | `#04231f` / `#5eead4` | **11,22 : 1** | ≥ 4,5 : 1 | PASS |
| Dark: `danger-fg` / `danger` | `#2b0b08` / `#ff9b92` | **8,97 : 1** | ≥ 4,5 : 1 | PASS |
| **Light: `border` / `surface` (input & tombol sekunder)** | `#d9e0de` / `#ffffff` | **1,34 : 1** | **≥ 3,0 : 1** (WCAG 1.4.11) | **FAIL** |
| **Dark: `border` / `surface` (input & tombol sekunder)** | `#29352f` / `#121c19` | **1,36 : 1** | **≥ 3,0 : 1** (WCAG 1.4.11) | **FAIL** |
| **Light: `series-3` / `surface` (grafik)** | `#1baf7a` / `#ffffff` | **2,82 : 1** | **≥ 3,0 : 1** | **FAIL** |
| **Dark: `Button` status `success` (`!text-white` on `bg-success`)** | `#ffffff` / `#6ee7a0` | **1,54 : 1** | **≥ 4,5 : 1** | **FAIL KRITIS** |
| **Dark: `Button` status `error` (`!text-white` on `bg-danger`)** | `#ffffff` / `#ff9b92` | **2,03 : 1** | **≥ 4,5 : 1** | **FAIL KRITIS** |

**Perbaikan cepat (`REKOMENDASI`):**
- Di `src/components/ui/Button.tsx:196-197`, ganti `!text-white` menjadi token adaptif (`!text-primary-fg` atau tambahkan `--color-success-fg` = `#ffffff` light / `#052e16` dark, dan gunakan `!text-danger-fg` untuk error).
- Pisahkan `--color-border` (divider halus) dari `--color-border-control` (border input & tombol sekunder dengan kontras ≥ 3:1, mis. `#7b8a85` di light = ~3,5:1 dan `#5b6e66` di dark = ~3,4:1).
- Gelapkan `--color-series-3` di light mode dari `#1baf7a` ke `#0d8a5e` agar lolos ≥ 3:1.

#### b) Consistent Font Sizes & Spacing — *Makes an app feel polished* (`FAKTA`)
- **Ketidaksesuaian NFR Proposal:** Proposal menjanjikan `Teks ≥ 18 px` dan `target sentuh ≥ 48 px` untuk pasien lansia. Di kode:
  - `Button.tsx` punya 3 ukuran: `sm` (`36 px` tinggi, `14 px` teks), `md` (`44 px` tinggi, `16 px` teks), `xl` (`64 px` tinggi, `20 px` teks).
  - Di `/phone`, teks instruksi penting di bawah tombol `Mulai latihan`, keterangan status sensor, dan isi `Disclosure` memakai `text-sm` (`14 px`).
- **Cursor hilang di desktop (Tailwind v4):** `globals.css` dan `Button.tsx` tidak menambahkan `cursor-pointer` pada tombol aktif (Tailwind v4 preflight membuat `<button>` ber-cursor `default`). Akibatnya di `/dashboard` desktop, tombol terasa mati saat di-hover.
- **Perbaikan (`REKOMENDASI`):**
  - Tambahkan `cursor-pointer` di base `Button.tsx` (dan tetap `disabled:cursor-not-allowed`).
  - Terapkan skala tipografi khusus `/phone` & `/care`: minimal `text-base` (`16 px`) untuk keterangan sekunder, `text-lg` (`18 px`) untuk body utama pasien, dan minimal `h-12` (`48 px`) untuk seluruh tombol yang disentuh pasien/pendamping.

#### c) Visual Hierarchy — *Decides what people see first* (`FAKTA`)
- **Di `/phone` (saat idle):** Pasien langsung melihat kartu status koneksi + pemilih 8 posisi tubuh + kartu batas + disclosure + dock tombol `Start latihan`. Terlalu banyak elemen setara di layar pertama sebelum pasien tahu *"latihan apa yang harus saya lakukan sekarang?"*
- **Di `/dashboard` (Overview pasien):** Pada satu layar muncul bersamaan: banner permintaan bantuan, banner lewat batas, 3 kartu metrik (Sesi/Menit/Lewat batas), kartu Batas Terapis, kartu QR Pairing, dan 2 kartu grafik tren. Semuanya memakai gaya kartu putih yang sama sehingga mata juri tidak langsung tertuju pada **1 aksi prioritas** (tindak lanjut pasien yang butuh bantuan).
- **Kesan "terlalu banyak animasi dekoratif" (Anti AI-Slop):** `globals.css` memiliki ratusan baris animasi maskot (`rehat-mark` quirks: jelly, flip, shiver, dizzy, roll, bounce) + `ambient-blob` blur 80px + `Burst` partikel di tombol. Di konteks rehabilitasi stroke lansia, animasi tombol yang mengecil jadi pil (`layout="size"`) + burst partikel + blur slide bisa terasa seperti pamer efek (AI-slop / *over-animated*) dan membebani HP Android murah.
- **Perbaikan (`REKOMENDASI`):**
  - Pertahankan kesederhanaan klinis: di `/phone` dan `/care`, prioritaskan **1 aksi utama per layar** (Latihan Hari Ini → Start → Sudut Besar + Bar Zona → Selesai/Berhenti).
  - Di `/dashboard`, bedakan hierarki visual antara **Aksi Mendesak** (banner merah/kuning di atas dengan CTA jelas) vs **Data Referensi** (QR pairing bisa dipindah ke modal/drawer tombol `Sambung HP` di header saja — saat ini tombol `Sambung HP` di header DAN kartu QR di body muncul ganda!).
  - Matikan animasi partikel `Burst` dan `layout="size"` morphing di `/phone` agar tombol pasien stabil posisinya saat ditekan dengan tangan yang tremor/spastis.

#### d) Ask for Feedback Early — *Fresh eyes catch what you've stopped noticing* (`REKOMENDASI`)
- **Fakta dari kode & proposal:** Belum ada satu pun wawancara fisioterapis atau uji usability dengan pasien/keluarga/orang non-teknis yang terdokumentasi (`AGENTS.md` & Catatan Pak Yudha).
- **Rencana aksi cepat sebelum final (3–5 hari):**
  1. **Wawancara 1–2 fisioterapis / dokter Sp.KFR** (atau dosen/praktisi fisioterapi di kampus/klinik terdekat) menggunakan `SOAL-INTERVIEW.md`, sekalian minta mereka mencoba `/dashboard` (atur batas, baca riwayat) selama 10 menit (*think-aloud*).
  2. **Uji usability 5 responden non-teknis / orang tua (usia 50+)** untuk simulasi peran pasien & pendamping di `/phone` dan `/care` — **bukan** uji klinis pada pasien stroke tanpa izin etik (`AGENTS.md`). Ukur: waktu pasang & kalibrasi, tingkat berhasil tanpa dibantu, dan skor **SUS (target ≥ 70)**.
  3. **Validasi sudut multi-HP (3 perangkat: 2 Android + 1 iPhone)** menggunakan busur derajat/goniometer di sudut `30°`, `60°`, `90°`, `120°`, lalu tampilkan tabel **MAE / galat derajat nyata, sensitivitas, false-alarm rate, dan latensi peringatan** di slide final.

---

### B. Evaluasi Terhadap Shneiderman's 8 Golden Rules (`FAKTA`)

| # | Aturan Shneiderman | Kondisi Saat Ini di Rehat | Skor | Perbaikan Prioritas |
|---|---|---|---|---|
| 1 | **Strive for consistency** | Warna semantik (`primary`, `danger`, `warning`, `success`) sudah konsisten lewat token CSS. Namun register bahasa (santai vs formal) dan label tombol nyeri (`Aku sakit` vs `Stop, aku sakit`) belum seragam. | 7/10 | Seragamkan copywriting & ukuran tombol minimum per peran. |
| 2 | **Seek universal usability** | Ada mode gelap, `prefers-reduced-motion`, `data-lite` untuk HP murah, dan tombol `xl` di `/phone`. Tapi dark mode button status gagal kontras (`1.54:1`), border input `1.34:1`, dan font keterangan masih `14 px` (di bawah target `18 px`). | 6/10 | Perbaiki 3 bug kontras WCAG & naikkan base font `/phone`. |
| 3 | **Offer informative feedback** | Sangat baik saat sesi berjalan (ZoneBar warna + angka besar + suara TTS + getar + status `loading/success/error` di tombol). Namun di tab IoT feedback "Sensor nyambung" menyesatkan karena masih simulasi. | 8/10 | Perjelas status simulasi IoT; pastikan audio feedback punya indikator visual jika browser memblokir suara. |
| 4 | **Design dialogs to yield closure** | Konfirmasi *Tandai beres* di `/dashboard` sudah punya dialog konfirmasi + pilihan alasan yang jelas. Sesi selesai di `/phone` langsung menampilkan ringkasan. | 8/10 | Pastikan pasien juga dapat pesan penutup yang menenangkan setelah menekan tombol nyeri (plus opsi langsung kabari terapis). |
| 5 | **Prevent errors** | Sangat baik di sisi safety: kalibrasi menolak jika gerak `> 5°`, sensor hilang `> 500 ms` otomatis jeda, batas wajib dari terapis. Kelemahan: pasien bisa salah pilih 1 dari 8 segmen tubuh yang bukan programnya. | 7/10 | Kunci/default pilihan latihan dari program aktif terapis. |
| 6 | **Permit easy reversal of actions** | Di `/phone` ada `Kalibrasi ulang` dan `Lanjutkan` saat jeda. Di `/dashboard` ada versi batas (`SafetyEnvelope`) sehingga terapis bisa melihat riwayat perubahan, tapi belum ada tombol 1-klik "Kembalikan versi sebelumnya" atau "Undo" saat salah menghapus latihan dari program. | 7/10 | Tambahkan konfirmasi sebelum `Hapus dari program` agar terapis tidak salah klik. |
| 7 | **Keep users in control** | Bagus: terapis memegang penuh kendali batas & tindakan (`CUE_ONLY` vs `CUE_AND_PAUSE`); pasien bisa berhenti kapan saja; pendamping bisa jeda jarak jauh. | 9/10 | Pertahankan prinsip ini dan tekankan saat presentasi juri. |
| 8 | **Reduce short-term memory load** | Di `/dashboard`, legenda *"Arti semua kondisi HP"* punya **14 badge kondisi sekaligus** — terlalu banyak untuk diingat. Di `/phone`, pasien harus ingat arti angka derajat & kecepatan tanpa melihat posisi lengan target. | 6/10 | Ringkas status HP yang tampil ke 5–6 status utama (gabungkan status teknis jarang muncul ke dalam tooltip/detail teknis). |

---

## 5. Domain 4 — Architectural Deepening Opportunities (`/improve-codebase-architecture`)

Menggunakan kosakata desain modul (`module`, `interface`, `depth`, `seam`, `adapter`, `leverage`, `locality`):

### Hot Spots Utama di Kodebase (`FAKTA`)
Dari penghitungan baris kode aktual (di luar `src/generated/`):
1. `src/app/phone/PhoneApp.tsx` — **1.515 baris**
2. `src/components/ui/Screen.tsx` — **1.191 baris**
3. `src/app/care/views.tsx` — **1.144 baris**
4. `src/app/api/_domain/care.ts` — **964 baris**

### 3 Kandidat Deepening Bernilai Tinggi (`REKOMENDASI`)

1. **`PhoneApp.tsx` (1.515 baris) — Terlalu lebar, mencampur 4 tanggung jawab dalam satu module:**
   - *Masalah:* Satu file menangani: (a) auth & role gate (`WhoAreYou`), (b) orkestrasi `SensorSource` + kalibrasi + suara TTS + live relay, (c) pemilihan tab Mobile/IoT/History/Guide, dan (d) render seluruh fase (`idle`, `calibrating`, `running`, `paused`). Akibatnya **locality** rendah — mengubah teks di layar jeda atau menambah alur checklist harian berisiko menyentuh logika sensor.
   - *Arah deepening:* Tarik **seam** yang jelas antara:
     - `ExerciseSessionController` (hook/module dalam dengan **interface** ramping: `{ phase, telemetry, actions }`) yang menyembunyikan sinkronisasi relay, TTS, wake lock, dan outbox;
     - Tampilan per fase (`IdleView`, `ActiveSessionView`, `PausedView`) yang murni menerima state dan callback.
   - *Leverage:* Memudahkan pengetesan skenario jeda/nyeri tanpa perlu me-mount seluruh halaman `/phone`.

2. **`src/app/api/_domain/care.ts` (964 baris) — Domain policy & query tercampur dalam satu file besar:**
   - *Masalah:* Operasi pasien, program, safety envelope, alert, help request, dan audit log menumpuk di satu module.
   - *Arah deepening:* Pisahkan berdasarkan agregat domain dengan **seam** pada pengecekan otorisasi (`assertTherapistOwnsPatient`, `assertCaregiverLinked`) sebagai satu **adapter** kebijakan akses tunggal yang dipakai semua route. Dengan begitu aturan keamanan (*Caregiver A minta Pasien B → 403* & filter `deletedAt: null`) terjaga di satu tempat (**locality** tinggi).

3. **`SensorSource` (`src/lib/sensor/`) — Contoh *deep module* yang sudah bagus, perlu dijaga:**
   - *Fakta:* `SensorSource` (`start`, `stop`, `onSample`, `onStatus`) + **adapter** `PhoneSource`, `ReplaySource`, dan `BleSource` sudah memiliki **depth** yang sangat baik (semua kode hilir `TiltFilter` → `RepCounter` → `EnvelopeChecker` tidak tahu asal datanya).
   - *Yang perlu dirapikan:* `IoTPage.tsx` saat ini mem-bypass `BleSource` dengan `setTimeout(..., 900)` lokal. Jika nanti ingin demo simulasi pod yang lebih jujur, bungkus simulasi tersebut di balik `ReplaySource` dengan label status eksplisit *"Simulasi Pod"* agar tidak ada logika palsu di komponen UI.

> **Catatan prioritas:** Refactor arsitektur **jangan** dilakukan besar-besaran H-2 sebelum final kalau berisiko menimbulkan regresi. Fokuskan perubahan kode sebelum final pada **perbaikan bug kontras, usability, dan keselarasan proposal**, lalu jadikan rencana deepening ini bahan jawaban kuat jika juri menanyakan skalabilitas & maintainability kode.

---

## 6. Rencana Aksi Prioritas Menuju Podium Final (`REKOMENDASI`)

### P0 — Wajib Dikerjakan Sebelum Final (Dampak Terbesar ke Skor Juri)
1. **Jalankan validasi sudut multi-HP (min. 3 HP: 2 Android + 1 iPhone)** vs busur derajat/goniometer pada sudut `30°, 60°, 90°, 120°`. Catat galat rata-rata (MAE), sensitivitas, false-alarm rate, dan latensi peringatan (`ms`). *(Menjawab langsung catatan Pak Yudha + menaikkan skor Fungsionalitas 30% & Inovasi 20%.)*
2. **Jalankan wawancara 1–2 fisioterapis + uji usability 5 pengguna** memakai `SOAL-INTERVIEW.md`, hitung skor **SUS**. *(Menjawab catatan Pak Yudha + menaikkan skor Urgensi Masalah Pak Amru 85 → 92+ & UI/UX 87 → 93+.)*
3. **Perbaiki 3 bug kontras WCAG & cursor:**
   - `Button.tsx` dark mode status `success` (`1.54:1`) & `error` (`2.03:1`) + tambahkan `cursor-pointer`.
   - `globals.css` border kontrol (`1.34:1` → ≥ `3.0:1`) dan `--color-series-3` (`2.82:1` → ≥ `3.0:1`).
4. **Hapus kontradiksi proposal vs aplikasi live:**
   - Jujur di UI `IoTPage.tsx` bahwa mode pod adalah simulasi.
   - Samakan narasi di slide/demo: L2 mengikuti pilihan terapis (`onBreach`), bukan klaim "3x berulang"; galat sudut pakai hasil ukur nyata tim sendiri.

### P1 — High-Impact Polish (Menaikkan Skor UI/UX 87 → 93+)
5. **Naikkan keterbacaan `/phone` & `/care` untuk lansia:** minimal `text-base` (`16 px`) untuk keterangan, `text-lg` (`18 px`) untuk body utama, tombol minimal `h-12` (`48 px`).
6. **Sederhanakan hierarki `/dashboard` & `/phone`:**
   - Hapus duplikasi kartu QR di body `/dashboard` jika tombol `Sambung HP` di header sudah ada (atau jadikan satu lokasi yang jelas).
   - Di `/phone`, tampilkan latihan dari program terapis di urutan pertama; sembunyikan pemilih 8 segmen ke disclosure.
   - Ringkas copywriting yang kepanjangan (tabel di Domain 2B) dan seragamkan tombol `Berhenti — saya nyeri`.
7. **Tambahkan konfirmasi sebelum `Hapus dari program`** di `/dashboard` (Shneiderman Rule #6).

### P2 — Nice-to-Have / Bahan Q&A Final
8. Matikan animasi partikel `Burst` / morphing ukuran tombol di `/phone` agar stabil untuk pengguna dengan tremor.
9. Dokumentasikan hasil wawancara, tabel validasi multi-HP, dan skor SUS dalam 1 halaman ringkasan (bisa dimasukkan langsung ke slide presentasi final & repo `docs/`).
