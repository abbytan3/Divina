// Development only. This is the one way app code may read the WEB fixture:
// production builds (Vercel previews included) drop the import and get null,
// so the text never reaches readers.
export async function loadDevPassage() {
  if (process.env.NODE_ENV === "development") {
    return (await import("./web-luke-1-26-38.json")).default;
  }
  return null;
}
