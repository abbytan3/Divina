// Whether this device has watched the opening once. <html data-opening-seen>
// is the live value, set before first paint by OPENING_SEEN_SCRIPT so a
// returning reader never sees the opening flash; localStorage keeps it.
export const OPENING_SEEN_KEY = "divina.openingSeen";

// Runs in <head>. Adding ?opening to the address plays the opening again, for checking it.
export const OPENING_SEEN_SCRIPT = `try{if(localStorage.getItem(${JSON.stringify(OPENING_SEEN_KEY)})==="1"&&!/[?&]opening(=|&|$)/.test(location.search))document.documentElement.dataset.openingSeen="1"}catch(e){}`;
