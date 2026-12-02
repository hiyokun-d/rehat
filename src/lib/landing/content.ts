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
  label: "Coba di HP kamu",
} as const;

export const HERO_COPY = {
  eyebrow: "Latihan lengan pasca-stroke di rumah",
  titleA: "Latihan di rumah.",
  titleB: "Tetap dalam batas terapis.",
  subtitle:
    "HP pasien jadi sensor sudut dan kecepatan lengan. Kalau gerakan lewat batas dari terapis, HP kasih aba-aba suara, jeda latihan, dan mencatatnya buat dicek terapis.",
} as const;

/** One paragraph that fills in as the reader scrolls (the "why"). */
export const STATEMENT =
  "Di antara dua kunjungan, terapis nggak bisa lihat apa yang terjadi di rumah. Pasien dan keluarga nggak tahu kapan harus berhenti. Rehat bawa batas dari terapis ke latihan di rumah, lalu kirim balik ringkasannya.";

/** Problem framing. These are the gaps we design for; not yet validated by interviews. */
export const PROBLEMS = [
  {
    id: "blind",
    kicker: "Di antara kunjungan",
    title: "Terapis nggak tahu apa yang terjadi pas latihan di rumah.",
    body: "Program latihan dibawa pulang dalam bentuk kertas atau video. Gerakannya benar, kejauhan, atau malah nggak dikerjain, sering baru ketahuan pas kunjungan berikutnya.",
  },
  {
    id: "limit",
    kicker: "Saat latihan",
    title: "Pasien susah tahu batas gerak yang aman.",
    body: "Batas gerak tiap pasien beda-beda, tergantung kondisinya. Tanpa panduan pas latihan, pasien susah tahu gerakannya masih dalam batas dari terapis atau udah kelewatan.",
  },
  {
    id: "noise",
    kicker: "Saat meninjau",
    title: "Catatan latihan di rumah belum cukup buat evaluasi.",
    body: "Pas kunjungan berikutnya, terapis perlu tahu latihan apa yang beneran dikerjain, kapan gerakan lewat batas, dan apa yang bikin pasien kesulitan. Ini susah didapat kalau cuma dari cerita singkat atau ingatan pasien.",
  },
] as const;

/** Scroll stages of the 3D sensor explainer. Equations match src/lib/rehab/angle.ts. */
export const SENSOR_STAGES = [
  {
    id: "axes",
    title: "HP punya tiga sumbu",
    body: "Akselerometer dan giroskop di HP ngasih data dalam sumbu x, y, z milik HP sendiri. HP diikat di sisi luar lengan atas, bagian atasnya ke arah bahu.",
    eq: "a = (aₓ, a_y, a_z)  ω = (ωₓ, ω_y, ω_z)",
  },
  {
    id: "gravity",
    title: "Gravitasi selalu ke bawah",
    body: "Pas diam, akselerometer baca gravitasi sekitar 9,81 m/s². Dari arah gravitasi itu, kita tahu HP miring seberapa.",
    eq: "|g| ≈ 9,81 m/s²",
  },
  {
    id: "calibrate",
    title: "Kalibrasi: simpan arah awal",
    body: "Diam tiga detik di posisi awal. Rata-rata arah gravitasi disimpan sebagai g₀. Pasangnya agak miring nggak masalah, soalnya semua sudut diukur dari g₀ ini.",
    eq: "ĝ₀ = mean(a) / |mean(a)|",
  },
  {
    id: "angle",
    title: "Sudut = jarak dua arah gravitasi",
    body: "Pas lengan naik, gravitasi kelihatan berputar di dalam HP. Sudut antara arah sekarang dan g₀ = sudut lengan dari posisi awal, gimana pun posisi HP-nya.",
    eq: "θ = arccos(ĝ · ĝ₀)",
  },
  {
    id: "gyro",
    title: "Giroskop: seberapa cepat",
    body: "Giroskop ngukur kecepatan putar langsung dalam °/s. Yang dihitung cuma putaran yang ngubah kemiringan. Posisi dan jarak nggak pernah dihitung dari akselerometer.",
    eq: "ω⊥ = ω − (ω·ĝ)ĝ   v = |ω⊥|",
  },
  {
    id: "fuse",
    title: "Gabungkan keduanya",
    body: "Filter komplementer: giroskop dipakai buat perubahan cepat, gravitasi ngoreksi pergeseran pelan. Terus sudut dan kecepatannya dicek ke batas dari terapis.",
    eq: "θ ← 0,98(θ + θ̇·Δt) + 0,02·θ_acc",
  },
] as const;

