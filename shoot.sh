#!/bin/bash
# usage: ./shoot.sh street city ...   (renders the shots in parallel, separate browser profile each)
# dark set: OUT=dark/ QS="&dark" ./shoot.sh ...
one(){ "/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --user-data-dir="$(cygpath -w "$TEMP/orb-shoot-${ANGLE:-gl}-${OUT//\//_}$1")" --enable-gpu --use-angle=${ANGLE:-gl} --ignore-gpu-blocklist --hide-scrollbars --enable-logging=stderr --window-size=1600,900 --virtual-time-budget=5000 --timeout=90000 --screenshot="$(cygpath -w "$PWD/previews/${OUT}$1.png")" "http://localhost:4977/?shot=$1$QS" 2>&1 | grep -E "CONSOLE|written" | grep -v PCFSoft | sed "s/^/$1: /" | cut -c1-500; }
export OUT QS ANGLE; export -f one; printf "%s\n" "$@" | xargs -P3 -I{} bash -c "one {}"
