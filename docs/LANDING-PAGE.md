# Rehat — Spesifikasi & Arsitektur Landing Page (`/`)

Dokumen ini menjadi acuan tunggal (*single source of truth*) untuk merancang, mem-prototipe, dan mengimplementasikan landing page Rehat di route `/`.

Struktur ritme dan kejelasan operasionalnya terinspirasi dari `https://www.terma-app.id/`, tetapi **identitas visual, domain klinis, interaksi, dan arsitekturnya disesuaikan 100% dengan produk Rehat** serta aturan keras di [AGENTS.md](../AGENTS.md).

---

## 1. Keputusan Terkunci (Hasil Grilling)

Semua poin berikut sudah disepakati bersama tim sebelum implementasi (tidak ada asumsi diam-diam):

| Topik | Keputusan | Implikasi Teknis |
| --- | --- | --- |
| **Routing (`/`)** | `/` menjadi Landing Page default. `/dashboard` menjadi Dashboard Perawat/Terapis (tidak lagi redirect ke `/`). `/phone` tetap aplikasi Pasien. | Migrasi `src/app/page.tsx` & `src/app/dashboard/page.tsx`, serta audit semua link internal `href="/"` yang tadinya bermaksud ke dashboard (mis. di `src/app/lab/page.tsx`). |
| **Audiens & Nada** | Hybrid ala TERMA: lugas, tenang, non-jargon, dan langsung memberi *business & operational overview* bagi juri lomba maupun tenaga kesehatan/pasien sebelum masuk halaman login. | Tidak ada copy *hype* startup, tidak ada angka klaim medis, langsung memperlihatkan alur kerja nyata. |
| **Cakupan Perangkat** | **100% HP pasien sebagai sensor (Tier 0, Rp 0 hardware).** Tidak menampilkan section IoT/ESP32 (tidak sesuai budget kelompok). | Pengganti section Diorama & Hardware TERMA adalah section interaktif **"Satu HP, dua latihan lengan"** (Fleksi bahu & Fleksi siku di meja). |
| **Peran Pengguna** | **2 peran saja** di landing page: **Terapis / Perawat** dan **Pasien**. Peran pendamping/caregiver disatukan di sisi pemantau/terapis. | *Catatan sinkronisasi:* `prisma/schema.prisma` masih memiliki model `CareLink`/`CAREGIVER`; ini sengaja tidak diekspos di narasi landing page kompetisi agar fokus tetap tajam pada 2 peran aktif. |
| **Visibilitas `/lab`** | **Tidak ditampilkan** di landing page `/`. | Lab (Mode 2 gestur & Layar LAN) pindah ke `/internal/lab` (29 Nov 2026); satu-satunya jalan masuk: dashboard Settings, ketuk baris versi di kartu "Tentang" 5 kali. |
| **Identitas Visual** | Mengunci token `src/app/globals.css` (Poppins, teal `#0f766e`, `#eef3f2`, `#ffffff`, Lucide icons, tanpa emoji), dengan **hero container dark deep-teal** yang punya keunikan visual sendiri (bukan klon TERMA). | Tambah maksimal 2–3 token warna turunan deep-teal di `globals.css`; gunakan geometri busur sudut (*protractor arc*) sebagai ciri khas visual Rehat. |
| **Alur Eksekusi** | 1) Finalisasi `docs/LANDING-PAGE.md` → 2) Bangun UI prototype throwaway (`/lab/landing-proto`) dengan 3 variasi visual untuk uji rasa → 3) Terapkan variasi terpilih ke `/`. | Memisahkan data & state machine murni di `src/lib/landing/` agar prototype dan produksi memakai logic yang sama. |

---

## 2. Aturan Keras (`AGENTS.md`) & Guardrails Anti-Slop

