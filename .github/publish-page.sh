#!/bin/bash
# Puts the built page on the branch "published", where editors that are already installed find it:
# "Update to the latest version" in the File menu reads it from there, because a page may not read
# the files of a release. The branch only ever holds that one file.
#
#   publish-page.sh v1.2.0
set -euo pipefail

blob=$(git hash-object -w dist/nguitar-notes.html)
tree=$(printf '100644 blob %s\tnguitar-notes.html\n' "$blob" | git mktree)
commit=$(git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' commit-tree "$tree" -m "nguitar notes $1")
git push --force origin "$commit:refs/heads/published"
