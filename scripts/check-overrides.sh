#!/bin/sh
# Fails when a top-level `overrides` entry in package.json matches no package
# in package-lock.json, since such an override has no effect.
# Knip does not check this.
# Usage: sh scripts/check-overrides.sh [directory]
set -eu

dir=${1:-.}

# Lock keys are paths, such as "node_modules/a/node_modules/@scope/b",
# so the package name is whatever follows the last "node_modules/".
# The regex `(?<=.)@.*$` removes a version selector, as in "name@^1":
# it matches from an "@" to the end, but only when a character precedes the "@",
# which keeps the leading "@" of a scoped name.
unused=$(jq -r --slurpfile lock "$dir/package-lock.json" '
  ($lock[0].packages | keys | map(split("node_modules/") | last)) as $installed
  | .overrides // {}
  | keys[]
  | select((sub("(?<=.)@.*$"; "")) as $name | $installed | index($name) | not)
' "$dir/package.json")

if [ -n "$unused" ]; then
  echo "Unused overrides in package.json, please remove them:" >&2
  echo "$unused" >&2
  exit 1
fi
