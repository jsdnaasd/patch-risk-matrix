import test from "node:test";
import assert from "node:assert/strict";
import { parseUnifiedDiff } from "../src/diffParser.js";
import { analyzeDiff } from "../src/riskEngine.js";

test("flags missing tests and sensitive added lines", () => {
  const parsed = parseUnifiedDiff(`diff --git a/src/admin.js b/src/admin.js
index 111..222 100644
--- a/src/admin.js
+++ b/src/admin.js
@@ -1,2 +1,4 @@
+import { execSync } from "node:child_process";
+const token = "sk_live_1234567890abcdef";
 export const ok = true;
`);
  const result = analyzeDiff(parsed);

  assert.equal(result.level, "critical");
  assert.ok(result.findings.some((finding) => finding.title.includes("shell execution")));
  assert.ok(result.findings.some((finding) => finding.title.includes("possible committed secret")));
  assert.ok(result.findings.some((finding) => finding.id === "missing-tests"));
});

test("recognizes source plus test changes as a lower-risk signal", () => {
  const parsed = parseUnifiedDiff(`diff --git a/src/math.js b/src/math.js
index 111..222 100644
--- a/src/math.js
+++ b/src/math.js
@@ -1 +1 @@
-export const add = (a,b) => a+b;
+export const add = (a, b) => a + b;
diff --git a/test/math.test.js b/test/math.test.js
index 111..222 100644
--- a/test/math.test.js
+++ b/test/math.test.js
@@ -1 +1,2 @@
 import test from "node:test";
+test("placeholder", () => {});
`);
  const result = analyzeDiff(parsed);

  assert.ok(result.findings.some((finding) => finding.id === "test-signal"));
  assert.ok(!result.findings.some((finding) => finding.id === "missing-tests"));
});
