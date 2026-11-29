// Single source of truth for landing-page copy, links, illustrative numbers and references.
// Pure data so tests can check the hard rules from AGENTS.md: no /lab links, no emoji, every
// example number flagged illustrative, no recovery-score or diagnosis language.
import { EXAMPLE_ENVELOPE } from "../rehab/defaults";

export const EXAMPLE_BADGE_TEXT = "CONTOH · BUKAN NILAI KLINIS";

export interface NavLink {
  readonly href: string;
  readonly label: string;
}

export const HEADER_NAV: readonly NavLink[] = [
  { href: "#cara-kerja", label: "Cara kerja" },
  { href: "#prinsip", label: "Prinsip" },
  { href: "#batas", label: "Coba batas" },
  { href: "#peran", label: "Untuk siapa" },
  { href: "#pertanyaan", label: "FAQ" },
];

export const CTA = {
  dashboard: { href: "/dashboard", label: "Buka dashboard perawat" },
  phone: { href: "/phone", label: "Coba mode HP pasien" },
} as const;

/**
 * Which call-to-action shows on which kind of device, and which one leads. Decided by the
 * pointer (touch = "phone", mouse/trackpad = "desktop") in CSS, so there is no flash on load.
 * RECOMMENDATION (team can change): therapists use the dashboard on a laptop; on a phone the
 * patient app is the useful first step, and the dashboard stays reachable as a secondary link.
 * On a desktop, the patient app is replaced by "Coba di HP" (scrolls to the QR code), because
 * motion sensors only exist on phones.
 */
export type DeviceKind = "desktop" | "phone";
export const CTA_BY_DEVICE: Record<
  DeviceKind,
  readonly { id: "dashboard" | "phone" | "try-on-phone"; primary: boolean }[]
> = {
  desktop: [
    { id: "dashboard", primary: true },
    { id: "try-on-phone", primary: false },
  ],
  phone: [
    { id: "phone", primary: true },
    { id: "dashboard", primary: false },
  ],
};
export const TRY_ON_PHONE = {
  href: "#coba",
  label: "Coba di HP Anda",
} as const;

export const HERO_COPY = {
  eyebrow: "Rehabilitasi lengan pasca-stroke di rumah",
  titleA: "Latihan di rumah.",
  titleB: "Tetap dalam batas terapis.",
  subtitle:
    "HP pasien menjadi sensor sudut dan kecepatan lengan. Lewat batas yang diatur terapis, HP memberi aba-aba suara, menjeda latihan, dan mencatatnya untuk ditinjau.",
} as const;

/** One paragraph that fills in as the reader scrolls (the "why"). */
export const STATEMENT =
  "Di antara dua kunjungan, terapis tidak melihat apa yang terjadi di rumah. Pasien dan keluarga tidak tahu kapan harus berhenti. Rehat menjaga batas dari terapis tetap hidup saat latihan, lalu mengembalikan ringkasannya.";

/** Problem framing. These are the gaps we design for; not yet validated by interviews. */
export const PROBLEMS = [
  {
    id: "blind",
    kicker: "Di antara kunjungan",
    title: "Terapis tidak tahu apa yang terjadi selama latihan di rumah.",
    body: "Program latihan dibawa pulang dalam bentuk lembar instruksi atau video. Namun, apakah gerakan dilakukan dengan benar, terlalu jauh, atau justru terlewat sering kali baru diketahui saat kunjungan berikutnya.",
  },
  {
    id: "limit",
    kicker: "Saat latihan",
    title: "Pasien kesulitan mengenali batas gerak yang aman.",
    body: "Batas gerak setiap pasien berbeda dan perlu disesuaikan dengan kondisinya. Tanpa panduan saat latihan, pasien bisa kesulitan mengetahui apakah gerakannya masih dalam batas yang ditetapkan terapis atau sudah berlebihan.",
  },
  {
    id: "noise",
    kicker: "Saat meninjau",
    title: "Catatan latihan di rumah belum cukup untuk evaluasi.",
    body: "Saat kunjungan berikutnya, terapis perlu mengetahui latihan yang benar-benar dilakukan, kejadian saat gerakan melewati batas, serta kesulitan yang dialami pasien. Informasi ini sulit diperoleh jika evaluasi hanya bergantung pada laporan singkat atau ingatan pasien.",
  },
] as const;

