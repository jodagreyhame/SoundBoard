import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { checkArtifactPolicy, checkWorkflowText } from "./check-artifact-policy.mjs";

const root = fileURLToPath(new URL("../..", import.meta.url));

test("no workflow in this repository stores an artifact", () => {
  assert.deepEqual(checkArtifactPolicy(root), []);
});

test("planted storage steps are refused", () => {
  for (const action of ["actions/upload-artifact", "actions/download-artifact", "actions/upload-pages-artifact"]) {
    assert.match(checkWorkflowText("x.yml", `steps:\n  - uses: ${action}@v4\n`).join(), /stores an artifact/, action);
  }
  const scan = "steps:\n  - uses: gitleaks/gitleaks-action@v3\n";
  assert.match(checkWorkflowText("x.yml", scan).join(), /uploads its report/);
  assert.deepEqual(checkWorkflowText("x.yml", `${scan}    env:\n      GITLEAKS_ENABLE_UPLOAD_ARTIFACT: "false"\n`), []);
});
