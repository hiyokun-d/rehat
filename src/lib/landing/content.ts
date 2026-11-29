// Single source of truth for landing page copy, navigation, illustrative examples, and
// domain constraints (docs/LANDING-PAGE.md & AGENTS.md). Pure data module so both the
// production landing page and /lab/landing-proto variations share identical facts, and
// unit tests can verify invariants (no /lab links, no emoji, illustrative labels present).

export interface NavLink {
  readonly href: string;
  readonly label: string;
}

export interface HeroStep {
  readonly id: string;
  readonly stepLabel: string;
  readonly title: string;
  readonly summary: string;
}

export interface ExerciseShowcaseItem {
  readonly id: "shoulder-flexion" | "elbow-flexion";
  readonly tabLabel: string;
  readonly title: string;
  readonly placement: string;
  readonly measured: string;
  readonly constraintNote: string;
  readonly exampleLimitDeg: number;
  readonly examplePeakDeg: number;
  readonly illustrative: true;
}

export interface RoleSummary {
  readonly id: "therapist" | "patient";
  readonly title: string;
  readonly subtitle: string;
  readonly href: string;
  readonly ctaLabel: string;
  readonly points: readonly string[];
}

export interface FlowWalkthroughStep {
  readonly id: string;
  readonly stepNumber: string;
  readonly actor: string;
  readonly title: string;
  readonly detail: string;
  readonly screenLabel: string;
  readonly statusLabel: string;
}

export interface WorkflowStage {
  readonly step: string;
  readonly title: string;
  readonly route: string;
  readonly routeLabel: string;
  readonly items: readonly string[];
}

export interface FaqItem {
  readonly id: string;
  readonly question: string;
  readonly answer: string;
}

export const EXAMPLE_BADGE_TEXT = "CONTOH · BUKAN NILAI KLINIS";

export const HEADER_NAV: readonly NavLink[] = [
  { href: "#latihan", label: "Latihan" },
  { href: "#peran", label: "Peran" },
  { href: "#cara-kerja", label: "Cara kerja" },
  { href: "#pertanyaan", label: "FAQ" },
];

export const HEADER_CTA = {
  href: "/dashboard",
  label: "Buka dashboard",
} as const;

export const HERO_COPY = {
  eyebrow: "REHABILITASI LENGAN DI RUMAH · SENSOR HP (RP 0)",
  title: "Latihan lengan di rumah. Batas terapis tetap terjaga.",
  subtitle:
    "Rehat mengubah ponsel pasien menjadi pemantau sudut dan kecepatan gerak, lalu mencatat setiap sesi dan kejadian lewat batas agar terapis dapat meninjau tanpa menebak.",
  primaryCta: { href: "/dashboard", label: "Buka dashboard perawat" },
  secondaryCta: { href: "/phone", label: "Coba mode HP pasien" },
  workflowLine:
    "Terapis atur batas → pasien latihan dengan HP → suara & jeda saat lewat batas → laporan masuk dashboard.",
} as const;

export const HERO_STEPS: readonly HeroStep[] = [
  {
    id: "limits",
    stepLabel: "1 / 3",
    title: "Batas terapis",
    summary: "Terapis menetapkan batas sudut & kecepatan per pasien.",
  },
  {
    id: "edge-check",
    stepLabel: "2 / 3",
    title: "Pantau di HP",
    summary: "Sensor HP mengecek sudut gerak secara langsung di perangkat.",
  },
  {
    id: "summary",
    stepLabel: "3 / 3",
    title: "Ringkasan sesi",
    summary: "Sesi dan kejadian lewat batas masuk ke daftar prioritas perawat.",
  },
];

export const HERO_EXAMPLE_ENVELOPE = {
  illustrative: true as const,
  badge: EXAMPLE_BADGE_TEXT,
  exerciseName: "Fleksi bahu",
  maxAngleDeg: 100,
  maxVelDegPerS: 120,
  debounceMs: 300,
  actionLabel: "Suara + jeda otomatis",
  sampleOverDeg: 112,
  sampleSafeDeg: 78,
  cueText: '"Turunkan sedikit lengannya." Dijeda',
  sessionReps: 8,
  sessionBreaches: 1,
} as const;

