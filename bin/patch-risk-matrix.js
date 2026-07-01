#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { stdin, stdout, stderr } from "node:process";
import { parseUnifiedDiff } from "../src/diffParser.js";
import { analyzeDiff } from "../src/riskEngine.js";
import { toHtml, toMarkdown } from "../src/reporters.js";

const args = parseArgs(process.argv.slice(2));

if (args.help) {
  stdout.write(`Patch Risk Matrix

Usage:
  patch-risk-matrix --diff path/to.patch --format markdown
  patch-risk-matrix --stdin --format json
  git diff HEAD~1 | patch-risk-matrix --stdin --format html --out report.html

Options:
  --diff <path>       Read a unified diff file.
  --stdin            Read a unified diff from stdin.
  --format <type>    json, markdown, or html. Default: markdown.
  --out <path>       Write output to a file.
  --help             Show this help.
`);
  process.exit(0);
}

const format = args.format || "markdown";
if (!["json", "markdown", "html"].includes(format)) {
  fail(`Unsupported format: ${format}`);
}

const diffText = await readDiff(args);
if (!diffText.trim()) {
  fail("No diff input found. Pass --diff, --stdin, or run inside a Git repository with changes.");
}

const result = analyzeDiff(parseUnifiedDiff(diffText));
const output = formatResult(result, format);

if (args.out) {
  writeFileSync(args.out, output);
} else {
  stdout.write(output);
  if (!output.endsWith("\n")) stdout.write("\n");
}

function parseArgs(argv) {
  const parsed = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--help" || arg === "-h") parsed.help = true;
    else if (arg === "--stdin") parsed.stdin = true;
    else if (arg === "--diff") parsed.diff = argv[++index];
    else if (arg === "--format") parsed.format = argv[++index];
    else if (arg === "--out") parsed.out = argv[++index];
    else fail(`Unknown argument: ${arg}`);
  }
  return parsed;
}

async function readDiff(options) {
  if (options.diff) return readFileSync(options.diff, "utf8");
  if (options.stdin) return readAllStdin();
  return readGitDiff();
}

async function readAllStdin() {
  const chunks = [];
  for await (const chunk of stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}

function readGitDiff() {
  try {
    const staged = execFileSync("git", ["diff", "--staged"], { encoding: "utf8" });
    if (staged.trim()) return staged;
    return execFileSync("git", ["diff", "HEAD"], { encoding: "utf8" });
  } catch {
    return "";
  }
}

function formatResult(result, targetFormat) {
  if (targetFormat === "json") return `${JSON.stringify(result, null, 2)}\n`;
  if (targetFormat === "html") return toHtml(result);
  return toMarkdown(result);
}

function fail(message) {
  stderr.write(`${message}\n`);
  process.exit(1);
}