### A. Aturan Klinis & Produk (Wajib Dipatuhi di Setiap Copy & Visual)
1. **Tidak pernah mengarang ambang batas klinis.** Setiap angka contoh di landing page (mis. batas sudut `90°` atau `100°`, kecepatan `120°/s`, jeda `300 ms`) **wajib** diberi label eksplisit `CONTOH · BUKAN NILAI KLINIS` dan disertai keterangan bahwa batas asli ditetapkan terapis per pasien per latihan.
2. **Tidak mendiagnosis & tidak menggantikan terapis.** Rehat tidak mengubah program latihan secara otomatis. Copy alert selalu diposisikan sebagai *"melewati batas yang diatur terapis"*, bukan *"gerakan berbahaya secara medis"*.
3. **Kepatuhan (*adherence*) ≠ indikator pemulihan.** Jumlah sesi yang selesai tidak pernah disebut atau digambarkan sebagai skor/persentase kesembuhan.
4. **Tidak terpantau = tidak aman.** Jika koneksi sensor HP berhenti (layar terkunci, tab pindah, izin dicabut), sesi otomatis dijeda.
5. **Kejujuran ruang lingkup sensor.** Hanya mengklaim **2 latihan lengan** (fleksi bahu dengan HP di lengan atas; fleksi siku dengan lengan atas di meja dan HP di lengan bawah) serta hanya mengukur **sudut & kecepatan sudut** (bukan jarak/posisi, bukan gerak bebas siku, bukan kompensasi batang tubuh, bukan kaki).

### B. Guardrails Anti-Slop (Visual & UX)
- **Tanpa emoji** di mana pun (UI, badge, heading, FAQ). Gunakan ikon `lucide-react` saja secara hemat.
- **Border tipis mengalahkan shadow berat:** Gunakan hairline border `1px solid var(--color-border)` dan shadow sangat ringan (`--shadow-card` hanya untuk kartu utama yang butuh elevasi). Tidak ada neon glow, glassmorphism berlebihan, atau floating orb dekoratif.
- **Tidak ada ilustrasi stok / AI art generik:** Visual produk harus berupa **diagram interaktif SVG berbasis geometri gerak nyata** (mengadaptasi `HowItWorks.tsx` dan `BodyBuddy.tsx`) serta kartu data nyata (`tabular-nums`).
- **Animasi fungsional saja:** Memakai `motion/react`, durasi transisi ≤ 250 ms, dan **wajib** menghormati `prefers-reduced-motion` (mematikan auto-play dan transisi gerak bila aktif).
- **Zero external runtime network calls:** Font Poppins sudah self-hosted lewat `next/font/google`, semua SVG/aset lokal.
- **Aksesibilitas:** Kontras minimal WCAG AA, tombol interaktif ≥ 44px (≥ 56px untuk CTA utama di mobile), `aria-pressed` pada tab/step interaktif, `aria-expanded` pada FAQ accordion.

---

## 3. Diferensiasi Visual: Terinspirasi TERMA, Tetap Unik Milik Rehat

Agar landing page tidak terasa seperti *clone* mentah dari TERMA:

| Aspek | Pola TERMA (Referensi) | Identitas Unik Rehat (Target Kita) |
| --- | --- | --- |
| **Suasana Hero** | Dark slate-navy (`#163751`) + dot-grid + warm amber glow. | **Deep clinical teal** (`#0d3b37` → `#0f4f49`) + **geometri busur derajat tipis (`0°–180°`)** sebagai motif biomekanika halus — tidak pakai dot-grid dan tidak pakai amber glow. |
| **Komposisi Hero** | Centered stack + kartu 3-langkah mengambang di bawah. | Tetap menjaga ritme kontainer gelap + kartu interaktif putih, tetapi kartu interaktifnya menampilkan **busur sudut lengan hidup (SVG)** + bacaan `tabular-nums` + status `Dalam batas` / `Dijeda`. (Akan diuji dalam 3 variasi tata letak di `/lab/landing-proto`.) |
| **Palet Permukaan** | Off-white + warm sand/cream callout blocks. | Latar **sage-paper** (`#eef3f2`) + kartu putih bersih (`#ffffff`) + blok highlight **soft teal tint** (`#e3f2ef` / `--color-surface-tint`) yang langsung nyambung dengan `/dashboard` & `/phone`. |
| **Tipografi** | `Geist` sans-serif. | `Poppins` (`400/500/600/700`, `tracking-tight` pada H1/H2, `tabular-nums` untuk semua angka sudut/kecepatan/sesi). |
| **Fokus Tengah** | Diorama proyek konstruksi + 3 kartu hardware IoT. | **Pemilih 2 Latihan Lengan Berbasis HP (Rp 0)** dengan diagram pemasangan HP pada lengan atas & lengan bawah serta penjelasan fisika sederhana (gravitasi + giroskop). |

---

## 4. Design Tokens & Skala Tipografi

Menggunakan token yang sudah ada di [src/app/globals.css](../src/app/globals.css), dengan penambahan **maksimal 3 token baru** khusus untuk kontras hero & blok highlight:

