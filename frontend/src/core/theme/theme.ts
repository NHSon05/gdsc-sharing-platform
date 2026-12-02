const storageKey = "theme";
const darkQuery = "(prefers-color-scheme: dark)";

// Run before the first paint so semantic surfaces start in the saved theme.
export const themeInitScript = `
(() => {
  let preference;
  try { preference = localStorage.getItem(${JSON.stringify(storageKey)}); } catch {}
  const isDark = preference === "dark" ||
    (preference !== "light" && matchMedia(${JSON.stringify(darkQuery)}).matches);
  document.documentElement.classList.toggle("dark", isDark);
})();
`;

export function isDarkTheme() {
  return (
    typeof document !== "undefined" &&
    document.documentElement.classList.contains("dark")
  );
}

export function subscribeToTheme(onChange: () => void) {
  const media = window.matchMedia(darkQuery);
  const root = document.documentElement;
  const observer = new MutationObserver(onChange);
  observer.observe(root, { attributes: true, attributeFilter: ["class"] });

  function sync() {
    let preference: string | null = null;
    try {
      preference = localStorage.getItem(storageKey);
    } catch {}
    root.classList.toggle(
      "dark",
      preference === "dark" || (preference !== "light" && media.matches)
    );
  }

  window.addEventListener("storage", sync);
  media.addEventListener("change", sync);
  return () => {
    observer.disconnect();
    window.removeEventListener("storage", sync);
    media.removeEventListener("change", sync);
  };
}

export function toggleColorTheme() {
  const dark = document.documentElement.classList.toggle("dark");
  try {
    localStorage.setItem(storageKey, dark ? "dark" : "light");
  } catch {}
}
