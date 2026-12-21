#!/usr/bin/env bash
# Keep downloaded sources and throwaway build keys outside the repo.
set -euo pipefail
cd "$(dirname "$0")"
here=$PWD
out=$here/target/amm
case "${1:-}" in
  '') ;;
  --four-way) out=$out/four-way ;;
  *) echo "usage: $0 [--four-way]" >&2; exit 2 ;;
esac
mkdir -p "$out"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
rev=f8f0eee584b57490a6821973b0a8f91bdc2fa01c # rattlec v0.4.0

(
  unset CARGO_TARGET_DIR
  cd "$work"
  curl -fsSL --retry 2 --max-time 90 "https://codeload.github.com/RattleSolana/rattlec/tar.gz/$rev" -o src.tgz
  echo '982d9e23d78b6758e3ca8739908817db8b6b6b708983bdcc86ea68c7271df29c  src.tgz' | shasum -a 256 -c -
  tar -xzf src.tgz
  cd "rattlec-$rev"
  cargo build --locked --bin rattlec
  build_sbf() {
    cargo build-sbf --tools-version v1.56 --arch v3 --manifest-path "benchmarks/programs/$1/amm/Cargo.toml" "${@:3}" -- --locked
    cp "benchmarks/programs/target/deploy/${1}_amm.so" "$out/$2.so"
  }
  if [[ ${1:-} != --four-way ]]; then
    build_sbf anchor anchor
    build_sbf pinocchio pinocchio
    target/debug/rattlec build examples/amm.rt -o "$out/rattle.so"
  fi

  patch -p1 < "$here/anchor-pinocchio.patch"
  patch -p1 < "$here/anchor-rattle.patch"
  if [[ ${1:-} == --four-way ]]; then
    # Rootbit does not emit the sample's two swap logs. Remove only those calls, after patching.
    for file in examples/amm.rt benchmarks/programs/{anchor,pinocchio}/amm/src/lib.rs; do
      sed -E '/^[[:space:]]*(msg!|sol_log_64|log|log_64|log_u64)\(/d' "$file" > "$work/quiet"
      mv "$work/quiet" "$file"
    done
    build_sbf anchor anchor --features no-log-ix-name
    rootbit=ac9dcdf0facb841a473feef3faf90034e85771ff # v3.5 candidate from Rootbit PR #5
    git clone --quiet --filter=blob:none --no-checkout https://github.com/SrMessiSOL/rootbit.git rootbit
    git -C rootbit sparse-checkout set --no-cone '/rootbit.py' '/rb/'
    git -C rootbit checkout --quiet --detach "$rootbit"
    cp "$here/anchor-rootbit.root" .
    "${PYTHON:-python3}" -Es rootbit/rootbit.py build anchor-rootbit.root -o "$out/anchor-rootbit.so"
  fi
  build_sbf pinocchio anchor-pinocchio
  target/debug/rattlec build examples/amm.rt -o "$out/anchor-rattle.so"
) >&2

compare() {
  cargo run --quiet --locked -- "$1" "$out/$2.so" "$out/$3.so"
}

echo '## Draft · Local AMM replay'
echo
if [[ ${1:-} == --four-way ]]; then
  echo 'Anchor client, virtual reserves, successful swap logging disabled. Each port starts from the same pool.'
  echo 'Rootbit v3.5 candidate (ac9dcdf), default build.'
  for port in pinocchio rattle rootbit; do
    echo
    echo "### Anchor → $port"
    echo
    DRAFT_REPLAY_CSV="$out/$port.csv" compare anchor anchor "anchor-$port"
  done
  exit 0
fi
# Require a real mismatch on the old client's swap. Infrastructure failures cannot pass this check.
for rewrite in rattle pinocchio; do
  report="$out/incompatible-$rewrite.md"
  if compare anchor anchor "$rewrite" > "$report" 2>"$report.log"; then
    echo "Unexpected match with the stock $rewrite program" >&2
    exit 1
  fi
  grep -Fq 'candidate returned custom error 1 on exact minimum' "$report" || {
    cat "$report" "$report.log" >&2
    exit 1
  }
done
echo 'Both stock rewrites rejected the Anchor instruction for 995. The two Anchor migrations below preserve its interface.'
echo
echo '### Pinocchio → Rattle'
echo
compare pinocchio pinocchio rattle
echo '### Anchor → Pinocchio'
echo
compare anchor anchor anchor-pinocchio
echo '### Anchor → Rattle'
echo
compare anchor anchor anchor-rattle
