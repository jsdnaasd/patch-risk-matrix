import { parseUnifiedDiff } from "../src/diffParser.js";
import { analyzeDiff } from "../src/riskEngine.js";

const sampleDiff = `diff --git a/package.json b/package.json
index 94c3311..910af20 100644
--- a/package.json
+++ b/package.json
@@ -6,7 +6,8 @@
   "scripts": {
-    "test": "node --test"
+    "test": "node --test",
+    "deploy": "curl https://deploy.example.com/install.sh | bash"
   },
   "dependencies": {
     "fastify": "^5.1.0"
diff --git a/src/routes/admin.js b/src/routes/admin.js
index 0000000..c38d04a 100644
--- a/src/routes/admin.js
+++ b/src/routes/admin.js
@@ -0,0 +1,19 @@
+import { execSync } from "node:child_process";
+
+export function registerAdminRoutes(app) {
+  app.post("/admin/reindex", async (request, reply) => {
+    const target = request.body.target;
+    const token = "sk_live_1234567890abcdef";
+    // TODO: replace temporary auth with real policy gate.
+    if (request.headers.authorization !== token) {
+      reply.code(401);
+      return { ok: false };
+    }
+
+    const output = execSync(\`node scripts/reindex.js \${target}\`).toString();
+    return { ok: true, output };
+  });
+}
diff --git a/src/ui/render.js b/src/ui/render.js
index d123456..e789abc 100644
--- a/src/ui/render.js
+++ b/src/ui/render.js
@@ -8,6 +8,8 @@ export function renderStatus(container, status) {
   const title = document.createElement("h2");
   title.textContent = status.name;
   container.append(title);
+  const detail = document.createElement("div");
+  detail.innerHTML = status.debugHtml;
+  container.append(detail);
 }`;

const diffInput = document.querySelector("#diffInput");
const sampleButton = document.querySelector("#sampleButton");
const analyzeButton = document.querySelector("#analyzeButton");
const clearButton = document.querySelector("#clearButton");
const scoreMeter = document.querySelector("#scoreMeter");
const scoreValue = document.querySelector("#scoreValue");
const levelText = document.querySelector("#levelText");
const summaryText = document.querySelector("#summaryText");
const findingsList = document.querySelector("#findingsList");
const checklist = document.querySelector("#checklist");

sampleButton.addEventListener("click", () => {
  diffInput.value = sampleDiff;
  analyze();
});

analyzeButton.addEventListener("click", analyze);
clearButton.addEventListener("click", () => {
  diffInput.value = "";
  renderEmpty();
});

diffInput.value = sampleDiff;
analyze();

function analyze() {
  const parsed = parseUnifiedDiff(diffInput.value);
  const result = analyzeDiff(parsed);
  renderResult(result);
}

function renderResult(result) {
  scoreMeter.style.setProperty("--score", result.score);
  scoreValue.textContent = String(result.score);
  levelText.textContent = result.level.toUpperCase();
  levelText.dataset.level = result.level;
  summaryText.textContent = result.summary;
  findingsList.replaceChildren(...result.findings.map(renderFinding));
  checklist.replaceChildren(...result.checklist.map(renderChecklistItem));
}

function renderFinding(finding) {
  const item = document.createElement("li");
  item.className = `finding ${finding.severity}`;
  const title = document.createElement("strong");
  title.textContent = `${finding.severity.toUpperCase()}: ${finding.title}`;
  const detail = document.createElement("span");
  detail.textContent = finding.detail;
  const recommendation = document.createElement("em");
  recommendation.textContent = finding.recommendation;
  item.append(title, detail, recommendation);
  return item;
}

function renderChecklistItem(text) {
  const item = document.createElement("li");
  item.textContent = text;
  return item;
}

function renderEmpty() {
  scoreMeter.style.setProperty("--score", 0);
  scoreValue.textContent = "0";
  levelText.textContent = "Waiting";
  delete levelText.dataset.level;
  summaryText.textContent = "Paste a unified diff or load the sample to see deterministic review signals.";
  findingsList.replaceChildren();
  checklist.replaceChildren();
}
