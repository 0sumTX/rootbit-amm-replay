#!/usr/bin/env bash
# Exercise the handoff using the same original AMM the workflow just compiled.
set -euo pipefail
cd "$(dirname "$0")"
export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-$PWD/target}"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cp "$1"/original.{root,so} "$work/"
sed 's/reserve_in + amount/reserve_in + net/g' "$work/original.root" > "$work/candidate.root"
bash build-rootbit.sh "$work/candidate.root"
cd "$work"
if DRAFT_SAMPLE_DIR="$work" node "$OLDPWD/challenge.mjs" original.so candidate.so kit > failure.md; then
  echo "The swap paid out correctly but the pool lost the fee" >&2
  exit 1
fi
grep -Fq 'Expected: success, X 501000, Y 499005' kit/CHALLENGE.md
grep -Fq 'Observed: success, X 500997, Y 499005' kit/CHALLENGE.md
grep -Fq 'input 1000, minimum 995' kit/CHALLENGE.md
test ! -e kit/candidate.sha256
cmp candidate.root kit/candidate.root
if node kit/challenge.mjs candidate.so original.so wrong-base 2> wrong-base.log; then exit 1; fi
grep -Fq 'Use the original build' wrong-base.log
ln -s kit unpacked
node unpacked/challenge.mjs original.so original.so fixed > passed.md
grep -Fq 'Challenge passed locally' fixed/report.md
test "$(wc -l < fixed/swaps.csv)" -eq 101
test ! -f fixed/CHALLENGE.md
test "$(cat fixed/candidate.sha256)" = "$(sha256sum original.so | cut -d' ' -f1)"
