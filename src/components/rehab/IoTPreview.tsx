// Visual for the planned Tier 1 sensor pair: two straps, two sensor nodes, one cable.
// This is a drawing of the concept, not a live device. The prototype senses with the phone.
export function IoTPreview() {
  return (
    <svg
      viewBox="0 0 320 168"
      className="w-full"
      role="img"
      aria-label="Ilustrasi rencana sensor: dua pod di lengan atas dan lengan bawah, dihubungkan kabel"
    >
      <title>Rencana sensor IoT, belum tersedia</title>
      <path
        d="M112 96 C150 140 198 142 226 104"
        fill="none"
        stroke="var(--color-primary)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <g transform="translate(52 34) rotate(-12 48 55)">
        <rect
          x="0"
          y="0"
          width="96"
          height="112"
          rx="20"
          fill="var(--color-primary-soft)"
          stroke="var(--color-primary)"
          strokeWidth="2"
        />
        <rect
          x="12"
          y="12"
          width="72"
          height="88"
          rx="14"
          fill="none"
          stroke="var(--color-primary)"
          strokeOpacity="0.45"
          strokeWidth="2"
        />
        <rect
          x="24"
          y="30"
          width="48"
          height="34"
          rx="12"
          fill="var(--color-surface)"
          stroke="var(--color-border)"
          strokeWidth="1.5"
        />
        <path
          d="M34 42 h18 M34 50 h11"
          stroke="var(--color-primary)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle cx="60" cy="55" r="2.5" fill="var(--color-primary)" />
      </g>
      <g transform="translate(190 52) rotate(11 48 55)">
        <rect
          x="0"
          y="0"
          width="96"
          height="112"
          rx="20"
          fill="var(--color-primary-soft)"
          stroke="var(--color-primary)"
          strokeWidth="2"
        />
        <rect
          x="12"
          y="12"
          width="72"
          height="88"
          rx="14"
          fill="none"
          stroke="var(--color-primary)"
          strokeOpacity="0.45"
          strokeWidth="2"
        />
        <rect
          x="24"
          y="30"
          width="48"
          height="34"
          rx="12"
          fill="var(--color-surface)"
          stroke="var(--color-border)"
          strokeWidth="1.5"
        />
        <path
          d="M34 42 h18 M34 50 h11"
          stroke="var(--color-primary)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle cx="60" cy="55" r="2.5" fill="var(--color-primary)" />
      </g>
    </svg>
  );
}