export const EXERCISE_SHOWCASE: readonly ExerciseShowcaseItem[] = [
  {
    id: "shoulder-flexion",
    tabLabel: "Fleksi bahu",
    title: "Fleksi bahu dengan ponsel di lengan atas",
    placement:
      "HP di sisi luar lengan atas, layar menghadap keluar, bagian atas HP ke arah bahu.",
    measured:
      "Kemiringan lengan atas relatif terhadap posisi kalibrasi awal (derajat) dan kecepatan rotasi (°/s).",
    constraintNote:
      "Satu ponsel mengukur kemiringan satu segmen lengan atas terhadap gravitasi; bukan pengukuran postur batang tubuh.",
    exampleLimitDeg: 100,
    examplePeakDeg: 86,
    illustrative: true,
  },
  {
    id: "elbow-flexion",
    tabLabel: "Fleksi siku (di meja)",
    title: "Fleksi siku dengan lengan atas bertumpu di meja",
    placement:
      "Lengan atas bersandar tenang di meja. HP di lengan bawah, layar menghadap keluar.",
    measured:
      "Sudut tekuk lengan bawah dari posisi awal di meja (derajat) dan kecepatan gerak (°/s).",
    constraintNote:
      "Lengan atas harus bersandar di meja; tidak mengklaim pengukuran sudut siku bebas di udara.",
    exampleLimitDeg: 110,
    examplePeakDeg: 94,
    illustrative: true,
  },
];

export const SENSOR_FACTS: readonly { title: string; body: string }[] = [
  {
    title: "Kalibrasi 3 detik tiap sesi",
    body: "Arah gravitasi awal direkam ulang agar pemasangan ponsel yang sedikit miring tetap terbaca konsisten tanpa perlu alat tambahan.",
  },
  {
    title: "Jalan di HP (offline-first)",
    body: "Perbandingan sudut dan peringatan suara berjalan langsung di ponsel tanpa menunggu internet; ringkasan sesi dikirim saat tersambung.",
  },
  {
    title: "Batas cakupan yang jujur",
    body: "Hanya mengukur sudut dan kecepatan sudut (bukan jarak atau posisi) agar bebas dari error integrasi akselerometer.",
  },
];

export const ROLES: readonly RoleSummary[] = [
  {
    id: "therapist",
    title: "Terapis / Perawat",
    subtitle: "Menetapkan batas, memantau antrean, dan meninjau tren.",
    href: "/dashboard",
    ctaLabel: "Masuk ke dashboard",
    points: [
      "Mendaftarkan pasien dengan cepat tanpa mewajibkan pasien punya email.",
      "Menyusun program latihan dan mengatur Safety Envelope per pasien per latihan.",
      "Memantau hingga 4 pasien secara live di Ruang Pantau dan meninjau daftar prioritas.",
      "Melihat kejadian lewat batas serta menulis catatan evaluasi terapis.",
    ],
  },
  {
    id: "patient",
    title: "Pasien",
    subtitle: "Berlatih mandiri di rumah dengan panduan yang tenang dan aman.",
    href: "/phone",
    ctaLabel: "Buka mode HP pasien",
    points: [
      "Terhubung lewat scan QR atau kode 8 huruf dari perawat.",
      "Menjalankan latihan dengan tombol besar, kalibrasi 3 detik, dan suara bahasa Indonesia.",
      "Menerima peringatan suara serta jeda otomatis saat gerak melewati batas dari terapis.",
      "Dapat menandai latihan selesai, tidak sanggup, atau ditunda tanpa dianggap gagal.",
    ],
  },
];

