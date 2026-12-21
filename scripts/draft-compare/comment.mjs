import { upsertPrComment } from "../../actions/draft-preview/lib.mjs";

const marker = "<!-- 0tx-draft-compare -->";
const { GITHUB_SERVER_URL, GITHUB_REPOSITORY: repo, GITHUB_RUN_ID, GH_TOKEN: token,
  PR_NUMBER: prNumber, HEAD_SHA, RESULT, ARTIFACT_ID, CANDIDATE_SHA256,
  PREVIEW_OUTCOME, PREVIEW_URL, PREVIEW_SHA256, PREVIEW_EXPIRES } = process.env;
const run = `${GITHUB_SERVER_URL}/${repo}/actions/runs/${GITHUB_RUN_ID}`;
const status = new Map([
  ["matched", "All seven controls and 100 swaps matched."],
  ["mismatch", "Behavior changed. Open CHALLENGE.md for the first mismatch, fix the candidate and push again."],
  ["advisory", "Behavior matched. CHALLENGE.md has an optional compute target."],
]);
// The write-enabled job receives strings from the PR job. Never render arbitrary Markdown.
const preview = [];
if (RESULT === "matched" || RESULT === "advisory") {
  if (PREVIEW_OUTCOME === "failure") preview.push("Preview failed. Check the run logs.");
  if (PREVIEW_OUTCOME === "success") {
    if (/^[a-f0-9]{64}$/.test(CANDIDATE_SHA256) && CANDIDATE_SHA256 === PREVIEW_SHA256 &&
        /^https:\/\/0tx\.io\/draft\/p\/[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(PREVIEW_URL)) {
      const expiry = Date.parse(PREVIEW_EXPIRES);
      preview.push(`[Open devnet preview](${PREVIEW_URL}) · SHA-256 \`${CANDIDATE_SHA256.slice(0, 12)}\`` +
        (Number.isFinite(expiry) ? ` · expires ${new Date(expiry).toUTCString()}` : ""));
    } else {
      preview.push("Could not verify the preview link or build hash. Check the run logs.");
    }
  }
}
const body = [
  marker,
  `### Draft Compare · AMM · \`${HEAD_SHA.slice(0, 8)}\``,
  status.get(RESULT) ?? "Replay incomplete. Check the build and runner logs.",
  ...preview.map(line => "\n" + line),
  "",
  `[View run](${run})` + (/^\d+$/.test(ARTIFACT_ID) ? ` · [Download replay](${run}/artifacts/${ARTIFACT_ID})` : ""),
].join("\n");
const saved = await upsertPrComment({ repo, prNumber, token, body, marker, author: "github-actions[bot]" });
if (!saved.ok) console.warn("Could not update comparison comment", saved.reason);
