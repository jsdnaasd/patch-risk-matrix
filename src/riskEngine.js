import { extensionOf, isTestPath, normalizePath } from "./diffParser.js";

const CRITICAL_PATHS = [
  { pattern: /(^|\/)(package-lock|pnpm-lock|yarn\.lock|bun\.lockb|requirements|poetry\.lock|Cargo\.lock)/i, reason: "dependency lockfile changed" },
  { pattern: /(^|\/)(package\.json|pyproject\.toml|Cargo\.toml|go\.mod|Dockerfile|docker-compose\.ya?ml)$/i, reason: "runtime or dependency definition changed" },
  { pattern: /(^|\/)\.github\/workflows\//i, reason: "CI workflow changed" },
  { pattern: /(^|\/)(migrations?|schema|models?)\//i, reason: "data model or migration path changed" },
  { pattern: /(^|\/)(auth|security|crypto|permissions?|billing|payments?|admin)\//i, reason: "sensitive application area changed" },
  { pattern: /(^|\/)(\.env|config|settings|secrets?)\b/i, reason: "configuration or secret-adjacent path changed" }
];

const SENSITIVE_ADDED_PATTERNS = [
  { pattern: /\b(eval|Function)\s*\(/, title: "dynamic code execution", severity: "high" },
  { pattern: /\b(child_process|execSync|spawnSync|subprocess|os\.system)\b/, title: "shell execution surface", severity: "high" },
  { pattern: /\brm\s+-rf\b|curl\b.*\|\s*(sh|bash)|chmod\s+777/, title: "dangerous shell idiom", severity: "high" },
  { pattern: /dangerouslySetInnerHTML|\.innerHTML\s*=/, title: "HTML injection surface", severity: "medium" },
  { pattern: /(api[_-]?key|secret|token|password)\s*[:=]\s*["'][^"']{8,}/i, title: "possible committed secret", severity: "critical" },
  { pattern: /BEGIN (RSA|OPENSSH|PRIVATE) KEY/, title: "private key material", severity: "critical" },
  { pattern: /\b(localStorage|sessionStorage)\b.*\b(token|secret|password)\b/i, title: "browser credential storage", severity: "medium" },
  { pattern: /\bprocess\.env\b.*\b(SECRET|TOKEN|KEY|PASSWORD)\b/, title: "secret-bearing environment access", severity: "medium" },
  { pattern: /\bfetch\s*\(|axios\./, title: "network call added", severity: "low" }
];

const SCORE_BY_SEVERITY = {
  low: 6,
  medium: 12,
  high: 22,
  critical: 34
};

export function analyzeDiff(parsedDiff) {
  const files = parsedDiff.files || [];
  const totals = parsedDiff.totals || { files: 0, additions: 0, deletions: 0, hunks: 0 };
  const findings = [];
  let score = 0;

  const sourceFiles = files.filter((file) => !isTestPath(normalizePath(file)));
  const testFiles = files.filter((file) => isTestPath(normalizePath(file)));
  const touchedExtensions = new Set(files.map((file) => extensionOf(normalizePath(file))).filter(Boolean));

  if (totals.files >= 8) {
    findings.push(finding("wide-change", "medium", "Wide patch surface", `${totals.files} files changed across the diff.`, "Split or review by subsystem before trusting an automated change."));
  } else if (totals.files >= 4) {
    findings.push(finding("multi-file", "low", "Multi-file patch", `${totals.files} files changed.`, "Check that every changed file is part of one coherent task."));
  }

  const churn = totals.additions + totals.deletions;
  if (churn > 300) {
    findings.push(finding("large-churn", "high", "Large code churn", `${churn} added/deleted lines increase review risk.`, "Ask for a smaller patch or require targeted tests before merge."));
  } else if (churn > 120) {
    findings.push(finding("moderate-churn", "medium", "Moderate code churn", `${churn} added/deleted lines may hide side effects.`, "Review the highest-risk files first and scan generated-looking blocks."));
  }

  for (const file of files) {
    const pathName = normalizePath(file);
    for (const rule of CRITICAL_PATHS) {
      if (rule.pattern.test(pathName)) {
        findings.push(finding("critical-path", "medium", "Critical path touched", `${pathName}: ${rule.reason}.`, "Require owner review for this path."));
        break;
      }
    }

    for (const line of file.addedLines) {
      for (const rule of SENSITIVE_ADDED_PATTERNS) {
        if (rule.pattern.test(line)) {
          findings.push(finding("sensitive-line", rule.severity, `Added ${rule.title}`, `${pathName}: ${trimEvidence(line)}`, recommendationFor(rule.title)));
        }
      }
    }
  }

  if (sourceFiles.length > 0 && testFiles.length === 0) {
    findings.push(finding("missing-tests", "high", "Source changed without tests", `${sourceFiles.length} non-test file(s) changed and no test files changed.`, "Run existing tests and add a focused regression test for the behavior change."));
  } else if (sourceFiles.length > 0 && testFiles.length > 0) {
    findings.push(finding("test-signal", "low", "Tests changed with source", `${testFiles.length} test file(s) changed alongside implementation files.`, "Review whether the assertions cover the risky behavior, not only happy paths."));
  }

  if (touchedExtensions.has("sql") || files.some((file) => /migration/i.test(normalizePath(file)))) {
    findings.push(finding("data-change", "high", "Data shape change", "The patch touches SQL or migration-like files.", "Verify rollback behavior and compatibility with existing data."));
  }

  if (files.some((file) => file.addedLines.some((line) => /\b(TODO|FIXME|HACK)\b/i.test(line)))) {
    findings.push(finding("unfinished-marker", "medium", "Unfinished marker added", "The diff adds TODO/FIXME/HACK markers.", "Decide whether the marker is acceptable before treating the patch as complete."));
  }

  score = Math.min(
    100,
    findings.reduce((sum, item) => sum + SCORE_BY_SEVERITY[item.severity], 0)
  );

  const level = score >= 75 ? "critical" : score >= 50 ? "high" : score >= 25 ? "medium" : "low";

  return {
    score,
    level,
    summary: buildSummary(score, level, totals, findings),
    totals,
    files: files.map((file) => ({
      path: normalizePath(file),
      additions: file.additions,
      deletions: file.deletions,
      isTest: isTestPath(normalizePath(file))
    })),
    findings: dedupeFindings(findings),
    checklist: buildChecklist(level, findings)
  };
}

function finding(id, severity, title, detail, recommendation) {
  return { id, severity, title, detail, recommendation };
}

function trimEvidence(line) {
  const trimmed = line.trim().replace(/\s+/g, " ");
  return trimmed.length > 140 ? `${trimmed.slice(0, 137)}...` : trimmed;
}

function recommendationFor(title) {
  if (title.includes("secret") || title.includes("key")) return "Remove the secret, rotate it if real, and load values from a managed secret store.";
  if (title.includes("shell")) return "Constrain arguments, avoid shell interpolation, and add a test for unsafe input.";
  if (title.includes("HTML")) return "Prefer text rendering or sanitize with a reviewed allowlist.";
  if (title.includes("network")) return "Confirm timeout, retry, and error handling behavior.";
  return "Review the added line manually and require a targeted test if it changes behavior.";
}

function dedupeFindings(findings) {
  const seen = new Set();
  return findings.filter((item) => {
    const key = `${item.id}:${item.severity}:${item.title}:${item.detail}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function buildSummary(score, level, totals, findings) {
  const top = findings.find((item) => item.severity === "critical") || findings.find((item) => item.severity === "high");
  const reason = top ? ` Highest signal: ${top.title.toLowerCase()}.` : "";
  return `Risk is ${level} (${score}/100) across ${totals.files} file(s), ${totals.additions} additions, and ${totals.deletions} deletions.${reason}`;
}

function buildChecklist(level, findings) {
  const checklist = [
    "Confirm the patch matches one requested task and does not include opportunistic rewrites.",
    "Run the project's normal test command and record the result in the PR.",
    "Review changed files with high-risk findings before low-risk formatting or docs."
  ];

  if (["high", "critical"].includes(level)) {
    checklist.push("Require a human owner review before merge.");
  }
  if (findings.some((item) => item.id === "missing-tests")) {
    checklist.push("Add or identify a focused regression test for the changed behavior.");
  }
  if (findings.some((item) => item.title.toLowerCase().includes("secret"))) {
    checklist.push("Rotate any real credentials that appeared in the diff.");
  }
  if (findings.some((item) => item.id === "critical-path")) {
    checklist.push("Ask the maintainer for each sensitive path to approve the change.");
  }

  return checklist;
}
