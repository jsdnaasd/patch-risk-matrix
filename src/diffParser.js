const FILE_HEADER = /^diff --git a\/(.+?) b\/(.+)$/;
const HUNK_HEADER = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/;

export function parseUnifiedDiff(diffText) {
  const lines = String(diffText || "").replace(/\r\n/g, "\n").split("\n");
  const files = [];
  let current = null;
  let currentHunk = null;

  for (const rawLine of lines) {
    const fileMatch = rawLine.match(FILE_HEADER);
    if (fileMatch) {
      current = {
        oldPath: fileMatch[1],
        newPath: fileMatch[2],
        additions: 0,
        deletions: 0,
        hunks: [],
        addedLines: [],
        deletedLines: [],
        headers: []
      };
      files.push(current);
      currentHunk = null;
      continue;
    }

    if (!current) continue;

    if (
      rawLine.startsWith("index ") ||
      rawLine.startsWith("new file mode") ||
      rawLine.startsWith("deleted file mode") ||
      rawLine.startsWith("similarity index") ||
      rawLine.startsWith("rename from") ||
      rawLine.startsWith("rename to")
    ) {
      current.headers.push(rawLine);
      continue;
    }

    const hunkMatch = rawLine.match(HUNK_HEADER);
    if (hunkMatch) {
      currentHunk = {
        oldStart: Number(hunkMatch[1]),
        newStart: Number(hunkMatch[2]),
        lines: []
      };
      current.hunks.push(currentHunk);
      continue;
    }

    if (!currentHunk) continue;

    currentHunk.lines.push(rawLine);
    if (rawLine.startsWith("+") && !rawLine.startsWith("+++")) {
      current.additions += 1;
      current.addedLines.push(rawLine.slice(1));
    } else if (rawLine.startsWith("-") && !rawLine.startsWith("---")) {
      current.deletions += 1;
      current.deletedLines.push(rawLine.slice(1));
    }
  }

  return {
    files,
    totals: files.reduce(
      (sum, file) => ({
        files: sum.files + 1,
        additions: sum.additions + file.additions,
        deletions: sum.deletions + file.deletions,
        hunks: sum.hunks + file.hunks.length
      }),
      { files: 0, additions: 0, deletions: 0, hunks: 0 }
    )
  };
}

export function normalizePath(file) {
  return file.newPath === "/dev/null" ? file.oldPath : file.newPath;
}

export function isTestPath(pathName) {
  return /(^|\/)(__tests__|test|tests|spec)\//i.test(pathName) || /\.(test|spec)\.[cm]?[jt]sx?$/i.test(pathName);
}

export function extensionOf(pathName) {
  const match = pathName.match(/\.([a-z0-9]+)$/i);
  return match ? match[1].toLowerCase() : "";
}
