// Soft colour behind the glass. Liquid glass only reads as glass when there is something to
// refract, so three large blurred blobs drift slowly behind the page (CSS keyframes, transform
// only, no JavaScript). Weak devices (data-lite) and reduced motion: hidden / still.
export function Ambient() {
  return (
    <div
      aria-hidden
      className="fx-orbs pointer-events-none fixed inset-0 overflow-hidden"
    >
      <div className="ambient-blob ambient-a" />
      <div className="ambient-blob ambient-b" />
      <div className="ambient-blob ambient-c" />
    </div>
  );
}