```css
/* Token tambahan di @theme (src/app/globals.css) */
--color-hero: #0d3b37;          /* Latar deep-teal untuk hero container */
--color-hero-subtle: #144d47;   /* Border / aksen garis busur tipis di dalam hero */
--color-surface-tint: #e2f1ee;  /* Blok kontainer pemecah ritme (pengganti sand block TERMA) */
```

Skala tipografi & ritme spasi:
- **Container max-width:** `max-w-6xl` (`1152px–1200px`), blok teks editorial `max-w-3xl` (`768px`).
- **H1 Hero:** `text-4xl sm:text-5xl lg:text-[3.5rem] leading-[1.08] font-semibold tracking-tight`.
- **H2 Section:** `text-2xl sm:text-3xl lg:text-[2.25rem] leading-[1.15] font-semibold tracking-tight`.
- **Eyebrow / Micro-label:** `text-xs font-semibold uppercase tracking-[0.12em]`.
- **Body:** `text-base leading-relaxed text-muted`.
- **Vertical section rhythm:** `py-16 sm:py-24` (`64px–96px`), memberi ruang napas editorial.

---

## 5. Peta Section & Copy Blueprint

### Header (Statis, bukan sticky, tinggi ~76px)
- **Kiri:** Brand mark `Rehat` + sub-label sangat halus (opsional di desktop).
- **Tengah:** 3 anchor link: `Latihan` (`#latihan`) · `Peran` (`#peran`) · `Cara kerja` (`#cara-kerja`) · `FAQ` (`#pertanyaan`). *(Pilih maksimal 3–4 link agar tidak penuh.)*
- **Kanan:** 1 pill CTA bersih: **`Buka dashboard →`** (`/dashboard`).

---

### Section 1 — Hero (`rounded-2xl`, latar `--color-hero`, motif busur sudut tipis)
- **Micro-badge atas:** `REHABILITASI LENGAN DI RUMAH · SENSOR HP (RP 0)`
- **H1:** `Latihan lengan di rumah. Batas terapis tetap terjaga.`
- **Subjudul (2 baris):** `Rehat mengubah ponsel pasien menjadi pemantau sudut dan kecepatan gerak, lalu mencatat setiap sesi dan pelanggaran batas agar terapis dapat meninjau tanpa menebak.`
- **CTA Pair:**
  - Primer (pill putih, teks `--color-hero`): **`Buka dashboard perawat →`** (`/dashboard`)
  - Sekunder (outline tipis putih/transparan): **`Coba mode HP pasien`** (`/phone`)
- **Caption 1 baris:** `Terapis atur batas → pasien latihan dengan HP → suara & jeda saat lewat batas → laporan masuk dashboard.`
- **Kartu Interaktif 3 Langkah (putih, `rounded-xl`, `max-w-4xl`, auto-play + klik + `Putar ulang`):**
  - **Rail kiri (3 tombol step dengan `aria-pressed`):**
    1. `1 / 3 · Batas terapis` — Terapis menentukan batas sudut & kecepatan per pasien.
    2. `2 / 3 · Pantau di HP` — Sensor HP mengecek sudut gerak secara real-time di perangkat (edge).
    3. `3 / 3 · Ringkasan sesi` — Sesi dan kejadian lewat batas masuk ke daftar prioritas perawat.
  - **Panel kanan (preview dinamis per step):**
    - Step 1: Kartu parameter contoh (`Batas sudut: 100°`, `Batas kecepatan: 120°/s`, `Jeda deteksi: 300 ms`, aksi `Suara + jeda`) + badge **`CONTOH · BUKAN NILAI KLINIS`**.
    - Step 2: Mini visual SVG lengan + HP (geometri `HowItWorks`) yang bergerak melewati garis putus-putus `100°` → angka `112°` berubah merah → pill `"Turunkan sedikit lengannya." · Dijeda`.
    - Step 3: Kartu ringkasan sesi pasien ilustratif (jumlah repetisi, sudut puncak, 1 kejadian lewat batas, status `Tercatat` — tanpa skor pemulihan).
  - **Footer kartu:** Jalur progres tipis di kiri + tombol **`Putar ulang`** di kanan bawah.

---

