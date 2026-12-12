// Node check for splitReferences (lib/plans/linked-text.ts). Run with:
//   node lib/plans/linked-text.check.mjs     (or npm run check:linked-text, once package.json has it)
// Works on Node 20.9 or later. Prints one line per case and "all N cases pass",
// or the failing cases; exits non-zero on any failure.
//
// lib/plans is TypeScript that imports .ts files, which Node 20 cannot load. esbuild
// (already a devDependency) bundles linked-text.ts into memory, the same way
// scripts/check-plans.mjs and lib/reminders/reminders.check.mjs do. Nothing is
// written to disk or installed.
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const HERE = path.dirname(fileURLToPath(import.meta.url));

async function loadLibrary() {
  const result = await build({
    stdin: {
      contents: 'export { splitReferences } from "./linked-text.ts";\n',
      resolveDir: HERE,
      sourcefile: "linked-text-check.ts",
      loader: "ts",
    },
    bundle: true,
    format: "esm",
    platform: "node",
    write: false,
    logLevel: "silent",
  });
  const code = result.outputFiles[0].text;
  return import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
}

const { splitReferences } = await loadLibrary();

const refs = (pieces) =>
  pieces.flatMap((piece) => (piece.kind === "reference" ? [piece.reference] : []));

const cases = [
  [
    "a parenthesised reference in a note",
    () => {
      const pieces = splitReferences(
        "God’s promise (2 Samuel 7:12-16) stands.",
        ["2 Samuel 7:12-16"],
      );
      assert.deepEqual(refs(pieces), ["2 Samuel 7:12-16"]);
      assert.equal(pieces[1].kind, "reference");
      assert.equal(pieces[1].kind === "reference" && pieces[1].inList, true);
    },
  ],
  [
    "a verse list stays two references, not a split of the numbers",
    () => {
      const pieces = splitReferences("Isaiah 9:2, 6-7 is the text.", ["Isaiah 9:2", "Isaiah 9:6-7"]);
      assert.deepEqual(refs(pieces), ["Isaiah 9:2", "Isaiah 9:6-7"]);
      const second = pieces.find((p) => p.kind === "reference" && p.text === "6-7");
      assert.ok(second && second.kind === "reference" && second.inList);
    },
  ],
  [
    "Psalm 103:17 is found by its alias and matched to the list entry",
    () => {
      const pieces = splitReferences("Psalm 103:17 is steady.", ["Psalms 103:17"]);
      assert.deepEqual(refs(pieces), ["Psalm 103:17"]);
      assert.equal(pieces[0].kind === "reference" && pieces[0].inList, true);
    },
  ],
  [
    "a reference not in the list still links when it parses cleanly",
    () => {
      const pieces = splitReferences("See Revelation 21 for more.", []);
      assert.deepEqual(refs(pieces), ["Revelation 21"]);
      assert.equal(pieces[1].kind === "reference" && pieces[1].inList, false);
    },
  ],
  [
    "a number after a comma that starts a new book is not a verse",
    () => {
      const pieces = splitReferences("Luke 2:8-20, 1 Samuel 3:1 too.", []);
      assert.deepEqual(refs(pieces), ["Luke 2:8-20", "1 Samuel 3:1"]);
    },
  ],
  [
    "a chapter-and-verse range across chapters",
    () => {
      assert.deepEqual(refs(splitReferences("Read Matthew 1:18-2:12 slowly.", [])), [
        "Matthew 1:18-2:12",
      ]);
    },
  ],
  [
    "Song of Songs is one book name",
    () => {
      assert.deepEqual(refs(splitReferences("Song of Songs 2:4 and more.", [])), [
        "Song of Songs 2:4",
      ]);
    },
  ],
  [
    "one-chapter books need a verse, so Jude 5 is plain text",
    () => {
      assert.deepEqual(refs(splitReferences("Jude 5 is not linked.", [])), []);
      assert.deepEqual(refs(splitReferences("3 John 4 is not linked.", [])), []);
      assert.deepEqual(refs(splitReferences("Jude 1:5 is linked.", [])), ["Jude 1:5"]);
    },
  ],
  [
    "text with no references comes back as one plain piece",
    () => {
      assert.deepEqual(splitReferences("No passage here.", []), [
        { kind: "text", text: "No passage here." },
      ]);
    },
  ],
  [
    "a word that is not a book stays plain",
    () => {
      assert.deepEqual(refs(splitReferences("Chapter 3 and Table 2 are not books.", [])), []);
    },
  ],
];

let failed = 0;
for (const [name, run] of cases) {
  try {
    run();
    console.log(`ok   ${name}`);
  } catch (error) {
    failed += 1;
    console.log(`FAIL ${name}`);
    console.log(error instanceof Error ? error.message : error);
  }
}
console.log(failed === 0 ? `all ${cases.length} cases pass` : `${failed} of ${cases.length} cases failed`);
process.exitCode = failed === 0 ? 0 : 1;
