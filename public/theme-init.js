// Runs synchronously in <head> before first paint so a saved theme never flashes the wrong
// palette. Kept as a plain file (no inline HTML) and mirrored by src/components/ui/ThemeToggle.tsx.
(() => {
  const system = window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
  let saved;
  try {
    saved = localStorage.getItem("rehat-theme");
  } catch {
    saved = null;
  }
  document.documentElement.dataset.theme =
    saved === "light" || saved === "dark" ? saved : system;
})();
