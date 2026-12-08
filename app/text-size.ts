export const TEXT_SIZES = ["small", "medium", "large"] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

export const DEFAULT_TEXT_SIZE: TextSize = "medium";
export const TEXT_SIZE_KEY = "divina.textSize";

export function isTextSize(value: unknown): value is TextSize {
  return TEXT_SIZES.includes(value as TextSize);
}

// Runs in <head> before first paint, so a saved size never flashes in late.
export const TEXT_SIZE_SCRIPT = `try{var s=localStorage.getItem(${JSON.stringify(TEXT_SIZE_KEY)});if(${JSON.stringify(TEXT_SIZES)}.indexOf(s)>-1)document.documentElement.dataset.textSize=s}catch(e){}`;