### Section 2 — Satu HP, Dua Latihan Lengan (`#latihan`)
*(Pengganti Diorama + Hardware TERMA; menegaskan keunggulan biaya Rp 0 dan batasan sensor secara jujur.)*
- **Header editorial (centered `max-w-3xl`):**
  - Eyebrow: `TANPA ALAT TAMBAHAN`
  - H2: `Satu ponsel di rumah. Dua latihan lengan terukur.`
  - Subjudul: `Memanfaatkan akselerometer dan giroskop bawaan ponsel untuk mengukur kemiringan terhadap gravitasi — tanpa kamera wajib, tanpa perangkat IoT tambahan.`
- **Panel Interaktif 2 Tab (`rounded-xl`, border `1px`):**
  - **Tab 1 — Fleksi bahu:**
    - Posisi pemasangan: *"HP di sisi luar lengan atas, layar menghadap keluar, bagian atas HP ke arah bahu."*
    - Ilustrasi SVG interaktif: tampilan samping bahu & lengan atas + posisi HP + zona sudut aman + garis batas contoh.
    - Yang diukur: sudut kemiringan lengan atas dari posisi kalibrasi (`0°`) dan kecepatan rotasi (`°/s`).
  - **Tab 2 — Fleksi siku (lengan atas di meja):**
    - Posisi pemasangan: *"Lengan atas bersandar tenang di meja. HP di lengan bawah, layar menghadap keluar."*
    - Ilustrasi SVG interaktif: lengan atas bertumpu di permukaan meja, lengan bawah menekuk naik + posisi HP.
    - Yang diukur: sudut tekuk lengan bawah relatif terhadap posisi awal di meja dan kecepatan gerak (`°/s`).
- **Strip 3 Fakta Jujur di bawah tab (3 kolom ringkas, hairline border):**
  1. **Kalibrasi 3 detik tiap sesi:** Arah gravitasi awal direkam ulang agar pemasangan HP yang agak miring tetap terbaca konsisten.
  2. **Jalan di HP (offline-first):** Keputusan peringatan berjalan lokal tanpa menunggu internet; ringkasan sesi disinkronkan saat koneksi kembali.
  3. **Batas cakupan yang jelas:** Hanya mengukur sudut dan kecepatan sudut (tidak menghitung jarak/posisi, tidak mengklaim gerak siku bebas atau kaki).

---

### Section 3 — Dua Peran & Walkthrough "Putar Alur" (`#peran`)
- **Header 2 kolom:**
  - Kiri: Eyebrow `UNTUK SIAPA` + H2 `Dua peran. Satu lingkaran pantau.`
  - Kanan: Paragraf singkat bahwa pasien tetap berlatih mandiri di rumah, sementara kendali batas klinis sepenuhnya tetap berada di tangan terapis/perawat.
- **2 Kartu Peran (grid 2 kolom sejajar, bukan 3):**
  1. **Terapis / Perawat** (`/dashboard`): Mendaftarkan pasien (tanpa butuh email pasien), menyusun program latihan dan batas aman per pasien, memantau latihan live hingga 4 pasien di Ruang Pantau, meninjau tren sudut & kejadian lewat batas, serta menulis catatan evaluasi.
  2. **Pasien** (`/phone`): Memindai QR / memasukkan kode 8 huruf untuk terhubung, memulai latihan dengan tombol besar + panduan suara bahasa Indonesia, mendapat peringatan suara & jeda otomatis saat melewati batas, dan dapat menandai sesi sebagai *"selesai"*, *"tidak sanggup"*, atau *"ditunda"* tanpa dianggap gagal.
- **Sub-blok Interaktif "Putar alur" (grid 2 kolom ala TERMA):**
  - Kiri: 3 langkah yang bisa diklik atau diputar otomatis lewat tombol **`Putar alur`**:
    1. `Terapis menetapkan program & batas`
    2. `Pasien latihan di rumah dengan panduan HP`
    3. `Terapis meninjau catatan & menyesuaikan`
  - Kanan: Kartu preview hidup yang memperlihatkan perpindahan konteks dari *Pengaturan Batas (Dashboard)* → *Sesi Aktif + Jeda Otomatis (HP)* → *Daftar Prioritas & Catatan (Dashboard)*.

---

### Section 4 — Alur Operasional 3 Tahap (`#cara-kerja`)
- **Header 2 kolom:**
  - Kiri: Eyebrow `CARA KERJA` + H2 `Dari pengaturan batas sampai evaluasi sesi.`
  - Kanan: Penjelasan singkat bahwa setiap tahap langsung tersedia di aplikasi web Rehat hari ini.