export const WALKTHROUGH_STEPS: readonly FlowWalkthroughStep[] = [
  {
    id: "plan",
    stepNumber: "01",
    actor: "Terapis / Perawat",
    title: "Terapis menetapkan program dan batas",
    detail:
      "Setiap latihan pasien diberi batas sudut, batas kecepatan, jeda deteksi, dan aksi saat melewati batas.",
    screenLabel: "Dashboard · Pengaturan Safety Envelope",
    statusLabel: "Versi batas v2 aktif",
  },
  {
    id: "exercise",
    stepNumber: "02",
    actor: "Pasien",
    title: "Pasien latihan di rumah dengan panduan HP",
    detail:
      "Ponsel memantau kemiringan terhadap gravitasi di perangkat. Bila batas terlewati lebih lama dari jeda, suara peringatan berbunyi dan sesi dijeda.",
    screenLabel: "Mode HP · Sesi Fleksi Bahu",
    statusLabel: "Melewati batas terapis · Dijeda",
  },
  {
    id: "review",
    stepNumber: "03",
    actor: "Terapis / Perawat",
    title: "Terapis meninjau catatan dan menyesuaikan",
    detail:
      "Ringkasan repetisi, kejadian lewat batas, dan keluhan kesulitan masuk ke daftar prioritas agar tindak lanjut terapis tepat sasaran.",
    screenLabel: "Dashboard · Daftar Prioritas & Catatan",
    statusLabel: "1 kejadian perlu ditinjau",
  },
];

export const WORKFLOW_STAGES: readonly WorkflowStage[] = [
  {
    step: "01",
    title: "Siapkan program & tautkan HP",
    route: "/dashboard",
    routeLabel: "Buka dashboard",
    items: [
      "Tambah profil pasien dan buat QR atau kode tautan 8 huruf.",
      "Pilih latihan lengan dan atur Safety Envelope (sudut, kecepatan, debounce, aksi jeda).",
    ],
  },
  {
    step: "02",
    title: "Latihan terpantau di rumah",
    route: "/phone",
    routeLabel: "Buka mode HP",
    items: [
      "Kalibrasi diam 3 detik dan hitung repetisi dengan histeresis.",
      "Peringatan suara bahasa Indonesia dan jeda otomatis saat lewat batas atau sensor terputus.",
    ],
  },
  {
    step: "03",
    title: "Tinjau ringkasan & tindak lanjut",
    route: "/dashboard",
    routeLabel: "Lihat daftar prioritas",
    items: [
      "Urutan prioritas otomatis berdasarkan alert, hari tidak aktif, dan sesi 'tidak sanggup'.",
      "Tren sudut 28 hari (Theil–Sen) dan kehalusan gerak deskriptif (SPARC) terpisah dari kepatuhan.",
    ],
  },
];

export const TRANSPARENCY_PRINCIPLES: readonly {
  title: string;
  body: string;
}[] = [
  {
    title: "Batas selalu berasal dari terapis",
    body: "Aplikasi tidak pernah memutuskan sendiri mana gerakan yang aman. Setiap peringatan selalu berbunyi sebagai pengingat atas batas yang ditetapkan terapis.",
  },
  {
    title: "Tidak terpantau berarti tidak aman",
    body: "Jika layar ponsel mati, tab berpindah, atau sinyal sensor berhenti lebih dari 500 ms, sesi otomatis dijeda dan ditandai Tidak terpantau.",
  },
  {
    title: "Kepatuhan dipisah dari metrik gerak",
    body: "Jumlah sesi yang diselesaikan tidak pernah ditampilkan sebagai skor pemulihan atau kesembuhan. Data gerak bersifat deskriptif untuk dibaca terapis.",
  },
];

export const ILLUSTRATIVE_PATIENT_CARD = {
  illustrative: true as const,
  badge: EXAMPLE_BADGE_TEXT,
  patientLabel: "Contoh profil pasien",
  rows: [
    { label: "Latihan aktif", value: "Fleksi bahu · Batas v2 (terapis)" },
    { label: "Batas contoh", value: "Maks 100° · 120°/s · Jeda 300 ms" },
    { label: "Status sensor", value: "Aktif (50 Hz) · Kalibrasi valid" },
    { label: "Kepatuhan 7 hari", value: "4 selesai · 1 ditunda · 0 tidak sanggup" },
    { label: "Kejadian batas", value: "1 kali melewati batas (dijeda & tercatat)" },
  ],
} as const;