/** Scroll stages of the 3D sensor explainer. Equations match src/lib/rehab/angle.ts. */
export const SENSOR_STAGES = [
  {
    id: "axes",
    title: "HP punya tiga sumbu",
    body: "Akselerometer dan giroskop di dalam HP melapor dalam sumbu x, y, z milik HP sendiri. HP diikat di sisi luar lengan atas, bagian atasnya ke arah bahu.",
    eq: "a = (aₓ, a_y, a_z)  ω = (ωₓ, ω_y, ω_z)",
  },
  {
    id: "gravity",
    title: "Gravitasi selalu ke bawah",
    body: "Saat diam, akselerometer membaca gravitasi sekitar 9,81 m/s². Arah vektor itu di dalam sumbu HP memberi tahu kemiringan HP terhadap bumi.",
    eq: "|g| ≈ 9,81 m/s²",
  },
  {
    id: "calibrate",
    title: "Kalibrasi: simpan arah awal",
    body: "Tiga detik diam di posisi awal. Rata-rata arah gravitasi disimpan sebagai g₀. Pemasangan yang agak miring tidak masalah, karena semua sudut diukur dari g₀ ini.",
    eq: "ĝ₀ = mean(a) / |mean(a)|",
  },
  {
    id: "angle",
    title: "Sudut = jarak dua arah gravitasi",
    body: "Saat lengan naik, gravitasi terlihat berputar di dalam HP. Sudut antara arah sekarang dan g₀ adalah sudut lengan dari posisi awal, apa pun orientasi HP-nya.",
    eq: "θ = arccos(ĝ · ĝ₀)",
  },
  {
    id: "gyro",
    title: "Giroskop: seberapa cepat",
    body: "Giroskop mengukur kecepatan putar langsung dalam °/s. Hanya putaran yang mengubah kemiringan yang dihitung. Posisi dan jarak tidak pernah dihitung dari akselerometer.",
    eq: "ω⊥ = ω − (ω·ĝ)ĝ   v = |ω⊥|",
  },
  {
    id: "fuse",
    title: "Gabungkan keduanya",
    body: "Filter komplementer: giroskop dipercaya untuk perubahan cepat, gravitasi mengoreksi pergeseran pelan. Lalu sudut dan kecepatan dibandingkan dengan batas dari terapis.",
    eq: "θ ← 0,98(θ + θ̇·Δt) + 0,02·θ_acc",
  },
] as const;

export const EXERCISES = [
  {
    id: "shoulder-flexion",
    label: "Fleksi bahu",
    placement: "HP di sisi luar lengan atas, layar menghadap keluar.",
    note: "Mengukur kemiringan satu segmen, lengan atas. Bukan postur batang tubuh.",
  },
  {
    id: "elbow-flexion",
    label: "Fleksi siku di meja",
    placement: "Lengan atas bersandar di meja, HP di lengan bawah.",
    note: "Lengan atas harus diam di meja. Tidak mengklaim sudut siku bebas di udara.",
  },
] as const;

/**
 * Chapters of the scroll-scrubbed demo film. Each chapter starts `leadMs` before the n-th
 * simulation event of that kind, so the film stays in sync if the script changes.
 */