- **Grid 3 Kolom Tahap (dengan link langsung ke route aktif):**
  - **01 · Siapkan program (`/dashboard`)**
    - Tambah pasien & buat kode tautan QR
    - Pilih latihan & atur *Safety Envelope* (sudut, kecepatan, debounce, aksi jeda)
  - **02 · Latihan terpantau di rumah (`/phone`)**
    - Kalibrasi 3 detik & hitung repetisi dengan histeresis
    - Peringatan suara bahasa Indonesia + jeda otomatis jika melewati batas atau sensor terputus
  - **03 · Tinjau & tindak lanjut (`/dashboard`)**
    - Daftar prioritas pasien (*work list*) berdasarkan alert, sesi terlewat, dan lonjakan pelanggaran batas
    - Tren sudut 28 hari (Theil–Sen) & kehalusan gerak deskriptif (SPARC) + catatan terapis

---

### Section 5 — "Bukan sekadar angka. Ada alasan di balik batas." (`rounded-2xl`, latar `--color-surface-tint`)
*(Split asimetris ~55% kiri / ~45% kanan ala TERMA.)*
- **Kolom Kiri:**
  - Eyebrow: `TRANSPARANSI & KESELAMATAN`
  - H2: `Bukan sekadar angka. Ada alasan di balik setiap peringatan.`
  - 3 Poin prinsip keras `AGENTS.md`:
    1. **Batas berasal dari terapis:** Aplikasi tidak pernah menentukan sendiri mana gerakan yang aman. Setiap peringatan selalu merujuk ke batas yang ditetapkan terapis untuk pasien tersebut.
    2. **Tidak terpantau = tidak aman:** Jika layar HP mati, izin sensor dicabut, atau sinyal sensor berhenti > 500 ms, sesi dijeda dan ditandai *Tidak terpantau* — bukan dianggap aman.
    3. **Kepatuhan dipisah dari metrik gerak:** Jumlah sesi yang selesai dicatat terpisah dari sudut puncak dan kehalusan gerak (SPARC). Tidak ada skor kesembuhan otomatis atau diagnosis.
- **Kolom Kanan (Kartu Putih `rounded-xl` — Ilustrasi Ringkasan Pasien):**
  - Header kartu: `Contoh ringkasan pasien` · Badge **`CONTOH · BUKAN NILAI KLINIS`**
  - Baris key-value rapi (`tabular-nums`):
    - Latihan aktif: `Fleksi bahu · Batas v2 (diatur terapis)`
    - Batas contoh: `Maks 100° · Maks 120°/s · Jeda otomatis`
    - Status sensor: `Aktif (50 Hz) · Kalibrasi valid`
    - Ringkasan 7 hari (kepatuhan): `4 selesai · 1 ditunda · 0 tidak sanggup`
    - Kejadian batas: `1 kali melewati batas (dijeda & tercatat)`
  - Link bawah kartu: **`Buka dashboard perawat →`** (`/dashboard`)

---

### Section 6 — Siklus 4 Tahap + FAQ (`#pertanyaan`) + Bottom CTA + Footer
- **Siklus 4 Tahap (grid 4 kolom bernomor `01`–`04`):**
  - `01 · Program & batas` — Terapis membuat rencana & batas aman.
  - `02 · Tautkan HP` — Pasien scan QR atau ketik kode 8 huruf.
  - `03 · Latihan mandiri` — Sensor HP memantau secara real-time & offline-safe.
  - `04 · Evaluasi berkala` — Ringkasan sesi masuk ke dashboard terapis.
- **FAQ Accordion (`#pertanyaan`, 5 pertanyaan tajam untuk juri & pengguna):**
  1. *Apakah Rehat mendiagnosis kondisi stroke atau menentukan batas gerakan sendiri?* → Tidak. Semua batas sudut, kecepatan, dan aksi jeda ditetapkan oleh terapis per pasien. Rehat adalah alat bantu pemantauan dan pencatatan, bukan pengganti dokter atau fisioterapis.
  2. *Kenapa hanya memakai HP tanpa sensor tambahan (IoT)?* → Agar biaya perangkat keras Rp 0 dan bisa langsung dipakai di rumah dengan ponsel yang sudah dimiliki pasien. Cakupannya sengaja difokuskan pada 2 latihan lengan yang valid diukur dengan kemiringan gravitasi + giroskop.
  3. *Apa yang terjadi jika layar HP mati atau koneksi internet terputus saat latihan?* → Jika sensor berhenti > 500 ms (mis. layar mati), latihan otomatis dijeda (*tidak terpantau = tidak aman*). Jika hanya internet yang putus, sensor dan peringatan tetap berjalan lokal di HP, dan ringkasan sesi disinkronkan saat koneksi kembali.
  4. *Apakah data mentah sensor disimpan di server?* → Tidak. Demi minimisasi data, server hanya menyimpan ringkasan sesi, kejadian pelanggaran batas, dan catatan terapis — bukan rekaman mentah sensor per milidetik.
  5. *Bagaimana cara mencoba Rehat sekarang tanpa menyiapkan pasien sungguhan?* → Buka `/dashboard` untuk mendaftar/masuk sebagai perawat, atau buka `/phone` lalu pilih *"Coba tanpa sensor → Data sintetis"* untuk melihat simulasi gerak dan peringatan langsung di browser. *(Pengujian pada orang sehat tidak membuktikan efektivitas klinis pada pasien stroke.)*