export const LIFECYCLE_STAGES: readonly {
  num: string;
  title: string;
  body: string;
}[] = [
  {
    num: "01",
    title: "Program & batas",
    body: "Terapis menyusun rencana latihan dan menyimpan batas aman per pasien.",
  },
  {
    num: "02",
    title: "Tautkan HP",
    body: "Pasien memindai QR atau memasukkan kode 8 huruf tanpa membuat password.",
  },
  {
    num: "03",
    title: "Latihan mandiri",
    body: "Ponsel memantau sudut di perangkat dan menyimpan sesi bahkan saat offline.",
  },
  {
    num: "04",
    title: "Evaluasi berkala",
    body: "Ringkasan sesi dan kejadian batas tampil di dashboard untuk ditinjau terapis.",
  },
];

export const FAQ_ITEMS: readonly FaqItem[] = [
  {
    id: "diagnosis",
    question:
      "Apakah Rehat mendiagnosis kondisi stroke atau menentukan batas latihan sendiri?",
    answer:
      "Tidak. Rehat tidak mendiagnosis dan tidak mengubah program latihan secara otomatis. Seluruh batas sudut, kecepatan, dan tindakan jeda ditetapkan oleh terapis untuk masing-masing pasien.",
  },
  {
    id: "phone-only",
    question: "Kenapa hanya memakai ponsel tanpa perangkat IoT tambahan?",
    answer:
      "Agar biaya perangkat keras Rp 0 dan pasien dapat langsung berlatih memakai ponsel yang sudah ada di rumah. Cakupan MVP sengaja difokuskan pada 2 latihan lengan yang dapat diukur secara jujur menggunakan sensor gerak ponsel.",
  },
  {
    id: "sensor-lost",
    question:
      "Apa yang terjadi jika layar ponsel mati atau internet terputus saat latihan?",
    answer:
      "Jika sensor berhenti mengirim data lebih dari 500 ms (misalnya layar terkunci), sesi otomatis dijeda karena kondisi tidak terpantau tidak dianggap aman. Jika hanya internet yang terputus, pemantauan lokal tetap berjalan dan ringkasan sesi disinkronkan saat koneksi kembali.",
  },
  {
    id: "privacy",
    question: "Apakah rekaman mentah sensor per milidetik dikirim ke server?",
    answer:
      "Tidak. Demi minimisasi data, pemrosesan sudut dan deteksi batas berjalan di ponsel. Server hanya menyimpan ringkasan sesi, kejadian pelanggaran batas, dan catatan terapis.",
  },
  {
    id: "try-now",
    question: "Bagaimana cara mencoba Rehat sekarang tanpa pasien sungguhan?",
    answer:
      "Anda dapat membuka /dashboard untuk masuk sebagai perawat, atau membuka /phone lalu memilih 'Coba tanpa sensor → Data sintetis' untuk menguji alur kalibrasi, peringatan batas, dan jeda langsung di browser. Pengujian pada orang sehat tidak membuktikan efektivitas klinis pada pasien stroke.",
  },
];

export const BOTTOM_CTA = {
  title: "Mulai dari satu pasien dan satu ponsel.",
  subtitle:
    "Lihat alur kerja terapis di dashboard atau uji pemantauan sensor langsung dari halaman HP pasien.",
  primary: { href: "/dashboard", label: "Buka dashboard perawat" },
  secondary: { href: "/phone", label: "Buka mode HP pasien" },
} as const;

export const FOOTER_COPY = {
  brand: "Rehat · Pemantauan latihan rehabilitasi lengan di rumah berbasis sensor ponsel.",
  disclaimer:
    "Bukan alat diagnosis medis dan tidak menggantikan keputusan klinis terapis atau dokter.",
} as const;
