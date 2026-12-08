# Soal Interview Fisioterapis / Dokter Sp.KFR — Rehat

> **Tujuan dokumen ini:** Memperbaiki 6 draft pertanyaan awal agar **sesuai dengan kode aktual Rehat**, **tidak mengarahkan jawaban (*non-leading*)**, **bebas jargon engineering yang membingungkan klinisi**, dan menjawab langsung catatan juri **Pak Yudha**:
> *"Langkah berikutnya pastikan validasi akurasi sudut di berbagai tipe HP dan uji usability langsung bersama fisioterapis serta pasien segera dijalankan."*
>
> **Catatan etika (`AGENTS.md`):** Wawancara ini untuk menggali kebutuhan klinis dan uji usability antarmuka bersama fisioterapis (serta orang sehat/keluarga untuk simulasi usability). **Jangan** melakukan uji coba perangkat ke pasien stroke secara langsung tanpa izin etik dan pengawasan profesional.

---

## Bagian 1 — Evaluasi Kritis 6 Draft Soal Awal

Kenapa 6 draft soal sebelumnya terasa agak aneh atau kurang pas saat ditanyakan ke fisioterapis:

| # | Masalah Utama pada Draft Awal | Fakta di Kode / Prinsip Klinis | Perbaikan yang Dilakukan |
|---|---|---|---|
| **1** | **Mengarahkan jawaban (*leading*) & angka belum diukur.** Menanyakan *"kalau galat ±5°–8°, apakah masih aman?"* mendorong klinisi menjawab "ya/tidak" secara defensif, dan angka `±5°–8°` sendiri belum berasal dari pengukuran tim. | Di `AGENTS.md`, tim dilarang mengklaim angka akurasi sebelum mengukurnya sendiri. Selain itu, batas toleransi galat bergantung pada tujuan (pantau latihan rumah vs evaluasi klinis formal). | Ubah jadi pertanyaan terbuka: berapa batas selisih sudut yang masih bisa diterima fisioterapis untuk **pemantauan latihan rumah** (bukan alat ukur diagnosis/goniometer klinis). |
| **2** | **Terlalu banyak jargon sensor (*"1 segmen lengan"*).** Fisioterapis berpikir dalam gerakan sendi dan postur pasien, bukan istilah "segmen IMU". | Mode HP (`angle.ts`) mengukur kemiringan lengan atas (fleksi bahu) atau lengan bawah saat lengan atas diam di meja (fleksi siku), tanpa sensor badan/punggung. | Jelaskan dengan bahasa klinis sederhana (sambil peragakan HP di lengan atas), lalu tanyakan risiko kompensasi tersering dan posisi duduk paling aman yang biasa mereka ajarkan. |
| **3** | **Istilah *"titik nol"* rawan salah paham.** Bagi fisioterapis, 0° berarti posisi anatomis netral (lengan lurus penuh). Padahal Rehat memakai 0° **relatif terhadap posisi istirahat awal pasien**. | `src/lib/rehab/angle.ts` menyimpan vektor gravitasi awal `g0` selama 3 detik diam, lalu semua sudut dihitung relatif dari `g0` itu (bukan sudut anatomis mutlak). | Jelaskan bahwa 0° di Rehat = posisi istirahat nyaman pasien (mis. siku agak menekuk karena spastisitas), lalu tanyakan apakah patokan relatif seperti ini masuk akal atau justru membingungkan saat membaca grafik. |
| **4** | **Pilihan terlalu sempit (hanya °/detik vs preset).** Mengasumsikan terapis pasti butuh mengatur kecepatan sudut secara eksplisit. | Di `/dashboard`, terapis memang punya slider sudut maksimum, kecepatan maksimum (`°/s`), durasi tahan (`ms`), dan lama jeda (`detik`). | Tanyakan dulu parameter apa yang **biasanya** mereka tekankan ke pasien di rumah, baru tunjukkan slider `/dashboard` dan minta pendapat soal preset vs angka manual. |
| **5** | **FAKTA KELIRU terhadap kode aktual.** Draft menyebut *"kalau terulang 3 kali sesi otomatis dijeda (L2) lalu pendamping dikabari"*. | Di `src/lib/rehab/envelope.ts`, **tidak ada aturan 3x berulang**. Terapis yang memilih langsung aksi per latihan: `Peringatan suara` (`CUE_ONLY`) atau `Suara + jeda latihan` (`CUE_AND_PAUSE`) setelah gerakan melewati batas selama `debounceMs` (ilustrasi 300 ms). Push notifikasi otomatis (FCM) ke HP pendamping juga **belum aktif** (peringatan tampil di dashboard & `/care`). | Koreksi deskripsi sistem agar 100% jujur sesuai kode, lalu tanyakan kapan terapis memilih "suara saja" vs "suara + jeda", serta durasi tahan yang pas agar tidak memicu alarm palsu pada pasien tremor/spastis. |
| **6** | **Label tombol tidak sesuai kode + pertanyaan ya/tidak.** Draft menyebut *"Saya merasa sakit di layar jeda"* dan langsung menanyakan apakah sesi harus dikunci. | Di `src/app/phone/PhoneApp.tsx`, tombolnya berbunyi `Aku sakit` (saat latihan) dan `Stop, aku sakit` (saat dijeda). Saat ditekan, sesi berhenti dan muncul pesan agar pasien mengabari pendamping/terapis (belum mengunci akun). | Tanyakan secara terbuka: red flags apa yang wajib menghentikan latihan, dan bagaimana alur tindak lanjut yang ideal bagi terapis jika pasien melapor nyeri saat latihan di rumah. |

