#!/usr/bin/env node
// Refuses workflow and composite action steps that store files in GitHub artifact storage.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const uses = (action) => new RegExp(`^\\s*(?:-\\s*)?uses:\\s*["']?${action}@`, "i");
const STORAGE = uses("actions\\/(?:upload-artifact|download-artifact|upload-pages-artifact)");
// gitleaks-action uploads its report unless this is set.
const GITLEAKS = uses("gitleaks\\/gitleaks-action");
const GITLEAKS_OFF = /^\s*GITLEAKS_ENABLE_UPLOAD_ARTIFACT:\s*["']?false["']?\s*$/;

export function checkWorkflowText(label, text) {
  const lines = text.split(/\r?\n/);
  const problems = lines.flatMap((line, index) =>
    STORAGE.test(line) ? [`${label}:${index + 1}: stores an artifact. Fix: remove the step, or print the file to the job log`] : [],
  );
  const scans = lines.filter((line) => GITLEAKS.test(line)).length;
  if (scans > lines.filter((line) => GITLEAKS_OFF.test(line)).length) {
    problems.push(`${label}: gitleaks-action uploads its report. Fix: set GITLEAKS_ENABLE_UPLOAD_ARTIFACT: "false" in that step`);
  }
  return problems;
}

export function checkArtifactPolicy(root = ".") {
  const github = join(root, ".github");
  const files = existsSync(github)
    ? readdirSync(github, { recursive: true })
        .map((file) => file.replaceAll("\\", "/"))
        .filter((file) => /^(workflows|actions)\/.*\.ya?ml$/.test(file))
        .sort()
    : [];
  if (!files.length) return ["No workflow files found. Fix: run from the repository root"];
  return files.flatMap((file) => checkWorkflowText(`.github/${file}`, readFileSync(join(github, file), "utf8")));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const problems = checkArtifactPolicy(process.argv[2] ?? ".");
  problems.forEach((problem) => console.error(problem));
  console.log(`artifact policy: ${problems.length ? "failed" : "passed"}`);
  if (problems.length) process.exitCode = 1;
}
