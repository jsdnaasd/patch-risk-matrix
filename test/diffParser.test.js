import test from "node:test";
import assert from "node:assert/strict";
import { parseUnifiedDiff } from "../src/diffParser.js";

test("parses files and line counts from a unified diff", () => {
  const parsed = parseUnifiedDiff(`diff --git a/src/a.js b/src/a.js
index 111..222 100644
--- a/src/a.js
+++ b/src/a.js
@@ -1,2 +1,3 @@
 const a = 1;
-const b = 2;
+const b = 3;
+const c = 4;
`);

  assert.equal(parsed.totals.files, 1);
  assert.equal(parsed.totals.additions, 2);
  assert.equal(parsed.totals.deletions, 1);
  assert.equal(parsed.files[0].newPath, "src/a.js");
  assert.deepEqual(parsed.files[0].addedLines, ["const b = 3;", "const c = 4;"]);
});