---

## Bagian 2 — Daftar Soal Interview Siap Pakai (Fisioterapis / Sp.KFR)

> **Tips wawancara:** Jangan membacakan seperti kuesioner kaku. Mulai dari pengalaman nyata mereka dulu (Blok A), baru tunjukkan demo singkat `/phone` dan `/dashboard` sebelum masuk Blok B–E.

### Blok A — Realita Latihan Pasien Stroke di Rumah (Validasi Urgensi Masalah)
*(Menjawab langsung celah skor Urgensi Masalah dari Pak Amru.)*

1. **Selama ini, kendala terbesar apa yang Bapak/Ibu temui ketika pasien pasca-stroke diberi program latihan lengan untuk dikerjakan mandiri di rumah?**
   - *Probe:* Dari sisi pasien/keluarga, biasanya mereka berhenti atau salah gerak karena apa? Dari sisi terapis, informasi apa yang paling sering "hilang" di antara jadwal kontrol?
   - *Keputusan di Rehat:* Memvalidasi apakah *problem framing* Rehat sesuai kenyataan lapangan.

2. **Saat pasien kontrol kembali, informasi apa saja yang paling Bapak/Ibu butuhkan untuk memutuskan apakah program latihannya perlu dinaikkan, dipertahankan, atau diturunkan?**
   - *Probe:* Apakah jumlah repetisi/sesi saja cukup, atau lebih butuh catatan keluhan nyeri, kelelahan, dan kapan gerakan keluar dari batas?
   - *Keputusan di Rehat:* Menentukan metrik apa yang harus jadi prioritas utama di tab Overview `/dashboard` (tetap menjaga aturan: kepatuhan ≠ pemulihan).

---

### Blok B — Akurasi Sudut, Kalibrasi Pasien Spastis & Risiko Kompensasi
*(Menjawab langsung catatan Pak Yudha soal akurasi sudut & batas klinis Mode HP.)*

