# Script Presentasi & Video Demo Hackathon — Rehat

- **URL Demo:** `https://rehat-lac.vercel.app/`
- **Target Durasi:** ±4 menit 50 detik (maksimal 5 menit, buffer 10 detik)
- **Pemeran:** 4 orang (`Host`, `Pasien`, `Pendamping`, `Terapis`)
- **Prinsip Klinis (`AGENTS.md`):**
  - Semua angka batas saat demo (mis. `90°`, `300 ms`) disebut eksplisit sebagai **contoh yang diatur terapis untuk demo**, bukan nilai klinis baku.
  - Rehat **tidak mendiagnosis**, **tidak mengubah program otomatis**, dan **tidak menggantikan terapis**.
  - **Kepatuhan latihan ≠ indikator pemulihan** (tidak pernah disebut sebagai skor kesembuhan).
  - Peringatan diposisikan sebagai **"melewati batas yang diatur terapis"**, bukan penilaian bahaya medis otomatis.
  - Demonstrasi menggunakan anggota tim sehat — belum merupakan uji klinis pada pasien stroke.

---

## Peta Waktu & Peran

| Waktu | Durasi | Babak | Pemeran | Halaman |
| --- | --- | --- | --- | --- |
| `00:00 – 01:15` | 1m 15d | Pembukaan, Problem, Cara Kerja, & Role | **Host** | `/` (Landing Page) |
| `01:15 – 01:50` | 35d | Setup Program & Batas Gerak | **Terapis** | `/dashboard` |
| `01:50 – 02:55` | 1m 05d | Kalibrasi, Latihan Live, & Peringatan Suara + Jeda | **Pasien** + **Terapis** | `/phone` + `/dashboard` (split) |
| `02:55 – 03:35` | 40d | Warning Dua Arah & Insight Dashboard Terapis | **Pasien** ↔ **Terapis** | `/phone` ↔ `/dashboard` |
| `03:35 – 04:20` | 45d | Pemantauan Keluarga di `/care` | **Pendamping** | `/care` |
| `04:20 – 04:50` | 30d | Penutup, Keunggulan Arsitektur, & Catatan Etis | **Host** | `/` / kolase 3 layar |

---

## Naskah per Babak

### Babak 1 · Pembukaan & Landing Page (`00:00 – 01:15`) — **Host**

- **Visual:** Screen record membuka `https://rehat-lac.vercel.app/`. Scroll pelan dari Hero → Section Problem → Cara Kerja → Section *Untuk Siapa*.
- **Dialog:**
  > "Halo juri, kenalin kami dari tim **Rehat**. Rehat adalah platform pendampingan rehabilitasi lengan pasca-stroke di rumah yang menghubungkan terapis, pasien, dan pendamping dalam satu lingkaran pantau — **tanpa perlu beli alat sensor tambahan**, cukup pakai HP yang sudah ada di rumah.
  >
  > Masalahnya sederhana tapi nyata: setelah pasien pulang dari klinik, terapis nggak tahu apa yang terjadi di rumah. Pasien sering menebak-nebak apakah angkatan lengannya sudah cukup atau malah berlebihan, dan saat kontrol berikutnya, evaluasi sering hanya mengandalkan ingatan pasien.
  >
  > Di Rehat, **HP pasien jadi sensor gerak**. Akselerometer dan giroskop bawaan HP mengukur sudut dan kecepatan gerak lengan, lalu langsung membandingkannya di HP terhadap **batas yang ditetapkan oleh terapis**. Kalau lewat batas, HP langsung memberi peringatan suara dan menjeda latihan, lalu ringkasannya masuk ke dashboard terapis.
  >
  > Ada tiga peran yang terhubung: **Pasien** yang berlatih di `/phone`, **Terapis atau Perawat** yang mengatur batas dan memantau di `/dashboard`, serta **Pendamping** yang ikut memantau dari HP sendiri di `/care`. Mari kita lihat langsung alurnya."

---

### Babak 2 · Terapis Menyiapkan Batas (`01:15 – 01:50`) — **Terapis**

