import { READER_KEY } from "../../lib/account/reader";

// Picks the opening before first paint, so the wrong one never flashes:
// <html data-opening="short"> when a reader's name is saved on this device
// (the logo, then Home), otherwise the full opening with the name field.
// Adding ?opening to the address plays the full opening again, for checking it.
export const OPENING_SCRIPT = `try{if(localStorage.getItem(${JSON.stringify(READER_KEY)})&&!/[?&]opening(=|&|$)/.test(location.search))document.documentElement.dataset.opening="short"}catch(e){}`;
