// The theme choice lives in localStorage; without one the device setting decides.
// THEME_SCRIPT runs inline in <head> (root layout) so a dark page never flashes white.
export const THEME_KEY = "al_theme";
export const THEME_SCRIPT = `(function(){try{var m=matchMedia("(prefers-color-scheme: dark)");var s=function(){document.documentElement.dataset.theme=localStorage.getItem("${THEME_KEY}")||(m.matches?"dark":"light")};s();m.addEventListener("change",s)}catch(e){}})()`;
