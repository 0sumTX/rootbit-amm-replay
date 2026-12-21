import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const sum = (rows, column) => rows.reduce((total, row) => total + row[column], 0);

// Keep every tie for the largest loss, even when the candidate wins on average.
export function focus(rows) {
  const gap = Math.max(...rows.map(([base, next]) => next - base));
  if (gap <= 0) return null;
  const swaps = rows.flatMap(([base, next], i) => next - base === gap ? [i + 1] : []);
  return {
    swaps,
    originalCU: sum(swaps.map(n => rows[n - 1]), 0),
    maxTotalCU: sum(rows, 1),
  };
}

export function meetsGoal(goal, rows) {
  return sum(goal.swaps.map(n => rows[n - 1]), 1) < goal.originalCU &&
    sum(rows, 1) <= goal.maxTotalCU;
}

function targetText(goal, rows, trades, reserve) {
  const selected = goal.swaps.map(n => rows[n - 1]);
  const first = goal.swaps[0];
  const [, direction, amount, min, x, y] = trades[first - 1];
  const [beforeX, beforeY] = first === 1 ? [reserve, reserve] : trades[first - 2].slice(4, 6);
  return [
    "### Compute challenge open",
    "",
    `Target swaps · ${selected.length === rows.length ? "all 100" : goal.swaps.join(", ")}. This build used ${sum(selected, 1)} CU across them.`,
    `Use fewer than ${goal.originalCU} CU in total on these swaps. Keep the 100-swap mean at or below ${(goal.maxTotalCU / 100).toFixed(2)} CU.`,
    "",
    `Swap ${first} starts at X ${beforeX}, Y ${beforeY}. Send ${amount} ${direction === "x_to_y" ? "X to Y" : "Y to X"} with minimum ${min}.`,
    `Expect X ${x}, Y ${y}. Original ${selected[0][0]} CU, candidate ${selected[0][1]} CU.`,
  ].join("\n");
}

function run([original, candidate, output, ...extra]) {
  assert(original && candidate && output && !extra.length,
    "Usage: node challenge.mjs ORIGINAL.so CANDIDATE.so NEW_DIRECTORY");
  const here = import.meta.dirname;
  const dir = resolve(output);
  const pin = join(here, "goal.json");
  const fixed = existsSync(pin) ? JSON.parse(readFileSync(pin, "utf8")) : null;
  const reserve = fixed?.reserve ?? Number(process.env.DRAFT_REPLAY_RESERVE ?? 500000);
  assert(Number.isSafeInteger(reserve) && reserve >= 500000 && reserve <= 5e12, "Invalid starting reserve");
  const originalHash = createHash("sha256").update(readFileSync(original)).digest("hex");
  if (fixed) assert.equal(originalHash, fixed.originalHash, "Use the original build from this challenge");
  const { DRAFT_BASE_SHA: base, DRAFT_HEAD_SHA: head } = process.env;
  const revisions = base && head && [base, head].every(s => /^[0-9a-f]{40}$/.test(s))
    ? `\n\nReference \`${base}\` · Head \`${head}\`` : "";
  mkdirSync(dir);
  const result = spawnSync("cargo", [
    "run", "--quiet", "--locked", "--manifest-path", join(here, "Cargo.toml"),
    "--", "anchor", original, candidate,
  ], {
    env: { ...process.env, DRAFT_COMPARE_DIR: dir, DRAFT_REPLAY_RESERVE: String(reserve) },
    encoding: "utf8", stdio: ["ignore", "pipe", "inherit"],
  });
  if (result.error) throw result.error;
  const failed = result.status !== 0;
  const mismatch = existsSync(join(dir, "mismatch.md"));
  const csv = join(dir, "swaps.csv");
  const trades = failed ? [] : readFileSync(csv, "utf8").trim().split("\n").slice(1).map(line => line.split(","));
  const rows = trades.map(trade => trade.slice(6).map(Number));
  if (!failed) assert(rows.length === 100 && rows.every(r => r.length === 2 && r.every(Number.isSafeInteger)));
  const goal = fixed ? fixed.goal : failed ? null : focus(rows);
  const open = goal && !failed && !meetsGoal(goal, rows);
  let summary = `## Draft Compare · Anchor AMM\n\n${reserve} raw units per side · seed 42 · LiteSVM${revisions}\n\n${result.stdout.trim()}`;
  if (failed && !mismatch) summary += "\n\nReplay incomplete. Check the build and runner logs.";
  else if (open) summary += "\n\n" + targetText(goal, rows, trades, reserve);
  else if (fixed && !failed) summary += "\n\nChallenge passed locally. Submit the candidate commit for independent replay.";
  if (mismatch || open) {
    const sample = process.env.DRAFT_SAMPLE_DIR || (fixed && existsSync(join(here, "original.root")) && here);
    if (sample) {
      for (const file of ["original.root", "candidate.root"]) copyFileSync(join(sample, file), join(dir, file));
      copyFileSync(join(here, "build-rootbit.sh"), join(dir, "build-rootbit.sh"));
    }
    const brief = [
      "# 0tx · " + (mismatch ? "Restore the original swap behavior" : "Reduce compute without changing behavior"),
      "",
      "Use the same client, fixture and original binary. Change only the proposed implementation.",
      "Match the seven controls, including refusals, and the complete pool state on all 100 swaps.",
      "",
      sample ? "Edit `candidate.root`. Run these commands from this folder with Git, Python 3.11+, Rust and Node 22+."
        : "From the unpacked folder, run this with Node 22+, Rust and the two locally built program files.",
      "Use a fresh output directory each time. The kit contains no binaries or credentials.",
      "",
      "```sh",
      ...(sample ? ["bash build-rootbit.sh original.root candidate.root", "node challenge.mjs original.so candidate.so new-results"]
        : ["node challenge.mjs /path/to/original.so /path/to/candidate.so new-results"]),
      "```",
      "",
      "Return the candidate commit, build command and new report.md. The maintainer reruns the original check.",
      "",
      summary,
    ].join("\n");
    mkdirSync(join(dir, "src"));
    for (const file of ["Cargo.toml", "Cargo.lock", "src/main.rs", "challenge.mjs"]) {
      copyFileSync(join(here, file), join(dir, file));
    }
    writeFileSync(join(dir, "goal.json"), JSON.stringify({ originalHash, reserve, goal }, null, 2) + "\n");
    writeFileSync(join(dir, "CHALLENGE.md"), brief + "\n");
    summary += "\n\n" + (mismatch ? "Fix the first mismatch." : "Compute optimization is optional for the PR.") +
      " See `CHALLENGE.md` in the replay artifact.";
  }
  writeFileSync(join(dir, "report.md"), summary + "\n");
  console.log(summary);
  if (failed || (fixed && open)) process.exitCode = 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) run(process.argv.slice(2));