- **Visual:** Layar laptop menampilkan `/dashboard`. Tunjukkan sekilas daftar prioritas pasien (*work list*), lalu buka profil pasien demo → tab **Program & Batas** (*Safety Envelope*).
- **Dialog:**
  > "Saya sebagai **Terapis**. Di `/dashboard`, saya langsung melihat daftar pasien yang diurutkan berdasarkan prioritas — mana yang punya alert, mana yang beberapa hari nggak latihan.
  >
  > Sekarang saya buka profil pasien ini dan atur **Safety Envelope** untuk latihan **Fleksi Bahu**. Perlu dicatat, Rehat nggak pernah mengarang batas medis sendiri — semua batas diatur terapis per pasien. Untuk demo kali ini, saya set batas contoh di sudut maksimal **90 derajat**, batas kecepatan, jeda deteksi **300 milidetik**, dengan aksi **suara + jeda otomatis**. Setelah disimpan, batas terbaru ini langsung tersinkron ke HP pasien."

---

### Babak 3 · Kalibrasi, Latihan Live, & Peringatan Elevasi (`01:50 – 02:55`) — **Pasien + Terapis (Split-Screen)**

- **Visual:** Split screen — kiri: kamera + layar HP **Pasien** (`/phone`, HP terpasang di sisi luar lengan atas); kanan: layar laptop **Terapis** (`/dashboard` tab **Live**, menampilkan stickman *BodyBuddy* dan sudut real-time).
- **Aksi & Dialog — Pasien:**
  > "Saya sebagai **Pasien**. Di `/phone`, saya pilih posisi HP di lengan atas, lalu tekan **Mulai Latihan**. Pertama, saya diam dulu 3 detik untuk **kalibrasi** supaya posisi awal lengan terekam sebagai 0 derajat."
  - *(Tunggu 3 detik hingga suara "Kalibrasi selesai" terdengar dan fase masuk berjalan.)*
  > "Sekarang saya mulai angkat lengan pelan di dalam batas aman."
  - *(Angkat lengan ~60°–70° lalu turun 2 kali. Di layar Terapis, stickman bergerak real-time warna hijau dan repetisi bertambah.)*
- **Dialog — Terapis (sambil menunjuk layar Live):**
  > "Di dashboard saya, pergerakan lengan pasien tampil real-time lewat visualisasi stickman, sudut aktual, dan hitungan repetisi."
- **Aksi & Dialog — Pasien (sengaja melewati batas 90°):**
  > "Sekarang saya coba angkat lebih tinggi melewati batas 90 derajat yang tadi diatur terapis."
  - *(Tahan lengan di >100° sebentar. Pastikan **suara peringatan bahasa Indonesia dari HP terdengar jelas ke mic**, latihan otomatis **dijeda**, dan layar Terapis berubah merah menampilkan alert "Lewat batas".)*
  > "Begitu lewat batas lebih lama dari jeda deteksi, HP langsung bicara dalam bahasa Indonesia dan menjeda latihan — semuanya diproses lokal di HP, jadi tetap jalan meski internet putus. Dan kalau layar HP mati atau sensor berhenti, sesi juga otomatis dijeda karena tidak terpantau berarti tidak aman."

---

### Babak 4 · Warning Dua Arah & Insight Dashboard (`02:55 – 03:35`) — **Pasien ↔ Terapis**

- **Visual:** Split screen tetap aktif:
  1. **Terapis → Pasien:** Terapis menekan tombol **Panggil / Pesan** (atau **Jeda**) di `/dashboard` → HP Pasien berbunyi chime/suara panggilan perawat dan menampilkan kartu pesan.
  2. **Pasien → Terapis:** Pasien menekan tombol **Minta Bantuan** di `/phone` → di `/dashboard` muncul overlay peringatan darurat (*EmergencyOverlay*) dengan nama pasien.
  3. Terapis menutup overlay, lalu membuka tab **Ringkasan / Tren** pasien.