3. **Rehat menggunakan sensor HP yang diikat di lengan untuk memantau latihan rumah—bukan sebagai alat diagnosis pengganti goniometer. Menurut Bapak/Ibu, berapa rentang selisih sudut (misalnya 3°, 5°, atau 10°) yang masih bisa diterima agar alat ini tetap berguna dan aman untuk panduan latihan di rumah?**
   - *Probe:* Untuk latihan fleksi bahu dan fleksi siku di meja, apakah yang lebih penting angka derajat absolutnya atau konsistensi tren dari minggu ke minggu?
   - *Keputusan di Rehat:* Menetapkan target galat validasi multi-HP yang realistis secara klinis (menyelesaikan inkonsistensi 5° vs 8° di proposal).

4. **Karena HP hanya dipasang di satu bagian lengan (lengan atas untuk angkat lengan, atau lengan bawah dengan lengan atas bersandar di meja untuk tekuk siku), sistem belum bisa mendeteksi gerak kompensasi seperti badan ikut miring atau bahu terangkat (*shoulder hiking*). Seberapa sering kompensasi ini terjadi di pasien rawat jalan, dan instruksi posisi duduk/meja seperti apa yang paling efektif untuk mencegahnya di rumah?**
   - *Probe:* Apakah perlu pengingat visual/suara di awal sesi (misalnya cek posisi punggung bersandar di kursi) sebelum kalibrasi dimulai?
   - *Keputusan di Rehat:* Menyempurnakan panduan pemasangan & instruksi pra-latihan di `/phone` serta membatasi klaim klinis secara jujur.

5. **Sebelum mulai latihan, pasien diminta diam 3 detik di posisi awalnya, lalu posisi itu disimpan sebagai 0° relatif (jadi semua kenaikan sudut dihitung dari posisi istirahat pasien, bukan dari lengan lurus sempurna). Untuk pasien pasca-stroke yang lengannya spastis atau ada kontraktur ringan sehingga tidak bisa lurus 0° anatomis, apakah pendekatan sudut relatif seperti ini aman dan tetap mudah dibaca oleh terapis?**
   - *Probe:* Jika di dashboard terapis tampil "naik 70° dari posisi awal pasien", apakah itu cukup jelas atau justru berisiko disalahartikan sebagai 70° anatomis?
   - *Keputusan di Rehat:* Memvalidasi mekanisme kalibrasi `g0` di `angle.ts` dan cara pelabelan angka sudut di `/dashboard`.

---

### Blok C — Batas Aman Terapis, Kecepatan & Pencegahan Alarm Palsu

6. **Saat memberikan instruksi latihan di rumah, biasanya Bapak/Ibu membatasi pasien lewat patokan apa saja—apakah tinggi sudut, kecepatan gerak, jumlah repetisi, atau sensasi nyeri?**
   - *Probe (sambil tunjukkan slider Program di `/dashboard`):* Di dashboard kami ada pengaturan sudut maksimum (°), kecepatan maksimum (°/detik), durasi lewat batas (ms), dan lama jeda (detik). Apakah angka `°/detik` terasa natural bagi terapis, atau lebih mudah jika disediakan pilihan preset (misal *Sangat Pelan / Pelan / Sedang*) yang tetap bisa disesuaikan manual?
   - *Keputusan di Rehat:* Menentukan apakah form `Program` di `/dashboard` perlu preset kecepatan atau penyederhanaan parameter.

7. **Di Rehat saat ini, terapis memilih sendiri per latihan: jika gerakan melewati batas selama durasi tertentu (contoh awal kami 300 ms), apakah HP cukup memberi peringatan suara saja atau langsung menjeda latihan. Untuk pasien stroke yang geraknya sering masih gemetar (*tremor*) atau tersentak, bagaimana cara terbaik membedakan gerakan yang benar-benar berisiko dari gerakan tersentak sesaat agar pasien tidak frustrasi oleh alarm palsu?**
   - *Probe:* Kira-kira durasi tahan berapa lama (misal 300 ms, 500 ms, atau 1 detik) yang terasa lebih masuk akal untuk dicoba sebagai titik awal?
   - *Keputusan di Rehat:* Memvalidasi rentang slider `debounceMs` dan mekanisme `CUE_ONLY` vs `CUE_AND_PAUSE`.

---