- **Bottom CTA (`rounded-2xl`, latar `--color-surface-tint`):**
  - H2: `Mulai dari satu pasien dan satu ponsel.`
  - 2 tombol: **`Buka dashboard perawat →`** (`/dashboard`) & **`Buka mode HP pasien`** (`/phone`).
- **Footer (sederhana, 1–2 baris):**
  - `Rehat · Pemantauan latihan rehabilitasi lengan di rumah berbasis sensor ponsel.`
  - Disclaimer singkat: `Bukan alat diagnosis medis dan tidak menggantikan keputusan klinis terapis atau dokter.`

---

## 6. Arsitektur Modul (`/codebase-design`)

Kita menerapkan prinsip **deep modules**: logika konten, validasi copy ilustratif, dan state machine stepper ditaruh di balik **interface** yang kecil dan murni di `src/lib/landing/`, terpisah bersih dari lapisan render React di `src/components/landing/`.

### Peta Seam & Modul

```text
src/lib/landing/                  ← Pure TS (tanpa React, tanpa DOM, 100% unit-testable)
  ├── content.ts                  ← Module: seluruh copy terstruktur, link, FAQ, data contoh berlabel
  └── stepper.ts                  ← Module: pure state machine untuk Hero 3-step & Walkthrough "Putar alur"

src/components/landing/           ← UI Adapters di atas seam src/lib/landing/
  ├── LandingHeader.tsx           ← Static 76px header
  ├── HeroSection.tsx             ← Deep-teal arc hero + HeroFlowCard (konsumsi stepper.ts)
  ├── ExerciseShowcase.tsx        ← 2-tab "Satu HP, dua latihan lengan" + SVG geometri lengan
  ├── RolesAndFlowSection.tsx     ← 2 kartu peran + Walkthrough "Putar alur" (konsumsi stepper.ts)
  ├── WorkflowGridSection.tsx     ← 3 tahap operasional (#cara-kerja)
  ├── TransparencySection.tsx     ← Split asimetris "Bukan sekadar angka" + kartu contoh pasien
  ├── LifecycleAndFaqSection.tsx  ← 4 tahap + FAQ accordion + Bottom CTA + Footer
  └── LandingPage.tsx             ← Komposisi halaman utuh (1 interface kecil, tanpa props rumit)
```

### Detail Interface & Depth

1. **`src/lib/landing/stepper.ts` (Deep Module untuk semua stepper interaktif)**
   - **Seam:** Memisahkan aturan perpindahan step (*auto-play*, klik manual membatalkan auto-play, `Putar ulang` mereset ke step 0 & menyalakan auto-play, `reducedMotion: true` mencegah auto-advance) dari `useEffect`/`setInterval` React.
   - **Interface minimal:**
     - `createStepper(count: number, opts?: { autoPlay?: boolean; reducedMotion?: boolean }): StepperState`
     - `stepNext(state): StepperState`
     - `stepSelect(state, index): StepperState`
     - `stepReplay(state, reducedMotion?): StepperState`
   - **Leverage:** Dipakai oleh 2 modul berbeda (`HeroFlowCard` dan `RolesAndFlowSection` *"Putar alur"*) sekaligus di semua variasi UI prototype (`/lab/landing-proto`), dan cukup dites lewat 1 file unit test `tests/landing-stepper.test.ts`.

2. **`src/lib/landing/content.ts` (Data Module)**
   - **Seam:** Satu sumber konten untuk landing page produksi maupun 3 variasi prototype.
   - **Invariant yang bisa dites otomatis (`tests/landing-content.test.ts`):**
     - Tidak ada link ke `/lab` di struktur navigasi/section landing page.
     - Semua data contoh numerik membawa flag `illustrative: true`.
     - Tidak ada emoji dalam seluruh string konten.

