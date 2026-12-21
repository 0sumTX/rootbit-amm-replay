#!/usr/bin/env bash
# Build the sample sources with the same compiler in CI and the downloaded kit.
set -euo pipefail
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
rev=ac9dcdf0facb841a473feef3faf90034e85771ff
git clone --quiet --filter=blob:none --no-checkout https://github.com/SrMessiSOL/rootbit.git "$work/rootbit"
git -C "$work/rootbit" sparse-checkout set --no-cone '/rootbit.py' '/rb/'
git -C "$work/rootbit" checkout --quiet --detach "$rev"
for source in "$@"; do
  [[ "$source" == *.root ]] || exit 2
  "${PYTHON:-python3}" -Es "$work/rootbit/rootbit.py" build "$source" -o "${source%.root}.so"
done
