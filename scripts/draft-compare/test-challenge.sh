#!/usr/bin/env bash
# Exercise the handoff using the same original AMM the workflow just compiled.
set -euo pipefail
cd "$(dirname "$0")"
export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-$PWD/target}"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cp "$1"/original.{root,so} "$work/"
sed 's/quote >= minimum/quote > minimum/' "$work/original.root" > "$work/candidate.root"
bash build-rootbit.sh "$work/candidate.root"
cd "$work"
if DRAFT_SAMPLE_DIR="$work" node "$OLDPWD/challenge.mjs" original.so candidate.so kit > failure.md; then
  echo "The strict minimum must fail" >&2
  exit 1
fi
grep -Fq 'candidate returned custom error 6000 on exact minimum' kit/CHALLENGE.md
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