3. **Rencana Migrasi Routing (Saat Implementasi Final)**
   - [src/app/dashboard/page.tsx](../src/app/dashboard/page.tsx): ubah dari `redirect("/")` menjadi render `<DashboardApp />` (dengan `metadata.title = "Rehat · Dashboard perawat"`).
   - [src/app/page.tsx](../src/app/page.tsx): ubah menjadi render `<LandingPage />` (dengan `metadata.title = "Rehat · Latihan lengan di rumah, terpantau terapis"`).
   - Audit semua tautan internal yang sebelumnya mengarah ke `/` dengan maksud ke dashboard (contoh yang sudah ditemukan: [src/app/lab/page.tsx](../src/app/lab/page.tsx) baris 51 `<Link href="/">Kembali ke dashboard</Link>` → ubah ke `href="/dashboard"`).

---

## 7. Rencana UI Prototype Throwaway (`/prototype`)

Sesuai kesepakatan Q6, **sebelum mengubah `/`**, kita akan membangun 1 route prototype throwaway di **`/lab/landing-proto`** (otomatis `noindex` di bawah `/lab`, tanpa menyentuh DB, tanpa merusak `/` atau `/dashboard`).

Route ini akan menerima query param `?v=1|2|3` dan menampilkan **floating bottom switcher bar** untuk membandingkan 3 variasi visual radikal yang memakai data & stepper yang sama dari `src/lib/landing/`:

- **Variasi 1 (`?v=1` — *Deep-Teal Arc Editorial*, rekomendasi utama):** Hero deep-teal berujung bulat dengan motif busur derajat tipis, centered headline + kartu interaktif 3 langkah mengambang di bawah, diikuti ritme section terang (`#eef3f2`) & blok `--color-surface-tint`.
- **Variasi 2 (`?v=2` — *Asymmetric Clinical Split*):** Hero deep-teal 2 kolom sejajar di desktop (kiri: headline + 2 CTA; kanan: live SVG arm-angle + 3-step switcher langsung di *above-the-fold*), terasa lebih padat untuk demo juri di layar proyektor 16:9.
- **Variasi 3 (`?v=3` — *Calm Paper + Deep-Teal Strip*):** Latar hero terang sage-paper dengan kartu biomekanika deep-teal kontras di tengah (membalik hierarki gelap-terang untuk membandingkan rasa "tenang medis" vs "bold editorial").

Setelah tim memilih 1 variasi (atau gabungan elemen terbaiknya), variasi terpilih dipindahkan ke `src/components/landing/` & `src/app/page.tsx`, sementara `/lab/landing-proto` dibersihkan atau diarsipkan di branch terpisah sesuai aturan skill `/prototype`.

---

## 8. Checklist Verifikasi Sebelum Merge ke `/`

- [ ] `bun test` lulus termasuk `tests/landing-stepper.test.ts` dan `tests/landing-content.test.ts`.
- [ ] `bunx tsc --noEmit` dan `bunx biome check` bersih tanpa error.
- [ ] Tidak ada angka klinis tanpa label `CONTOH · BUKAN NILAI KLINIS`, tidak ada klaim diagnosis/skor pemulihan, tidak ada mention IoT, tidak ada link `/lab`.
- [ ] Semua link `/dashboard` dan `/phone` bekerja; link *"Kembali ke dashboard"* di `/lab` dan halaman lain tidak salah arah ke landing page.
- [ ] Uji responsif di **mobile 375px** dan **desktop 1280px**, termasuk `prefers-reduced-motion: reduce`.

---

## 9. Tema terang/gelap, toggle, dan link preview (29 Nov 2026)

Keputusan Abe: dark mode tetap dibuat, dan pengguna diberi tombol untuk memilih tema.

### Tema

