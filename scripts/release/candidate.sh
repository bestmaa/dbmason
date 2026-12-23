#!/usr/bin/env bash
# Read-only checks before an explicitly requested candidate publication.
set -euo pipefail
test "$GITHUB_EVENT_NAME" = workflow_dispatch
test "$GITHUB_REPOSITORY" = bestmaa/dbmason
test "$GITHUB_REF_TYPE" = tag
version=$(node -p 'require("./package.json").version')
[[ $version =~ ^[0-9]+\.[0-9]+\.[0-9]+-rc\.[1-9][0-9]*$ ]]
test "$GITHUB_REF_NAME" = "v$version"
test "$GITHUB_REF" = "refs/tags/v$version"
test "$(git cat-file -t "$GITHUB_REF")" = tag
sha=$(git rev-parse HEAD)
test "$sha" = "$(git rev-parse "$GITHUB_REF^{commit}")"
git merge-base --is-ancestor "$sha" origin/main
remote=$(gh api "repos/$GITHUB_REPOSITORY/git/ref/tags/v$version" --jq '.object|select(.type=="tag")|.sha')
test "$remote" = "$(git rev-parse "$GITHUB_REF")"
for flow in ci.yml codeql.yml; do
  outcome=$(gh api "repos/$GITHUB_REPOSITORY/actions/workflows/$flow/runs?head_sha=$sha&event=push&branch=main&per_page=1" \
    --jq '.workflow_runs[0] | select(.status=="completed" and .conclusion=="success") | .head_sha')
  test "$outcome" = "$sha"
done
python3 scripts/release/source.py
git diff --check HEAD^ HEAD
test -z "$(git status --porcelain --untracked-files=all)"
echo "Approved source checks passed for $GITHUB_REF_NAME at $sha"
