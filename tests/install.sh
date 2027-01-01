#!/bin/bash
# Installs into temporary home folders, one of them with a space and a quote in its name.
# Needs a built page in dist. Works on Linux and macOS.
set -euo pipefail
cd "$(dirname "$0")/.."
here=$PWD
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

checks=0
check() {
  local what=$1
  shift
  if "$@"; then checks=$((checks + 1)); else echo "FAILED: $what" >&2; exit 1; fi
}
contains() { grep -qF -- "$2" <<< "$1"; }

# Programs the script calls are replaced by ones that only write down what they were asked.
tools="$work/tools"
mkdir -p "$tools"
stub() { printf '#!/bin/bash\n%s\n' "$2" > "$tools/$1"; chmod +x "$tools/$1"; }
stub google-chrome 'printf "%s\n" "$@" > "$CALLED"'
stub open 'printf "%s\n" "$@" > "$CALLED"'
export CALLED="$work/called"

# Run the way the guide says: piped into the shell that comes with the system, on macOS a very old one.
run() { HOME=$1 XDG_DATA_HOME='' PATH="$tools:$PATH" /bin/bash -s -- "${@:2}" < "$here/install.sh" 2>&1; }

for name in plain "it's a home"; do
  home="$work/$name"
  mkdir -p "$home"
  if [ "$(uname)" = Darwin ]; then
    page="$home/Library/Application Support/nguitar-notes/nguitar-notes.html"
    starter="$home/Applications/nguitar notes.app/Contents/MacOS/start"
  else
    page="$home/.local/share/nguitar-notes/nguitar-notes.html"
    starter="$home/.local/share/nguitar-notes/start"
  fi

  check "$name: installs" contains "$(run "$home" "$here/dist")" 'Installed.'
  check "$name: the page is there" cmp -s dist/nguitar-notes.html "$page"
  : > "$CALLED"
  PATH="$tools:$PATH" "$starter"
  address=$(grep -- --app= "$CALLED")
  check "$name: the starter opens the page" [ "$address" = "--app=file://$(sed 's/ /%20/g' <<< "$page")" ]
  check "$name: always in the same Chrome profile" grep -qx -- '--profile-directory=Default' "$CALLED"
  if [ "$(uname)" = Darwin ]; then
    check "$name: the app is well formed" plutil -lint -s "$home/Applications/nguitar notes.app/Contents/Info.plist"
    check "$name: the app has its icon" [ -s "$home/Applications/nguitar notes.app/Contents/Resources/icon.icns" ]
  elif command -v desktop-file-validate > /dev/null; then
    check "$name: the launcher is well formed" desktop-file-validate "$home/.local/share/applications/nguitar-notes.desktop"
  fi
done

# updating
newer="$work/newer"
cp -R dist "$newer"
echo '<!-- newer -->' >> "$newer/nguitar-notes.html"
files_before=$(find "$home" -type f | sort)
run "$home" "$newer" > /dev/null
check 'an update replaces the page' cmp -s "$newer/nguitar-notes.html" "$page"
check 'an update leaves no other files behind' [ "$files_before" = "$(find "$home" -type f | sort)" ]

# a full disk
stub cp '/bin/cp "$@"; case "${@: -1}" in *.new) exit 1 ;; esac'
out=$(run "$home" "$here/dist" || true)
check 'a full disk is reported' contains "$out" 'not enough space'
check 'a full disk leaves the installed page' cmp -s "$newer/nguitar-notes.html" "$page"
check 'a full disk leaves no half files' [ "$files_before" = "$(find "$home" -type f | sort)" ]
rm "$tools/cp"

# a download that fails, and one that brings something else
stub curl 'exit 22'
out=$(run "$home" || true)
check 'a failed download is reported' contains "$out" 'The download did not work'
check 'a failed download leaves the installed page' cmp -s "$newer/nguitar-notes.html" "$page"
stub curl 'while [ "$1" != -o ]; do shift; done; echo "<title>Sign in to the network</title>" > "$2"'
out=$(run "$home" || true)
check 'another page than ours is refused' contains "$out" 'is not nguitar notes'
check 'another page leaves the installed page' cmp -s "$newer/nguitar-notes.html" "$page"

# a download that works
stub curl "while [ \"\$1\" != -o ]; do address=\$1; shift; done; cp \"$here/dist/\${address##*/}\" \"\$2\""
run "$home" > /dev/null
check 'without a folder it installs the download' cmp -s dist/nguitar-notes.html "$page"

# no Chrome; on macOS it is an app folder that a test cannot hide
if [ "$(uname)" != Darwin ]; then
  bare="$work/bare"
  mkdir -p "$bare" "$work/nobody"
  for tool in bash uname mktemp rm cp mv mkdir basename grep sed cat chmod; do ln -s "$(command -v "$tool")" "$bare/$tool"; done
  out=$(HOME="$work/nobody" PATH="$bare" "$bare/bash" install.sh dist 2>&1 || true)
  check 'without Chrome it says what to do' contains "$out" 'https://www.google.com/chrome'
  check 'without Chrome nothing is installed' [ -z "$(ls -A "$work/nobody")" ]
fi

echo "Installing works: $checks checks passed on $(uname)."
