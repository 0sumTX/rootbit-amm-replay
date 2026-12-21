import assert from "node:assert/strict";
import test from "node:test";
import { focus, meetsGoal } from "./challenge.mjs";

test("a faster mean cannot hide the swaps tied for the biggest CU regression", () => {
  const goal = focus([[180, 188], [180, 150], [180, 188], [180, 182]]);
  assert.deepEqual(goal, { swaps: [1, 3], originalCU: 360, maxTotalCU: 708 });
  assert.equal(meetsGoal(goal, [[180, 179], [180, 150], [180, 180], [180, 182]]), true);
  assert.equal(meetsGoal(goal, [[180, 179], [180, 150], [180, 181], [180, 182]]), false);
  assert.equal(meetsGoal(goal, [[180, 179], [180, 180], [180, 179], [180, 182]]), false);
});

test("ties and improvements alone do not generate a challenge", () => {
  assert.equal(focus([[100, 100], [100, 99]]), null);
});

test("the PR comment links only a successful preview of the replayed bytes", async (t) => {
  const url = "https://0tx.io/draft/p/FCuEXpfr8X3b4RukatCvYejbzgVGbKxFzwvV3rkRfAXy";
  const digest = "a".repeat(64);
  const env = {
    GH_TOKEN: "mock", PR_NUMBER: "7", GITHUB_REPOSITORY: "demo/amm", GITHUB_RUN_ID: "25",
    GITHUB_SERVER_URL: "https://github.com", HEAD_SHA: "b".repeat(40), ARTIFACT_ID: "32",
    CANDIDATE_SHA256: digest, PREVIEW_SHA256: digest, PREVIEW_URL: url, PREVIEW_OUTCOME: "success",
    RESULT: "matched", PREVIEW_EXPIRES: "2035-01-01T00:00:00.000Z",
  };
  let message;
  t.mock.method(globalThis, "fetch", async (_, request) => {
    if (!request.method) return Response.json([]);
    message = JSON.parse(request.body).body;
    return Response.json({ id: 4 });
  });
  let iteration = 0;
  const render = async (changes = {}) => {
    const saved = process.env;
    try {
      process.env = { ...env, ...changes };
      await import(`./comment.mjs?run=${iteration++}`);
      return message;
    } finally {
      process.env = saved;
    }
  };
  assert.ok((await render()).includes(url));
  assert.match(await render({ RESULT: "advisory" }), /Open devnet preview/);
  assert.doesNotMatch(await render({ RESULT: "mismatch" }), /Open devnet preview/);
  assert.doesNotMatch(await render({ PREVIEW_OUTCOME: "skipped" }), /Open devnet preview/);
  assert.match(await render({ PREVIEW_OUTCOME: "failure" }), /Preview failed/);
  assert.doesNotMatch(await render({ PREVIEW_SHA256: "b".repeat(64) }), /Open devnet preview/);
  assert.doesNotMatch(await render({ PREVIEW_URL: url + ")[spoof](https://example.org" }), /spoof|Open devnet preview/);
});