export const EXERCISES = [
  {
    id: "shoulder-flexion",
    label: "Angkat lengan",
    placement: "HP di sisi luar lengan atas, layar menghadap keluar.",
    note: "Ngukur kemiringan lengan atas aja. Bukan postur badan.",
  },
  {
    id: "elbow-flexion",
    label: "Tekuk siku di meja",
    placement: "Lengan atas bersandar di meja, HP di lengan bawah.",
    note: "Lengan atas harus diam di meja. Sudut siku yang gerak bebas di udara nggak diukur.",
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
      "Pasien tahan posisi lengan 3 detik. HP nyimpen posisi awal ini sebagai patokan.",
  },
  {
    event: "calibrated",
    nth: 0,
    leadMs: 0,
    title: "Latihan",
    caption:
      "Pasien mulai gerak naik-turun. Tiap repetisi dihitung pakai dua ambang, biar satu gerakan nggak kehitung dua kali.",
  },
  {
    event: "breach",
    nth: 0,
    leadMs: 1600,
    title: "Lewat batas gerak",
    caption:
      "Kalau sudutnya lewat batas dari terapis selama beberapa saat, HP langsung bereaksi sesuai level peringatannya.",
    levels: [
      {
        level: "L1",
        title: "Peringatan suara",
        body: 'HP ngasih aba-aba suara, misalnya "Pelan-pelan, cukup sampai garis hijau." Pasien bisa langsung benerin gerakan dan lanjut. Semua diproses di HP, targetnya di bawah 300 ms.',
      },
      {
        level: "L2",
        title: "Jeda latihan + notifikasi",
        // FACT (src/lib/relay/sync.ts): push to the caregiver's phone (FCM) is not wired yet; the
        // alert is recorded and shown on the dashboard. Do not claim FCM until it is built.
        body: "Kalau masih lewat batas, latihan dijeda. Kejadiannya dicatat dan muncul di dashboard, biar kondisi pasien dicek.",
      },
    ],
  },
  {
    event: "resumed",
    nth: 0,
    leadMs: 0,
    title: "Lanjut latihan",
    caption:
      "Setelah gerakan balik ke posisi aman, pasien tinggal pencet Lanjutkan. Kejadian tadi tetap tercatat di sesi.",
  },
  {
    event: "breach",
    nth: 1,
    leadMs: 900,
    title: "Gerakan terlalu cepat",
    caption:
      "Sudutnya masih aman, tapi gerakannya kecepetan dari batas terapis. HP kasih peringatan dengan cara yang sama.",
  },
  {
    event: "lost",
    nth: 0,
    leadMs: 500,
    title: "Sensor putus",
    caption:
      "Kalau sensor putus, gerakan nggak bisa dipantau lagi. Latihan otomatis dijeda, dan pasien diminta cek dulu sebelum lanjut.",
  },
  {
    event: "resumed",
    nth: 2,
    leadMs: 0,
    title: "Sesi selesai",
    caption:
      "Selesai latihan, HP bikin ringkasan: jumlah repetisi, kejadian yang tercatat, dan laporan pasien. Ringkasan ini dikirim ke dashboard terapis, tanpa data sensor mentah.",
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
      "Satu interface buat semua sumber data: start, stop, onSample, onStatus. Setelah ini, nggak ada kode yang tahu datanya dari HP beneran atau rekaman demo.",
  },
  {
    id: "watchdog",
    zone: "phone",
    title: "Penjaga sinyal",
    sub: "> 500 ms tanpa data",
    file: "src/lib/sensor/baseSource.ts",
    detail:
      "Kalau data berhenti lebih dari 500 ms (layar mati, pindah tab, izin dicabut), status jadi hilang dan latihan dijeda.",
  },
  {
    id: "filter",
    zone: "phone",
    title: "TiltFilter",
    sub: "θ dan kecepatan",
    file: "src/lib/rehab/angle.ts",
    detail:
      "Sudut dari arah gravitasi terhadap g₀, digabung dengan giroskop (α = 0,98). Arah putar giroskop dicari otomatis, soalnya tiap browser beda.",
  },
  {
    id: "reps",
    zone: "phone",
    title: "RepCounter",
    sub: "dua ambang",
    file: "src/lib/rehab/reps.ts",
    detail:
      "Satu repetisi = naik lewat ambang atas, lalu turun di bawah ambang bawah. Dua ambang ini biar getaran kecil nggak kehitung dua kali.",
  },
  {
    id: "envelope",
    zone: "phone",
    title: "EnvelopeChecker",
    sub: "batas dari terapis",
    file: "src/lib/rehab/envelope.ts",
    detail:
      "Cek sudut dan kecepatan ke batas terapis. Baru dihitung kejadian kalau lewat batas selama jeda deteksi, lalu siap lagi setelah balik ke dalam batas.",
  },
  {
    id: "cue",
    zone: "phone",
    title: "Aba-aba + jeda",
    sub: "suara bahasa Indonesia",
    file: "src/lib/rehab/cues.ts",
    detail:
      "Reaksinya ikut pilihan terapis per latihan: aba-aba suara aja, atau aba-aba lalu jeda.",
  },
  {
    id: "outbox",
    zone: "phone",
    title: "Antrean offline",
    sub: "IndexedDB",
    file: "src/lib/api/outbox.ts",
    detail:
      "Ringkasan sesi dan kejadian disimpan dulu di HP, lalu dikirim pas ada internet. Pengecekan keamanan nggak pernah nunggu server.",
  },
  {
    id: "api",
    zone: "server",
    title: "API + PostgreSQL",
    sub: "ringkasan, bukan mentah",
    file: "src/app/api/sync/route.ts",
    detail:
      "Server nyimpen ringkasan sesi, kejadian lewat batas, dan catatan terapis. Tiap request dicek peran dan hubungannya dengan pasien.",
  },
  {
    id: "dashboard",
    zone: "clinic",
    title: "Dashboard terapis",
    sub: "daftar prioritas",
    file: "src/app/dashboard/DashboardApp.tsx",
    detail:
      "Pasien diurutkan dari peringatan, sesi yang kelewat, dan lonjakan kejadian. Terapis nulis catatan dan ubah batas, lalu HP dapat batas versi baru.",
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
    title: "Peringatan",
    body: "HP kasih aba-aba suara atau getar pas gerakan lewat batas dari terapis.",
    status: "Udah jalan di prototipe",
  },
  {
    level: "L2",
    title: "Jeda latihan",
    body: "Latihan dijeda kalau terapis ngaturnya begitu. Kejadiannya dicatat dan muncul di dashboard, biar perawat atau pendamping bisa cek.",
    status: "Udah jalan di prototipe",
  },
  {
    level: "L3",
    title: "Kontak darurat",
    body: "Kalau ada yang perlu ditindaklanjuti dan nggak ada yang respons dalam waktu tertentu, Rehat bisa kirim pesan ke kontak darurat.",
    status: "Masih rencana",
  },
  {
    level: "L4",
    title: "Layanan darurat",
    body: "Kalau pasien ngerasa ada gejala baru atau makin parah, Rehat arahkan buat langsung telepon layanan darurat. Rehat nggak kasih diagnosis atau saran medis otomatis.",
    status: "Masih rencana",
  },
] as const;

