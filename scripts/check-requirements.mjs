#!/usr/bin/env node
// Checks that every requirement in docs/spec.md has a phase and a proof in the coverage table of
// docs/plan.md, and that the tests carry the IDs they prove. Node only, no dependencies.
//
//   node scripts/check-requirements.mjs --structure   the table and the tags agree with the spec
//   node scripts/check-requirements.mjs --phase N     also: everything due by phase N is proved
//   node scripts/check-requirements.mjs               the same for the last phase (the full check)
//   node scripts/check-requirements.mjs --tests       the full check, but unticked manual checks are
//                                                     listed instead of failing (what npm test runs)

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LAST_PHASE = 8;
const ID = "[A-Z]{1,2}-\\d+";

function parseArgs(argv) {
  const options = { structureOnly: false, phase: LAST_PHASE, manualRequired: true };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--structure") options.structureOnly = true;
    else if (argv[i] === "--tests") options.manualRequired = false;
    else if (argv[i] === "--phase") options.phase = Number(argv[++i]);
    else throw new Error(`Unknown argument: ${argv[i]}`);
  }
  if (!Number.isInteger(options.phase) || options.phase < 0 || options.phase > LAST_PHASE) {
    throw new Error(`--phase needs a number from 0 to ${LAST_PHASE}`);
  }
  return options;
}

const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

function walk(dir, keep) {
  const found = [];
  const start = path.join(root, dir);
  if (!fs.existsSync(start)) return found;
  for (const entry of fs.readdirSync(start, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".venv") continue;
    const relative = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...walk(relative, keep));
    else if (keep(entry.name)) found.push(relative);
  }
  return found;
}

function specIds() {
  const ids = [];
  for (const line of read("docs/spec.md").split("\n")) {
    const match = line.match(new RegExp(`^\\| (${ID}) \\|`));
    if (match) ids.push(match[1]);
  }
  return ids;
}

function coverageRows() {
  const rows = [];
  for (const line of read("docs/plan.md").split("\n")) {
    const match = line.match(new RegExp(`^\\| (${ID}) \\| (.*?) \\| (\\S*) \\| (.*) \\|\\s*$`));
    if (!match) continue;
    const [, id, , phase, proof] = match;
    const files = [...proof.matchAll(/`([^`]+\.[a-z]+)`/g)].map((m) => m[1]);
    rows.push({ id, phase: /^\d$/.test(phase) ? Number(phase) : null, files, manual: /\bmanual\b/.test(proof) });
  }
  return rows;
}

function testFiles() {
  const files = [
    ...walk("backend/tests", (name) => name.endsWith(".py")),
    ...walk("frontend/src", (name) => /\.test\.tsx?$/.test(name)),
    ...walk("e2e/specs", (name) => name.endsWith(".spec.ts")),
  ];
  return files.map((file) => ({ file, name: path.basename(file), text: read(file) }));
}

// The IDs a test file proves: pytest markers, and Playwright/Vitest titles that start with IDs.
function taggedIds(file) {
  const ids = new Set();
  if (file.name.endsWith(".py")) {
    for (const marker of file.text.matchAll(/mark\.req\(([^)]*)\)/g)) {
      for (const id of marker[1].matchAll(new RegExp(`["'](${ID})["']`, "g"))) ids.add(id[1]);
    }
  } else {
    const title = new RegExp(`\\b(?:test|it)(?:\\.[a-z]+)?\\(\\s*(["'\`])((?:${ID})(?:\\s*,\\s*${ID})*):`, "g");
    for (const match of file.text.matchAll(title)) {
      for (const id of match[2].split(",")) ids.add(id.trim());
    }
  }
  return ids;
}

function ticked(id) {
  return new RegExp(`^- \\[x\\] ${id}\\b`, "m").test(read("docs/STATUS.md"));
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const problems = [];
  const pending = [];

  const spec = specIds();
  const specSet = new Set(spec);
  const rows = coverageRows();
  const rowById = new Map();

  for (const row of rows) {
    if (rowById.has(row.id)) problems.push(`${row.id}: appears twice in the coverage table`);
    rowById.set(row.id, row);
    if (!specSet.has(row.id)) problems.push(`${row.id}: the coverage table names an ID that docs/spec.md doesn't have`);
    if (row.phase === null) problems.push(`${row.id}: the coverage table gives no phase`);
    if (row.files.length === 0 && !row.manual) problems.push(`${row.id}: the coverage table gives no proof`);
  }
  for (const id of spec) {
    if (!rowById.has(id)) problems.push(`${id}: in docs/spec.md but not in the coverage table`);
  }

  const files = testFiles();
  const tags = new Map(files.map((file) => [file.file, taggedIds(file)]));
  for (const [file, ids] of tags) {
    for (const id of ids) {
      if (!specSet.has(id)) problems.push(`${file}: a test is tagged ${id}, which docs/spec.md doesn't have`);
    }
  }

  if (!options.structureOnly) {
    for (const row of rows) {
      if (row.phase === null || row.phase > options.phase) continue;
      for (const name of row.files) {
        const matching = files.filter((file) => file.name === name);
        if (matching.length === 0) {
          problems.push(`${row.id}: due by phase ${row.phase}, but ${name} doesn't exist`);
        } else if (!matching.some((file) => tags.get(file.file).has(row.id))) {
          problems.push(`${row.id}: due by phase ${row.phase}, but no test in ${name} is tagged ${row.id}`);
        }
      }
      if (row.manual && !ticked(row.id)) {
        (options.manualRequired ? problems : pending).push(
          `${row.id}: due by phase ${row.phase}, but its manual check isn't ticked in docs/STATUS.md`,
        );
      }
    }
  }

  if (problems.length > 0) {
    console.error(`Requirement check failed (${problems.length}):`);
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exit(1);
  }
  const scope = options.structureOnly ? "structure" : `phase ${options.phase}${options.manualRequired ? "" : ", tests"}`;
  console.log(`Requirement check passed (${scope}): ${spec.length} requirements, ${rows.length} in the table, ${files.length} test files.`);
  if (pending.length > 0) {
    console.log(`Manual checks still to sign off (${pending.length}), which \`npm run check:requirements\` requires:`);
    for (const item of pending) console.log(`  - ${item}`);
  }
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exit(2);
}
