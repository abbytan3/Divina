import {
  LEGACY_TEXT_SIZE_KEY,
  SETTINGS_KEY,
  TEXT_SIZES,
} from "../lib/settings/settings";

// Runs in <head> before first paint, so a saved text size or dark mode never
// flashes in late. app/settings/apply-appearance.tsx keeps them up to date.
export const SETTINGS_SCRIPT = `var r={};try{r=JSON.parse(localStorage.getItem(${JSON.stringify(SETTINGS_KEY)}))||{}}catch(e){}try{var d=document.documentElement,s=r.textSize||localStorage.getItem(${JSON.stringify(LEGACY_TEXT_SIZE_KEY)});if(${JSON.stringify(TEXT_SIZES)}.indexOf(s)>-1)d.dataset.textSize=s;if(r.theme==="dark")d.dataset.theme="dark"}catch(e){}`;