export const ROLES = [
  {
    id: "therapist",
    title: "Terapis / Perawat",
    href: "/dashboard",
    route: "/dashboard",
    points: [
      "Daftarkan pasien dan hubungkan akun melalui QR atau kode.",
      "Susun program latihan dan tetapkan batas gerak untuk setiap pasien.",
      "Pantau aktivitas latihan serta tinjau kejadian yang tercatat.",
      "Evaluasi perkembangan aktivitas dan sesuaikan program latihan sesuai kebutuhan pasien.",
    ],
  },
  {
    id: "patient",
    title: "Pasien (dengan pendamping bila diperlukan)",
    href: "/phone",
    route: "/phone",
    points: [
      "Hubungkan aplikasi dengan akun terapis melalui QR atau kode.",
      "Lihat jadwal dan panduan latihan dengan tampilan sederhana serta instruksi suara berbahasa Indonesia.",
      "Terima peringatan dan jeda latihan ketika gerakan melewati batas yang ditetapkan.",
      "Catat latihan yang selesai, tidak dapat dilakukan, atau ditunda tanpa dianggap sebagai kegagalan.",
    ],
  },
] as const;

export const PRINCIPLES = [
  {
    title: "Cuma nyimpen data yang penting",
    body: "Server cuma nyimpen ringkasan latihan dan kejadian penting, bukan semua data sensor. Terapis tetap dapat info yang dibutuhkan, tanpa numpuk data yang nggak perlu.",
  },
  {
    title: "Rajin latihan ≠ udah pulih",
    body: "Rehat nyatet aktivitas latihan (jumlah sesi, repetisi) terpisah dari hasil ukur gerakan. Data ini nggak dipakai buat nilai pemulihan atau diagnosis.",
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
    usedFor: "Profil gerak minimum-jerk buat gerakan buatan di demo.",
  },
  {
    id: "sparc",
    cite: "Balasubramanian S., Melendez-Calderon A., Roby-Brami A., Burdet E. On the analysis of movement smoothness. J. NeuroEng. Rehabil. 12:112, 2015.",
    doi: "10.1186/s12984-015-0090-9",
    usedFor: "SPARC, ukuran kehalusan gerak (cuma gambaran).",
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
    question: "Rehat bisa diagnosis atau nentuin batas sendiri?",
    answer:
      "Nggak. Batas sudut, kecepatan, dan jeda deteksi diatur terapis, dan bisa beda buat tiap pasien dan tiap latihan. Rehat cuma jagain batas itu, kasih aba-aba kalau lewat, dan nyatet hasilnya. Program latihan juga nggak berubah sendiri.",
  },
  {
    id: "why-phone",
    question: "Kenapa cuma pakai HP, tanpa alat tambahan?",
    answer:
      "Soalnya pasien udah punya HP, jadi nggak perlu beli sensor lagi. Yang dibaca cuma kemiringan dan kecepatan putar, dan itu cukup buat dua latihan lengan di prototipe ini: angkat lengan dan tekuk siku dengan lengan atas di meja. Gerakan lain belum bisa diukur.",
  },
  {
    id: "offline",
    question: "Gimana kalau layar mati atau internet putus?",
    answer:
      "Begitu sensor berhenti, latihan langsung dijeda. Nggak terpantau = nggak aman, jadi Rehat nggak nebak-nebak. Kalau yang putus cuma internet, HP tetap jalan dan tetap kasih peringatan. Ringkasannya dikirim pas internet balik.",
  },
  {
    id: "raw",
    question: "Data sensor mentah disimpan di server?",
    answer:
      "Nggak. Yang dikirim ke server cuma ringkasan sesi, kejadian lewat batas, dan catatan terapis. Data gerak per detik tetap di HP.",
  },
  {
    id: "accuracy",
    question: "Sudutnya seakurat apa?",
    answer:
      "Jujur, kami belum punya angka hasil ukur sendiri. Rencananya diukur pakai tes simpel: gerakan yang benar dan yang sengaja lewat batas, lalu dibandingin dengan video. Angka di halaman ini masih contoh, bukan hasil ukur kami.",
  },
  {
    id: "try",
    question: "Bisa dicoba tanpa pasien beneran?",
    answer:
      "Bisa. Paling cepat coba simulasi di halaman ini, pakai sensor gerak HP kamu. Buat lihat sisi terapis, buka /dashboard. Alur latihan aslinya ada di /phone. Angka di sini cuma contoh, bukan batas klinis.",
  },
] as const;

export const FOOTER_COPY = {
  line: "Rehat · pantau latihan lengan di rumah pakai sensor HP.",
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
  lines: ["Sedikit demi sedikit,", "lebih terarah setiap hari."],
  note: "Batas gerak diatur terapis. Rehat bantu mantau latihan pasien di rumah.",
} as const;