export const FILM_CHAPTERS = [
  {
    event: "start",
    nth: 0,
    leadMs: 0,
    title: "Kalibrasi",
    caption:
      "Pasien mempertahankan posisi lengan selama 3 detik. HP mencatat orientasi awal sebagai acuan pengukuran gerakan.",
  },
  {
    event: "calibrated",
    nth: 0,
    leadMs: 0,
    title: "Latihan",
    caption:
      "Pasien mulai melakukan gerakan naik dan turun. Sistem mengenali setiap repetisi menggunakan dua ambang gerakan agar satu gerakan tidak terhitung berulang kali.",
  },
  {
    event: "breach",
    nth: 0,
    leadMs: 1600,
    title: "Melewati batas gerak",
    caption:
      "Jika sudut gerakan melewati batas yang ditetapkan terapis selama durasi tertentu, sistem memberikan respons sesuai tingkat peringatannya.",
    levels: [
      {
        level: "L1",
        title: "Peringatan suara",
        body: 'HP memberikan instruksi suara, seperti "Pelan-pelan, cukup sampai garis hijau." Pasien dapat langsung menyesuaikan gerakan dan melanjutkan sesi. Pemrosesan dilakukan langsung di HP dengan target respons kurang dari 300 ms.',
      },
      {
        level: "L2",
        title: "Jeda latihan + notifikasi",
        // FACT (src/lib/relay/sync.ts): push to the caregiver's phone (FCM) is not wired yet; the
        // alert is recorded and shown on the dashboard. Do not claim FCM until it is built.
        body: "Jika pelanggaran berlanjut, latihan dijeda. Kejadian dicatat dan muncul sebagai peringatan di dashboard agar kondisi pasien diperiksa dan dikonfirmasi.",
      },
    ],
  },
  {
    event: "resumed",
    nth: 0,
    leadMs: 0,
    title: "Melanjutkan latihan",
    caption:
      "Setelah gerakan kembali ke posisi aman, pasien dapat menekan tombol Lanjutkan. Kejadian sebelumnya tetap tersimpan dalam catatan sesi.",
  },
  {
    event: "breach",
    nth: 1,
    leadMs: 900,
    title: "Gerakan terlalu cepat",
    caption:
      "Sudut gerakan masih dalam batas aman, tetapi kecepatannya melewati batas yang ditetapkan terapis. Sistem memberikan peringatan dengan mekanisme yang sama.",
  },
  {
    event: "lost",
    nth: 0,
    leadMs: 500,
    title: "Koneksi sensor terputus",
    caption:
      "Jika koneksi sensor terputus, sistem tidak lagi dapat memantau gerakan. Latihan otomatis dijeda dan pasien diminta memeriksa koneksi sebelum melanjutkan.",
  },
  {
    event: "resumed",
    nth: 2,
    leadMs: 0,
    title: "Sesi selesai",
    caption:
      "Setelah latihan selesai, HP menyusun ringkasan sesi berisi jumlah repetisi, kejadian yang tercatat, dan laporan pasien. Ringkasan dikirim ke dashboard terapis, tanpa perlu mengirim seluruh data sensor mentah.",
  },
] as const;

export const PIPELINE_NODES = [
  {
    id: "sensor",
    zone: "phone",
    title: "SensorSource",
    sub: "PhoneSource · ReplaySource",
    file: "src/lib/sensor/types.ts",
    detail:
      "Satu antarmuka untuk semua sumber data: start, stop, onSample, onStatus. Setelah titik ini, tidak ada kode yang tahu data berasal dari HP sungguhan atau rekaman demo.",
  },
  {
    id: "watchdog",
    zone: "phone",
    title: "Penjaga sinyal",
    sub: "> 500 ms tanpa data",
    file: "src/lib/sensor/baseSource.ts",
    detail:
      "Jika sampel berhenti lebih dari 500 ms (layar mati, tab pindah, izin dicabut), status menjadi hilang dan latihan dijeda.",
  },
  {
    id: "filter",
    zone: "phone",
    title: "TiltFilter",
    sub: "θ dan kecepatan",
    file: "src/lib/rehab/angle.ts",
    detail:
      "Sudut dari arah gravitasi terhadap g₀, digabung dengan giroskop (α = 0,98). Tanda putaran giroskop dipelajari otomatis karena browser tidak sepakat.",
  },
  {
    id: "reps",
    zone: "phone",
    title: "RepCounter",
    sub: "dua ambang",
    file: "src/lib/rehab/reps.ts",
    detail:
      "Satu repetisi = naik melewati ambang atas lalu turun di bawah ambang bawah. Dua ambang mencegah getaran kecil dihitung dua kali.",
  },
  {
    id: "envelope",
    zone: "phone",
    title: "EnvelopeChecker",
    sub: "batas dari terapis",
    file: "src/lib/rehab/envelope.ts",
    detail:
      "Membandingkan sudut dan kecepatan dengan batas terapis. Harus melewati batas selama jeda deteksi sebelum dianggap kejadian, lalu siap lagi setelah kembali ke dalam batas.",
  },
  {
    id: "cue",
    zone: "phone",
    title: "Aba-aba + jeda",
    sub: "suara bahasa Indonesia",
    file: "src/lib/rehab/cues.ts",
    detail:
      "Aksi mengikuti pilihan terapis per latihan: hanya aba-aba suara, atau aba-aba lalu jeda.",
  },
  {
    id: "outbox",
    zone: "phone",
    title: "Antrean offline",
    sub: "IndexedDB",
    file: "src/lib/api/outbox.ts",
    detail:
      "Ringkasan sesi dan kejadian disimpan dulu di HP, lalu dikirim saat internet ada. Keputusan keselamatan tidak pernah menunggu server.",
  },
  {
    id: "api",
    zone: "server",
    title: "API + PostgreSQL",
    sub: "ringkasan, bukan mentah",
    file: "src/app/api/sync/route.ts",
    detail:
      "Server menyimpan ringkasan sesi, kejadian lewat batas, dan catatan terapis. Setiap permintaan dicek peran dan hubungan pasien.",
  },
  {
    id: "dashboard",
    zone: "clinic",
    title: "Dashboard terapis",
    sub: "daftar prioritas",
    file: "src/app/dashboard/DashboardApp.tsx",
    detail:
      "Pasien diurutkan berdasarkan peringatan, sesi terlewat, dan lonjakan kejadian. Terapis menulis catatan dan mengubah batas; HP menerima versi batas yang baru.",
  },
] as const;

