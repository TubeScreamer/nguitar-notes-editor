#!/bin/bash
# Installs nguitar notes for the current user on Linux or macOS. Running it again updates it.
#
#   install.sh            takes the latest release from GitHub
#   install.sh <folder>   takes the page and the icon from a folder, such as dist
#
# On a Mac the app goes to /Applications, or to the folder named in NGUITAR_NOTES_APPS.
#
# Songs are kept by Chrome and in your own session files. This script never touches them.
set -euo pipefail

readonly LATEST='https://github.com/TubeScreamer/nguitar-notes-editor/releases/latest/download'
readonly PAGE='nguitar-notes.html'
readonly ICON='nguitar-notes.png'
readonly APP='nguitar notes.app'

fail() {
  echo "$1" >&2
  exit 1
}

find_chrome() {
  if [ "$(uname)" = Darwin ]; then
    for app in '/Applications/Google Chrome.app' "$HOME/Applications/Google Chrome.app"; do
      if [ -d "$app" ]; then echo "$app"; return; fi
    done
  else
    command -v google-chrome || command -v google-chrome-stable || true
  fi
}

# The address Chrome opens. These characters have a meaning of their own in an address.
address_of() {
  printf 'file://%s' "$1" | sed -e 's/%/%25/g' -e 's/ /%20/g' -e 's/#/%23/g' -e 's/?/%3F/g'
}

# Puts the page and the icon into a temporary folder first, so that a failed download changes nothing.
fetch() {
  local from=$1 to=$2 file
  for file in "$PAGE" "$ICON"; do
    if [ -n "$from" ]; then
      cp "$from/$file" "$to/$file" || fail "Not installed. $from/$file is missing."
    else
      curl -fsSL "$LATEST/$file" -o "$to/$file" || fail 'Not installed. The download did not work. Check the internet connection and try again.'
    fi
  done
  grep -q '<title>nguitar notes</title>' "$to/$PAGE" || fail 'Not installed. The downloaded page is not nguitar notes.'
}

install_on_linux() {
  local files=$1 chrome=$2
  local data="${XDG_DATA_HOME:-$HOME/.local/share}"
  local folder="$data/nguitar-notes"
  mkdir -p "$folder" "$data/applications"
  put "$files/$PAGE" "$folder"
  put "$files/$ICON" "$folder"
  # songs are kept per Chrome profile, so the editor always opens in the same one
  write_starter "$folder/start" "exec '$(quote "$chrome")' --profile-directory=Default '$(quote "$(address_of "$folder/$PAGE")")'"
  cat > "$data/applications/nguitar-notes.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=nguitar notes
Comment=Guitar notes: lyrics, chords and tabs
Exec="$folder/start"
Icon=$folder/$ICON
Terminal=false
Categories=AudioVideo;Music;
DESKTOP
  echo 'Installed. Look for "nguitar notes" among your applications.'
}

install_on_mac() {
  local files=$1 chrome=$2
  local folder="$HOME/Library/Application Support/nguitar-notes"
  local contents="$files/$APP/Contents"
  mkdir -p "$folder" "$contents/MacOS" "$contents/Resources"
  put "$files/$PAGE" "$folder"
  sips -s format icns "$files/$ICON" --out "$contents/Resources/icon.icns" > /dev/null
  # as if the page was opened with Chrome in Finder: a tab in the window that is already there
  write_starter "$contents/MacOS/start" "exec open -a '$(quote "$chrome")' '$(quote "$folder/$PAGE")'"
  cat > "$contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleInfoDictionaryVersion</key><string>6.0</string>
  <key>CFBundleName</key><string>nguitar notes</string>
  <key>CFBundleDisplayName</key><string>nguitar notes</string>
  <key>CFBundleIdentifier</key><string>io.github.tubescreamer.nguitar-notes</string>
  <key>CFBundleExecutable</key><string>start</string>
  <key>CFBundleIconFile</key><string>icon</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleSupportedPlatforms</key><array><string>MacOSX</string></array>
  <key>CFBundleShortVersionString</key><string>1.0</string>
  <key>CFBundleVersion</key><string>1</string>
</dict>
</plist>
PLIST
  put_app "$files/$APP"
}

# The main Applications folder is where people and launchers such as Raycast look.
# An account that may not write there gets the app in the Applications folder of its home folder.
put_app() {
  local new=$1 main="${NGUITAR_NOTES_APPS:-/Applications}" home="$HOME/Applications" apps
  for apps in "$main" "$home"; do
    replace_app "$new" "$apps" || continue
    if [ "$apps" != "$home" ]; then rm -rf "${home:?}/$APP"; fi
    announce "$apps/$APP"
    echo "Installed. Open \"nguitar notes\" from Spotlight, Raycast or $apps."
    return
  done
  fail "Not installed. The app could not be written to $main or $home."
}

# Leaves an app that has not changed alone, because macOS may ask before an app is replaced.
replace_app() {
  local new=$1 apps=$2
  mkdir -p "$apps" 2> /dev/null || return 1
  if diff -r "$new" "$apps/$APP" > /dev/null 2>&1; then return; fi
  { rm -rf "$apps/$APP" && cp -R "$new" "$apps/$APP"; } 2> /dev/null
}

# Tells macOS about the app at once, so that it can be found without logging in again.
announce() {
  local register='/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister'
  if [ -x "$register" ]; then "$register" -f "$1" || true; fi
}

# Copies a file next to the old one before replacing it, so that a full disk leaves the old one whole.
put() {
  local name
  name=$(basename "$1")
  cp "$1" "$2/$name.new" || { rm -f "$2/$name.new"; fail 'Not installed. There is not enough space.'; }
  mv "$2/$name.new" "$2/$name"
}

# A text to stand between single quotes in a shell script.
quote() {
  printf '%s' "$1" | sed "s/'/'\\\\''/g"
}

write_starter() {
  printf '#!/bin/bash\n%s\n' "$2" > "$1"
  chmod +x "$1"
}

main() {
  local chrome files
  chrome=$(find_chrome)
  [ -n "$chrome" ] || fail 'Not installed. nguitar notes needs Google Chrome. Get it from https://www.google.com/chrome and run this again.'
  files=$(mktemp -d)
  # shellcheck disable=SC2064 # the folder is known now
  trap "rm -rf '$files'" EXIT
  fetch "${1:-}" "$files"
  if [ "$(uname)" = Darwin ]; then install_on_mac "$files" "$chrome"; else install_on_linux "$files" "$chrome"; fi
}

# At the very end, so that a half-downloaded script does nothing.
main "$@"