- **Dialog — Terapis:**
  > "Komunikasinya dua arah. Kalau di layar Live saya lihat pasien perlu istirahat, saya bisa langsung kirim pesan atau jeda ke HP-nya. Sebaliknya, kalau pasien merasa tidak nyaman, satu tombol bantuan di HP langsung memunculkan peringatan prioritas di dashboard saya.
  >
  > Setelah sesi selesai, saya nggak dibanjiri data mentah per milidetik. Dashboard hanya menampilkan ringkasan yang mudah dibaca: jumlah sesi dan kepatuhan jadwal, **terpisah** dari tren sudut puncak 28 hari, kehalusan gerak deskriptif, riwayat kejadian lewat batas, serta kolom catatan evaluasi terapis."

---

### Babak 5 · Pemantauan Keluarga di `/care` (`03:35 – 04:20`) — **Pendamping**

- **Visual:** Screen record HP **Pendamping** membuka `/care` (langsung tampil halaman utama pasien). Scroll pelan: status **Live** → **Grafik gerak** → **Peringatan** → **Quick report 7 hari** → **Latihan dari terapis** → tunjukkan tombol **SOS** di kanan bawah.
- **Dialog — Pendamping:**
  > "Saya sebagai **Pendamping** di rumah. Lewat `/care` di HP saya sendiri, saya bisa langsung memantau kondisi pasien tanpa harus membuka laptop.
  >
  > Di tab **Home** dan **Live**, saya bisa lihat apakah pasien sedang latihan sekarang, apakah perawat sedang ikut memantau, dan bagaimana posisi lengannya terhadap garis merah batas terapis.
  >
  > Di **Quick Report 7 hari** dan **Grafik gerak**, saya dapat ringkasan singkat yang mudah dipahami orang awam — berapa kali latihan minggu ini, sudut tertinggi, dan kapan saja ada peringatan lewat batas — lengkap dengan panduan gerakan dari terapis. Ada juga tombol **SOS** berisi tanda bahaya stroke BE-FAST dan akses cepat telepon 119. Di sini saya fokus memantau dan mendampingi, tanpa bisa mengubah batas klinis dari terapis."

---

### Babak 6 · Penutup & Kejujuran Teknis (`04:20 – 04:50`) — **Host**

- **Visual:** Kembali ke landing page `/` atau kolase 3 layar (`/dashboard`, `/phone`, `/care`).
- **Dialog:**
  > "Singkatnya, Rehat menutup celah antara klinik dan rumah dengan tiga prinsip: biaya hardware **Rp 0** karena memanfaatkan sensor ponsel, keputusan keselamatan berjalan **di HP secara offline-first** dengan minimisasi data ke server, serta kendali klinis sepenuhnya tetap di tangan terapis.
  >
  > Sebagai catatan penting: Rehat bukan alat diagnosis, kepatuhan latihan tidak pernah kami sebut sebagai skor kesembuhan, dan demonstrasi hari ini dilakukan oleh tim sehat — belum merupakan uji klinis pada pasien stroke.
  >
  > Terima kasih, kami dari tim Rehat siap menjawab pertanyaan juri."

---

## Checklist Persiapan Sebelum Take Video

- [ ] **Volume HP Pasien maksimal & dekatkan ke mic** saat momen breach sudut (>90°) dan saat Terapis mengirim ping, agar suara bahasa Indonesia terdengar jelas di rekaman.
- [ ] **Set batas sudut contoh di `80°–90°`** supaya Pasien mudah memicu peringatan tanpa canggung di depan kamera.
- [ ] **Pastikan akses HTTPS (`https://rehat-lac.vercel.app/phone`)** dan izin sensor gerak + suara sudah diberikan (khususnya jika memakai iPhone/Safari).
- [ ] **Siapkan data histori dummy** pada akun Pasien Demo agar Grafik Gerak 28 hari, Quick Report 7 hari, dan daftar Peringatan di `/dashboard` dan `/care` sudah terisi lengkap.
- [ ] **Cek koneksi & login di 3 perangkat** (Laptop `/dashboard`, HP 1 `/phone`, HP 2 `/care`) sebelum mulai merekam.
