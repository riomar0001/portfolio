/**
 * Light / dark theme. The preference ("light" | "dark" | "system") lives in
 * localStorage; the resolved theme is written to <html data-theme> which
 * switches every colour token in app/globals.css.
 */

export type ThemePref = "light" | "dark" | "system";
export type Theme = "light" | "dark";

export const THEME_KEY = "riomar-theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

/**
 * Runs inline in <head> before first paint (see app/layout.tsx) so the page
 * never flashes the wrong theme. Must stay in sync with `resolveTheme`.
 */
export const themeScript = `(function(){try{var p=localStorage.getItem("${THEME_KEY}");var d=p==="dark"||(p!=="light"&&matchMedia("${DARK_QUERY}").matches);document.documentElement.setAttribute("data-theme",d?"dark":"light")}catch(e){document.documentElement.setAttribute("data-theme","light")}})()`;

const listeners = new Set<() => void>();

export function readThemePref(): ThemePref {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

export function resolveTheme(pref: ThemePref): Theme {
  if (pref !== "system") return pref;
  return matchMedia(DARK_QUERY).matches ? "dark" : "light";
}

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function apply(pref: ThemePref) {
  const root = document.documentElement;
  // Briefly animate colour changes so the switch feels deliberate, not jarring.
  root.classList.add("theme-transition");
  root.dataset.theme = resolveTheme(pref);
  window.setTimeout(() => root.classList.remove("theme-transition"), 400);
  listeners.forEach((notify) => notify());
}

export function setThemePref(pref: ThemePref) {
  try {
    if (pref === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, pref);
  } catch {
    // Storage unavailable (private mode) — the theme still applies for this page.
  }
  apply(pref);
}

/** Subscribe to theme changes, including OS changes while following the system. */
export function subscribeTheme(onChange: () => void) {
  listeners.add(onChange);
  const media = matchMedia(DARK_QUERY);
  const onSystemChange = () => {
    if (readThemePref() === "system") apply("system");
  };
  media.addEventListener("change", onSystemChange);
  return () => {
    listeners.delete(onChange);
    media.removeEventListener("change", onSystemChange);
  };
}
