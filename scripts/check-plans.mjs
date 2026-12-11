// Build check for the plans listed in content/included-plans.json.
//
// Only listed plans are checked, so a Draft plan that is not listed never fails a
// build. For each listed plan this fails if the plan does not have the number of
// sessions its list entry gives, a session is not Approved, days or dates are out
// of order, ids are not unique or well-formed, required text is missing, or a
// passage or linked verse cannot be read by parseReference.
//
//   node scripts/check-plans.mjs              check the listed plans in this repo
//   node scripts/check-plans.mjs --root DIR   check a folder laid out like this repo
//   node scripts/check-plans.mjs --fixtures   run each case in fixtures/check and
//                                             confirm it passes or fails as its expected.json says

import { build } from "esbuild";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURES_DIR = path.join(REPO_ROOT, "fixtures", "check");
const LIST_PATH = "content/included-plans.json";
const PLANS_DIR = "content/plans";
const APPROVED = "Approved";
// Plan ids and session ids: lowercase letters, digits and hyphens, e.g. christmas-week-01.
const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// lib/plans is TypeScript that imports .ts files, which Node 20 (the minimum in
// AGENTS.md) cannot load. esbuild is already a devDependency, so bundle the existing
// validator into one module in memory. Nothing is written to disk or installed.
async function loadPlanLibrary() {
  const result = await build({
    stdin: {
      contents: 'export { validatePlan } from "./validate.ts";\n',
      resolveDir: path.join(REPO_ROOT, "lib", "plans"),
      sourcefile: "plan-check.ts",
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

const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

// Each problem is { plan, session, category, detail }. plan is null for a problem
// with the list itself; session is null for a problem with the whole plan.
function listProblem(detail) {
  return { plan: null, session: null, category: "included list", detail };
}

// Sorts a validatePlan message into the problem kinds this check reports.
function categorize(detail, inSession) {
  if (inSession && /^id is required$|is used twice$|^day must be|^date must be later/.test(detail)) {
    return "out of order";
  }
  if (/is not a reference$/.test(detail)) return "unresolved reference";
  if (/is required$|must be text|^optionalNotes must be/.test(detail)) return "missing text";
  return "invalid field";
}

async function readIncludedList(root) {
  let list;
  try {
    list = JSON.parse(await readFile(path.join(root, LIST_PATH), "utf8"));
  } catch (error) {
    return { plans: [], problems: [listProblem(`cannot read ${LIST_PATH} (${error.message})`)] };
  }
  const valid =
    isObject(list) &&
    Array.isArray(list.plans) &&
    list.plans.every(
      (entry) =>
        isObject(entry) &&
        typeof entry.id === "string" &&
        ID_PATTERN.test(entry.id) &&
        Number.isInteger(entry.sessions) &&
        entry.sessions >= 1,
    ) &&
    new Set(list.plans.map((entry) => entry.id)).size === list.plans.length;
  if (!valid) {
    return {
      plans: [],
      problems: [
        listProblem(
          `must look like {"plans": [{"id": "christmas-week", "sessions": 7}]}, with each id once, written as its file name without .json, and "sessions" the number of sessions the whole plan must have`,
        ),
      ],
    };
  }
  return { plans: list.plans, problems: [] };
}

// entry is one item from content/included-plans.json: { id, sessions }.
async function checkPlan(root, { id: planId, sessions: expectedCount }, lib) {
  const problems = [];
  const fail = (session, category, detail) =>
    problems.push({ plan: planId, session, category, detail });
  const file = `${PLANS_DIR}/${planId}.json`;

  let plan;
  try {
    plan = JSON.parse(await readFile(path.join(root, file), "utf8"));
  } catch (error) {
    const reason = error.code === "ENOENT" ? "no such file" : `not valid JSON (${error.message})`;
    fail(null, "plan file", `${file}: ${reason}`);
    return problems;
  }

  if (typeof plan?.id === "string" && plan.id !== "" && plan.id !== planId) {
    fail(null, "invalid field", `plan id "${plan.id}" must match its file name "${planId}"`);
  }

  const sessions = Array.isArray(plan?.sessions) ? plan.sessions : [];
  if (sessions.length !== expectedCount) {
    const count = (n) => `${n} session${n === 1 ? "" : "s"}`;
    fail(
      null,
      "incomplete",
      `has ${count(sessions.length)}; expected ${count(expectedCount)}, as set in ${LIST_PATH}`,
    );
  }
  const labels = sessions.map((session, index) =>
    typeof session?.id === "string" && session.id !== "" ? session.id : `#${index + 1}`,
  );

  for (const message of lib.validatePlan(plan)) {
    const match = /^(plan|sessions\[(\d+)\]): (.*)$/.exec(message);
    const detail = match ? match[3] : message;
    // A Draft session passes validatePlan; the Approved rule below reports it.
    if (detail.startsWith("reviewStatus must be")) continue;
    const session = match?.[2] !== undefined ? labels[Number(match[2])] ?? null : null;
    fail(session, categorize(detail, session !== null), detail);
  }

  sessions.forEach((session, index) => {
    if (!isObject(session)) return;
    if (typeof session.id === "string" && session.id !== "" && !ID_PATTERN.test(session.id)) {
      fail(labels[index], "out of order", `id "${session.id}" must use only lowercase letters, digits and hyphens`);
    }
    if (session.reviewStatus !== APPROVED) {
      fail(
        labels[index],
        "not approved",
        `reviewStatus is ${JSON.stringify(session.reviewStatus ?? null)}. Every session in an included plan must be Approved`,
      );
    }
  });

  return problems;
}

async function checkRoot(root, lib) {
  const list = await readIncludedList(root);
  const problems = [...list.problems];
  for (const entry of list.plans) {
    problems.push(...(await checkPlan(root, entry, lib)));
  }
  return { plans: list.plans, problems };
}

function describe(problem) {
  if (problem.plan === null) return `${LIST_PATH}: ${problem.category}. ${problem.detail}`;
  const where =
    problem.session === null
      ? `plan "${problem.plan}"`
      : `plan "${problem.plan}", session "${problem.session}"`;
  return `${where}: ${problem.category}. ${problem.detail}`;
}

function printResult(result) {
  if (result.plans.length === 0 && result.problems.length === 0) {
    console.log(`Plan check passed: no plans are listed in ${LIST_PATH}, so nothing was checked.`);
    return;
  }
  for (const { id: planId } of result.plans) {
    const mine = result.problems.filter((problem) => problem.plan === planId);
    if (mine.length === 0) console.log(`ok    plan "${planId}" passes every check`);
    for (const problem of mine) console.log(`FAIL  ${describe(problem)}`);
  }
  for (const problem of result.problems.filter((problem) => problem.plan === null)) {
    console.log(`FAIL  ${describe(problem)}`);
  }
  console.log(
    result.problems.length > 0
      ? `Plan check failed: ${result.problems.length} problem(s).`
      : `Plan check passed: ${result.plans.length} plan(s) checked.`,
  );
}

async function runCheck(root, lib) {
  const result = await checkRoot(root, lib);
  printResult(result);
  return result.problems.length > 0 ? 1 : 0;
}

function describeExpected(expected) {
  if (expected.expect === "pass") return "pass";
  const session = expected.session ? `, session "${expected.session}"` : "";
  return `fail with ${expected.category} in plan "${expected.plan}"${session}`;
}

function matchesExpected(expected, result) {
  if (expected.expect === "pass") return result.problems.length === 0;
  return result.problems.some(
    (problem) =>
      problem.plan === expected.plan &&
      problem.category === expected.category &&
      problem.session === (expected.session ?? null) &&
      (expected.detail === undefined || problem.detail.includes(expected.detail)),
  );
}

async function runFixtures(lib) {
  const entries = await readdir(FIXTURES_DIR, { withFileTypes: true });
  const cases = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  if (cases.length === 0) throw new Error(`no fixture cases in ${FIXTURES_DIR}`);

  let allAsExpected = true;
  for (const name of cases) {
    const root = path.join(FIXTURES_DIR, name);
    const expected = JSON.parse(await readFile(path.join(root, "expected.json"), "utf8"));
    const result = await checkRoot(root, lib);
    console.log(`\n== fixtures/check/${name}: expected ${describeExpected(expected)}`);
    printResult(result);
    const ok = matchesExpected(expected, result);
    allAsExpected = allAsExpected && ok;
    console.log(ok ? "   as expected" : "   NOT as expected");
  }
  console.log(
    allAsExpected
      ? "\nAll fixtures behaved as expected."
      : "\nSome fixtures did not behave as expected.",
  );
  return allAsExpected ? 0 : 1;
}

function parseArgs(argv) {
  if (argv.length === 0) return { mode: "check", root: REPO_ROOT };
  if (argv.length === 1 && argv[0] === "--fixtures") return { mode: "fixtures" };
  if (argv.length === 2 && argv[0] === "--root") return { mode: "check", root: path.resolve(argv[1]) };
  throw new Error("usage: node scripts/check-plans.mjs [--root DIR | --fixtures]");
}

try {
  const args = parseArgs(process.argv.slice(2));
  const lib = await loadPlanLibrary();
  process.exitCode =
    args.mode === "fixtures" ? await runFixtures(lib) : await runCheck(args.root, lib);
} catch (error) {
  console.error(`Plan check could not run: ${error.message}`);
  process.exitCode = 2;
}