export const PIPELINE_EDGES: readonly (readonly [string, string])[] = [
  ["sensor", "filter"],
  ["sensor", "watchdog"],
  ["filter", "reps"],
  ["filter", "envelope"],
  ["envelope", "cue"],
  ["watchdog", "cue"],
  ["reps", "outbox"],
  ["cue", "outbox"],
  ["outbox", "api"],
  ["api", "dashboard"],
];

export const ESCALATION = [
  {
    level: "L1",
    title: "Aba-aba",
    body: "Lewat batas: suara atau getar di HP pasien.",
    status: "Berjalan di prototipe",
  },
  {
    level: "L2",
    title: "Jeda + peringatan",
    body: "Latihan dijeda bila terapis memilih aksi itu. Kejadian muncul di dashboard dan bisa ditandai sudah ditangani.",
    status: "Berjalan di prototipe",
  },
  {
    level: "L3",
    title: "Kontak darurat",
    body: "Tidak ada konfirmasi dalam waktu yang ditentukan: pesan ke kontak darurat.",
    status: "Rencana",
  },
  {
    level: "L4",
    title: "Layanan darurat",
    body: "Gejala baru atau memburuk: arahkan ke layanan darurat setempat. Tanpa saran medis otomatis.",
    status: "Rencana",
  },
] as const;

export const ROLES = [
  {
    id: "therapist",
    title: "Terapis / perawat",
    href: "/dashboard",
    route: "/dashboard",
    points: [
      "Daftarkan pasien dan tautkan HP lewat QR atau kode",
      "Susun program dan batas per latihan, per pasien",
      "Pantau live di Ruang Pantau, tinjau kejadian dan tren",
      "Tulis catatan, ubah batas, HP ikut versi baru",
    ],
  },
  {
    id: "patient",
    title: "Pasien (dibantu keluarga)",
    href: "/phone",
    route: "/phone",
    points: [
      "Pindai QR, langsung terhubung ke terapis",
      "Tombol besar, panduan suara bahasa Indonesia",
      "Aba-aba dan jeda saat lewat batas",
      "Tandai selesai, tidak sanggup, atau ditunda tanpa dianggap gagal",
    ],
  },
] as const;

export const PRINCIPLES = [
  {
    title: "Batas berasal dari terapis",
    body: 'Aplikasi tidak menentukan gerakan mana yang aman. Setiap peringatan berbunyi "melewati batas yang diatur terapis".',
  },
  {
    title: "Tidak terpantau berarti tidak aman",
    body: "Sensor berhenti, latihan berhenti. Kami tidak menebak apa yang terjadi saat tidak ada data.",
  },
  {
    title: "Kepatuhan bukan pemulihan",
    body: "Jumlah sesi selesai dicatat terpisah dari sudut dan kecepatan. Tidak ada skor kesembuhan dan tidak ada diagnosis.",
  },
  {
    title: "Data seminimal mungkin",
    body: "Server menyimpan ringkasan dan kejadian, bukan aliran sensor mentah.",
  },
] as const;

export const VALIDATION_METRICS = [
  { name: "Sensitivitas", formula: "TP / (TP + FN)", status: "Belum diukur" },
  { name: "Alarm palsu", formula: "FP per sesi", status: "Belum diukur" },
  {
    name: "Akurasi hitung repetisi",
    formula: "terhitung / sebenarnya",
    status: "Belum diukur",
  },
  {
    name: "Latensi peringatan",
    formula: "ms dari lewat batas ke suara",
    status: "Belum diukur",
  },
  { name: "Galat sudut", formula: "|θ_HP − θ_video|", status: "Belum diukur" },
] as const;

