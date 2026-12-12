#!/bin/bash
set -e
URL="http://127.0.0.1:5174/login"
SCREENSHOT="/tmp/ff_login.png"
firefox --headless --screenshot "$SCREENSHOT" --window-size 1280,860 "$URL" 2>/tmp/ff_err.log
echo "exit: $?"
echo "screenshot bytes: $(stat -c%s "$SCREENSHOT" 2>/dev/null || echo 0)"
head -c 200 "$SCREENSHOT" 2>/dev/null | head -c 200
