#!/usr/bin/env bash
# Replay with the same Rust client, without patching the working tree.
set -euo pipefail
cd "$(dirname "$0")/../.."
out="$PWD/target/amm"
anchor="$out/four-way/anchor.so"
rootbit="$out/four-way/anchor-rootbit.so"
crust="$out/crust-124.so"
shasum -a 256 -c - <<HASHES
d1915ddf8da4ecf6f66fb76537e84799469dac9ccee6139eaf0f4f7a85197eac  $anchor
d031f1c1a87e5b41a365336b13504605223bce8bf974c7f686e95996278da88c  $rootbit
c30498e7d726846a1e931466e968a7621089cec0ffe44e4b5df8890a5612f56c  $crust
HASHES

work=$(mktemp -d "$out/replay.XXXXXXXX")
echo "Replay files in $work"
cp -R Cargo.toml Cargo.lock src "$work/"
export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-$PWD/target}"
for change in results/pool-size.patch results/crust-124/one-unit.patch; do
  cp src/main.rs "$work/src/"
  patch -s -d "$work" -p1 < "$change"
  cargo build --quiet --locked --manifest-path "$work/Cargo.toml"
  if [[ $change == results/pool-size.patch ]]; then
    sizes=(500000 5000000 50000000 500000000 5000000000 50000000000 500000000000 5000000000000)
    count=100
  else
    sizes=(4294967295 4294967296)
    count=1
  fi
  for n in "${sizes[@]}"; do
    for program in "$crust" "$rootbit"; do
      # Only the first swap of each asymmetric run belongs to the boundary test.
      column=13
      if [[ $program == "$rootbit" ]]; then column=11; fi
      file="$work/$n-$(basename "$program" .so)"
      DRAFT_REPLAY_RESERVE=$n DRAFT_REPLAY_CSV="$file.csv" \
        "$CARGO_TARGET_DIR/debug/draft-compare" anchor "$anchor" "$program" > "$file.md" || {
          cat "$file.md" >&2
          exit 1
        }
      awk -F, -v y="$n" -v cu="$column" 'BEGIN {OFS=","} $2==y {print $3,$4,$5,$6,$7,$8,$9,$cu}' \
        results/crust-124/swaps.csv > "$work/expected"
      sed -n "2,$((count+1))p" "$file.csv" > "$work/actual"
      diff -u "$work/expected" "$work/actual"
    done
    echo "Y=$n matched both builds on $count swaps"
  done
done
echo "802/802 matched for both builds, including per-swap CU."
