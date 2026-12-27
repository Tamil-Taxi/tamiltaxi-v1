#!/usr/bin/env bash
# Renders driver-approved.html to a 1200 × 628 JPG (the shape WhatsApp shows whole above a template message).
set -euo pipefail
cd "$(dirname "$0")"
n=driver-approved
google-chrome --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
  --window-size=1200,628 --virtual-time-budget=3000 --allow-file-access-from-files \
  --screenshot="$PWD/$n.png" "file://$PWD/$n.html" 2>/dev/null
python3 -c "import sys; from PIL import Image; Image.open(sys.argv[1]).convert('RGB').save(sys.argv[2], quality=90, optimize=True)" "$n.png" "$n.jpg"
rm "$n.png"
