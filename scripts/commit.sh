#!/usr/bin/env bash
set -euo pipefail

# Run Commitizen to create the message
pnpm exec cz --hook

# If user cancelled, bail
if [ ! -s .git/COMMIT_EDITMSG ]; then
  echo "Commit aborted."
  exit 1
fi

# Mark that this commit is coming from CZ so hooks allow it
export COMMIT_BY_CZ=1

# Commit with the generated message (no editor)
git commit -F .git/COMMIT_EDITMSG