- Palet gelap didefinisikan sebagai token di `src/app/globals.css` pada selector `:root[data-theme="dark"]`. Komponen tidak diberi varian gelap satu per satu; mereka tetap memakai `bg-surface`, `text-muted`, `bg-ink`, dan seterusnya.
- `public/theme-init.js` berjalan sebelum paint, membaca `localStorage["rehat-theme"]`, lalu jatuh ke `prefers-color-scheme` bila belum ada pilihan. Dipasang lewat `<Script strategy="beforeInteractive">` di root layout.
- `src/components/ui/ThemeToggle.tsx` menulis `data-theme` dan `localStorage`. Letaknya: navbar landing dan slot kanan komponen `Screen`, sehingga `/dashboard`, `/phone`, `/screen`, `/asl`, `/gesture`, dan `/lab` semuanya punya tombol yang sama.
- Ikon tombol dipilih di CSS (`.theme-icon-light` / `.theme-icon-dark`), bukan di state React, supaya markup server dan client identik.
- Pasangan warna yang ikut dibalik: `primary`/`primary-fg`, `danger|warning|success` dengan varian `-soft` dan `-fg`. `text-on-ink` sengaja dipisah dari `text-primary-fg` karena panel ink dan tombol primary butuh warna teks yang berlawanan di mode gelap.
- Palet chart `series-1..3` ikut diterangkan supaya garis tetap terbaca di permukaan gelap.
- WebGL hero (`world/World3D.tsx`) membaca `--color-bg` dan `--color-needle` dari CSS dan memperbaruinya lewat `MutationObserver` saat tombol ditekan. Tanpa itu, jarum tetap berwarna palet lama setelah toggle.

### Link preview

- `src/app/opengraph-image.tsx` dan `twitter-image.tsx` menghasilkan kartu 1200×630 dari satu renderer di `src/app/_og/og-card.tsx`. Keduanya statis (dibuat saat build), tanpa aset biner dan tanpa permintaan jaringan.
- `metadataBase` di root layout mengikuti `NEXT_PUBLIC_SITE_URL`, lalu `VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL`, lalu `http://localhost:3000`. `og:url`, `og:image`, dan `twitter:image` memakai basis ini.
- `title`, `description`, `openGraph`, dan `twitter` untuk halaman `/` ada di `src/app/page.tsx`. Judul metadata tidak dijadikan template `%s · Rehat` karena halaman sudah menulis judul lengkapnya sendiri.

### Verifikasi

- `bun test` 340 lulus, `bunx tsc --noEmit` bersih, `bunx biome check` bersih, `bun run build` sukses; route `/opengraph-image` dan `/twitter-image` tercetak sebagai static.
- Toggle diuji lewat CDP: OS gelap tanpa pilihan menghasilkan `data-theme="dark"`; setelah klik, `data-theme="light"` dan `localStorage["rehat-theme"]="light"`.
- Screenshot gelap diperiksa untuk `/`, `/dashboard`, `/phone`; tidak ada teks gelap di atas permukaan gelap pada kartu utama.
- Ditemukan dan diperbaiki saat verifikasi: `NoiseArt` membuat string `points` dari `Math.sin`/`cos` tanpa pembulatan, sehingga server dan browser bisa menghasilkan digit terakhir berbeda dan memicu peringatan hydration. Sekarang dibulatkan ke satu desimal.

### Lanjutan 29 Nov 2026, permintaan Abe

- Toggle tema: di mode gelap ikon matahari yang diklik untuk balik ke terang, dan sebaliknya. Tombol di navbar landing diberi jarak tambahan dengan phone dock animasi supaya tidak menempel. Ikon dipilih di CSS; di produksi teruji `sun = block`, `moon = none` saat `data-theme="dark"`.
- Scroll skew diturunkan dari ±2.5° menjadi ±1° (`src/components/landing/fx/VelocitySkew.tsx`).
- Label "Atur program + batas / Terapis" di lingkaran `LoopSection` diangkat 12px supaya tidak menimpa simpul lingkaran.
- Rujukan di balik halaman sekarang tampil satu per satu. Chip bernomor 01 sampai 05 memilih rujukan, tombol "Semua" menampilkan kelima sekaligus. Status "1 / 5" memberi tahu posisi. Teruji lewat CDP: awal 1 item, klik Semua jadi 5, klik chip 03 kembali 1.
- Audit kontras mode gelap: teks `primary-soft` di atas panel ink diganti `primary-on-ink` (tetap pucet di kedua mode), status `warning-soft` diganti `warning-on-ink`, dan tubuh ilustrasi SVG `Scene2D` memakai `--color-figure` supaya tidak menyatu dengan latar gelap. Demo film: progress bar dan penanda sensor putus ikut diperbaiki.
- Catatan lingkungan: `bun run build` yang dijalankan bersamaan dengan `next dev` bisa membuat chunk CSS dev stale. Setelah build, dev server perlu dimulai ulang supaya aturan CSS terbaru ikut terpakai.
