export function toMarkdown(result) {
  const lines = [
    "# Patch Risk Matrix",
    "",
    `**Score:** ${result.score}/100`,
    `**Level:** ${result.level}`,
    "",
    result.summary,
    "",
    "## Changed Files",
    "",
    "| File | + | - | Test? |",
    "| --- | ---: | ---: | --- |",
    ...result.files.map((file) => `| ${escapePipe(file.path)} | ${file.additions} | ${file.deletions} | ${file.isTest ? "yes" : "no"} |`),
    "",
    "## Findings",
    ""
  ];

  if (result.findings.length === 0) {
    lines.push("No deterministic risk signals were found.");
  } else {
    for (const item of result.findings) {
      lines.push(`- **${item.severity.toUpperCase()} - ${item.title}:** ${item.detail}`);
      lines.push(`  Recommendation: ${item.recommendation}`);
    }
  }

  lines.push("", "## Review Checklist", "");
  for (const item of result.checklist) {
    lines.push(`- [ ] ${item}`);
  }
  lines.push("");
  return lines.join("\n");
}

export function toHtml(result) {
  const findings = result.findings
    .map((item) => `<li class="finding ${item.severity}"><strong>${escapeHtml(item.severity.toUpperCase())}: ${escapeHtml(item.title)}</strong><span>${escapeHtml(item.detail)}</span><em>${escapeHtml(item.recommendation)}</em></li>`)
    .join("");
  const files = result.files
    .map((file) => `<tr><td>${escapeHtml(file.path)}</td><td>${file.additions}</td><td>${file.deletions}</td><td>${file.isTest ? "yes" : "no"}</td></tr>`)
    .join("");
  const checklist = result.checklist.map((item) => `<li>${escapeHtml(item)}</li>`).join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Patch Risk Matrix Report</title>
  <style>
    body{font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;margin:0;background:#f7f7f4;color:#1e2524}
    main{max-width:1040px;margin:0 auto;padding:32px}
    h1{font-size:34px;margin:0 0 10px}
    .score{display:flex;gap:16px;align-items:center;margin:20px 0}
    .meter{width:160px;height:160px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(#d4472f ${result.score}%,#d8d8d0 0)}
    .meter span{background:#fff;border-radius:50%;width:112px;height:112px;display:grid;place-items:center;font-size:28px;font-weight:750}
    .panel{background:#fff;border:1px solid #deded6;border-radius:8px;padding:20px;margin:18px 0}
    table{width:100%;border-collapse:collapse}td,th{border-bottom:1px solid #e8e8e0;padding:10px;text-align:left}td:nth-child(2),td:nth-child(3),th:nth-child(2),th:nth-child(3){text-align:right}
    .finding{margin:10px 0;padding:12px;border-left:5px solid #78909c;background:#fafafa}.finding span,.finding em{display:block;margin-top:6px}.critical{border-color:#9b1c31}.high{border-color:#d4472f}.medium{border-color:#d69f28}.low{border-color:#3c7f72}
  </style>
</head>
<body>
  <main>
    <h1>Patch Risk Matrix</h1>
    <p>${escapeHtml(result.summary)}</p>
    <section class="score">
      <div class="meter"><span>${result.score}</span></div>
      <div><h2>${escapeHtml(result.level.toUpperCase())}</h2><p>${result.totals.files} files, ${result.totals.additions} additions, ${result.totals.deletions} deletions</p></div>
    </section>
    <section class="panel"><h2>Changed files</h2><table><thead><tr><th>File</th><th>+</th><th>-</th><th>Test?</th></tr></thead><tbody>${files}</tbody></table></section>
    <section class="panel"><h2>Findings</h2><ul>${findings || "<li>No deterministic risk signals were found.</li>"}</ul></section>
    <section class="panel"><h2>Review checklist</h2><ul>${checklist}</ul></section>
  </main>
</body>
</html>`;
}

function escapePipe(value) {
  return String(value).replace(/\|/g, "\\|");
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
