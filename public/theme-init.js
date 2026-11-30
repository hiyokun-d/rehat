// Runs synchronously in <head> before first paint so a saved theme never flashes the wrong
// palette. Kept as a plain file (no inline HTML) and mirrored by src/components/ui/ThemeToggle.tsx.
// Default is light, whatever the OS says: dark only when the user picked it with ThemeToggle.
(() => {
  let saved;
  try {
    saved = localStorage.getItem("rehat-theme");
  } catch {
    saved = null;
  }
  document.documentElement.dataset.theme = saved === "dark" ? "dark" : "light";
})();