/** Every reference the page relies on. Each was checked against its publisher record. */
export const REFERENCES = [
  {
    id: "yazdi",
    cite: "Yazdi N., Ayazi F., Najafi K. Micromachined inertial sensors. Proceedings of the IEEE 86(8):1640–1659, 1998.",
    doi: "10.1109/5.704269",
    usedFor: "Model massa-pegas-peredam akselerometer di latar halaman.",
  },
  {
    id: "higgins",
    cite: "Higgins W. T. A comparison of complementary and Kalman filtering. IEEE Trans. Aerospace and Electronic Systems AES-11(3):321–325, 1975.",
    doi: "10.1109/TAES.1975.308081",
    usedFor:
      "Dasar filter komplementer yang menggabungkan giroskop dan gravitasi.",
  },
  {
    id: "flash",
    cite: "Flash T., Hogan N. The coordination of arm movements: an experimentally confirmed mathematical model. J. Neuroscience 5(7):1688–1703, 1985.",
    doi: "10.1523/JNEUROSCI.05-07-01688.1985",
    usedFor:
      "Profil gerak minimum-jerk untuk gerakan sintetis di demo (pilihan ilustrasi).",
  },
  {
    id: "sparc",
    cite: "Balasubramanian S., Melendez-Calderon A., Roby-Brami A., Burdet E. On the analysis of movement smoothness. J. NeuroEng. Rehabil. 12:112, 2015.",
    doi: "10.1186/s12984-015-0090-9",
    usedFor:
      "SPARC, ukuran kehalusan gerak yang ditampilkan secara deskriptif.",
  },
  {
    id: "w3c",
    cite: "W3C. Device Orientation and Motion (devicemotion: accelerationIncludingGravity, rotationRate).",
    doi: null,
    usedFor: "Satuan dan arti data sensor yang dibaca browser HP.",
  },
] as const;

export const FAQ_ITEMS = [
  {
    id: "diagnose",
    question: "Apakah Rehat mendiagnosis atau menentukan batas gerak sendiri?",
    answer:
      "Tidak. Semua batas sudut, kecepatan, jeda deteksi, dan aksi ditetapkan terapis per pasien per latihan. Rehat membantu memantau dan mencatat. Rehat tidak menggantikan dokter atau fisioterapis dan tidak mengubah program secara otomatis.",
  },
  {
    id: "why-phone",
    question: "Kenapa hanya HP, tanpa alat tambahan?",
    answer:
      "Biaya perangkat Rp 0 dan bisa dipakai di rumah dengan HP yang sudah ada. Cakupannya sengaja dua latihan lengan yang bisa diukur dari kemiringan terhadap gravitasi dan giroskop.",
  },
  {
    id: "offline",
    question: "Bagaimana kalau layar mati atau internet putus?",
    answer:
      "Jika sensor berhenti lebih dari 500 ms, latihan dijeda: tidak terpantau berarti tidak aman. Jika hanya internet yang putus, pemantauan dan peringatan tetap jalan di HP, dan ringkasan dikirim saat koneksi kembali.",
  },
  {
    id: "raw",
    question: "Apakah data mentah sensor disimpan di server?",
    answer:
      "Tidak. Server hanya menyimpan ringkasan sesi, kejadian lewat batas, dan catatan terapis.",
  },
  {
    id: "accuracy",
    question: "Seberapa akurat sudutnya?",
    answer:
      "Kami mengukurnya sendiri dengan uji terskrip: sensitivity, false alarm rate, rep count accuracy, alert latency, dan angle error. Literatur menunjukkan pengukuran sudut bahu dengan smartphone bisa andal.",
  },
  {
    id: "try",
    question: "Bagaimana cara mencobanya?",
    answer:
      "Buka /phone dan pilih mode tanpa sensor, atau buka /dashboard untuk masuk sebagai perawat. Simulasi di halaman ini dijalankan lewat kode pemantauan yang sama dengan aplikasi HP.",
  },
] as const;

export const FOOTER_COPY = {
  line: "Rehat · pemantauan latihan rehabilitasi lengan di rumah dengan sensor ponsel.",
  disclaimer: "Bukan alat diagnosis. Batas latihan ditentukan terapis.",
} as const;

/** The example envelope used by every demo on the page, flagged so tests can check it. */
export const DEMO_ENVELOPE = {
  ...EXAMPLE_ENVELOPE,
  illustrative: true as const,
  badge: EXAMPLE_BADGE_TEXT,
};

/**
 * Closing quote over the pulled-back 3D view. Deliberately makes no recovery promise:
 * it is about doing the exercise safely, within the therapist's limits.
 */
export const OUTRO = {
  lines: ["Sedikit demi sedikit,", "asal aman setiap hari."],
  note: "Batasnya dari terapis. Rehat menjaganya di rumah. Bukan janji pemulihan.",
} as const;