### Blok D — Red Flags, Keluhan Nyeri & Peran Pendamping

8. **Selain tanda bahaya stroke berulang (BE-FAST / SeGeRa Ke RS), tanda bahaya (*red flags*) spesifik apa lagi pada lengan/bahu pasca-stroke—seperti nyeri bahu tajam atau subluksasi—yang mengharuskan pasien langsung menghentikan latihan?**
   - *Keputusan di Rehat:* Memperbaiki teks panduan di halaman `Guide` & layar peringatan tanpa masuk ke ranah diagnosis medis.

9. **Saat latihan berlangsung, pasien bisa menekan tombol merah jika merasa nyeri dan sesi langsung berhenti. Menurut Bapak/Ibu, setelah pasien melaporkan nyeri seperti itu, tindak lanjut apa yang paling aman dan realistis di aplikasi—apakah cukup dicatat sebagai peringatan prioritas di dashboard dan pendamping, atau perlu ada pengingat agar pasien tidak melanjutkan latihan sebelum diperiksa?**
   - *Probe:* Di sisi keluarga/pendamping, sejauh mana mereka sebaiknya bisa ikut campur (misalnya menjeda latihan atau mencatat hasil sesi atas nama pasien)?
   - *Keputusan di Rehat:* Menentukan desain alur setelah tombol `Stop, nyeri` ditekan dan memperjelas peran `/care`.

---

### Blok E — Uji Usability Langsung (Hands-On 10 Menit)
*(Wajib dilakukan agar tim punya bukti nyata uji usability bersama fisioterapis + skor SUS untuk final.)*

10. **Minta fisioterapis mencoba langsung 3 tugas singkat di laptop (`/dashboard`) dan HP (`/phone`) sambil berbicara keras (*think-aloud*):**
    - **Tugas 1 (`/dashboard`):** Buka satu pasien → cek apakah ada permintaan bantuan/peringatan → atur batas sudut & kecepatan di tab `Program` → simpan.
    - **Tugas 2 (`/dashboard`):** Buka tab `Riwayat` & `Overview` → baca ringkasan latihan 7 hari terakhir. Tanyakan: *"Informasi apa yang paling cepat Bapak/Ibu tangkap, dan bagian mana yang terasa membingungkan atau terlalu penuh?"*
    - **Tugas 3 (`/phone`):** Pegang HP di lengan → coba 1 kali kalibrasi dan 2–3 repetisi (termasuk 1 kali sengaja melewati batas). Tanyakan: *"Jika pasien lansia atau keluarganya memakai layar ini di rumah, bagian mana yang paling mungkin membuat mereka salah pencet atau bingung?"*
    - **Penutup:** Minta narasumber mengisi **10 butir kuesioner SUS (System Usability Scale)** singkat (skala 1–5) + 1 saran perbaikan paling mendesak.

---

## Bagian 3 — Panduan Singkat Pelaksanaan & Bukti untuk Slide Final

1. **Durasi ideal:** 20–30 menit (10 menit tanya jawab Blok A–D, 10 menit coba langsung Blok E, 5 menit isi SUS & penutup).
2. **Persetujuan (*Consent*):** Minta izin lisan/tertulis sebelum mencatat atau merekam audio. Tawarkan anonimisasi (mis. *"Fisioterapis A, Klinik/RS X, pengalaman Y tahun"*) jika narasumber tidak ingin nama lengkapnya ditampilkan di slide kompetisi.
3. **Output yang wajib dibawa pulang tim untuk presentasi final:**
   - Profil narasumber (jumlah fisioterapis + jumlah responden uji usability non-teknis).
   - **3 temuan teratas** dari wawancara (kutipan singkat asli, **jangan dikarang**) + **perubahan nyata di aplikasi** yang tim lakukan berdasarkan masukan tersebut.
   - **Skor SUS rata-rata** (hitung dengan rumus standar SUS 0–100, target proposal ≥ 70) beserta hasil validasi galat sudut multi-HP.
