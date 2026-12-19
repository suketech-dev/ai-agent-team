#!/usr/bin/env bash
set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
APP_NAME="AI Agent Team.app"
TARGET_BASE="/Applications"
if [ ! -w "$TARGET_BASE" ]; then
  TARGET_BASE="$HOME/Applications"
  mkdir -p "$TARGET_BASE"
fi
APP_DIR="$TARGET_BASE/$APP_NAME"
CONTENTS_DIR="$APP_DIR/Contents"
MACOS_DIR="$CONTENTS_DIR/MacOS"
RES_DIR="$CONTENTS_DIR/Resources"

echo "Building ai-agent-team..."
cd "$REPO_DIR"
npm run build >/dev/null

rm -rf "$APP_DIR"
mkdir -p "$MACOS_DIR" "$RES_DIR"

cat << 'PLIST' > "$CONTENTS_DIR/Info.plist"
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key>
  <string>AI Agent Team</string>
  <key>CFBundleDisplayName</key>
  <string>AI Agent Team</string>
  <key>CFBundleIdentifier</key>
  <string>dev.suketech.ai-agent-team</string>
  <key>CFBundleVersion</key>
  <string>3.0.0</string>
  <key>CFBundleShortVersionString</key>
  <string>3.0.0</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleExecutable</key>
  <string>launcher</string>
  <key>CFBundleIconFile</key>
  <string>AppIcon</string>
  <key>LSMinimumSystemVersion</key>
  <string>12.0</string>
  <key>NSHighResolutionCapable</key>
  <true/>
</dict>
</plist>
PLIST

NODE_BIN="$(command -v node || true)"
if [ -z "$NODE_BIN" ]; then
  echo "Error: node not found in PATH" >&2
  exit 1
fi
NODE_DIR="$(dirname "$NODE_BIN")"

cat << LAUNCHER > "$MACOS_DIR/launcher"
#!/usr/bin/env bash
export PATH="$NODE_DIR:/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin"
REPO_DIR="$REPO_DIR"
PORT="4173"
URL="http://127.0.0.1:\$PORT"
LOG_FILE="/tmp/ai-agent-team-app.log"

if ! lsof -ti tcp:\$PORT >/dev/null 2>&1; then
  cd "\$REPO_DIR"
  nohup "$NODE_BIN" "\$REPO_DIR/dist/cli/index.js" ui --port "\$PORT" >"\$LOG_FILE" 2>&1 &
  for _ in \$(seq 1 25); do
    if curl -sf "\$URL/api/projects" >/dev/null 2>&1; then
      break
    fi
    sleep 0.2
  done
fi

CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
if [ -x "\$CHROME" ]; then
  "\$CHROME" --app="\$URL" --new-window >/dev/null 2>&1 &
else
  open "\$URL"
fi
LAUNCHER
chmod +x "$MACOS_DIR/launcher"

TMP_ICON_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_ICON_DIR"' EXIT
ICONSET="$TMP_ICON_DIR/AppIcon.iconset"
mkdir -p "$ICONSET"

python3 - "$TMP_ICON_DIR/icon512.png" << 'PY'
import math, struct, sys, zlib

W = H = 512
out_path = sys.argv[1]
margin = 28
r = 104

def inside_rounded_rect(x, y):
    x0, y0, x1, y1 = margin, margin, W - 1 - margin, H - 1 - margin
    if x < x0 or x > x1 or y < y0 or y > y1:
        return False
    cx = min(max(x, x0 + r), x1 - r)
    cy = min(max(y, y0 + r), y1 - r)
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r

def dist_seg(px, py, ax, ay, bx, by):
    vx, vy = bx - ax, by - ay
    wx, wy = px - ax, py - ay
    c1 = wx * vx + wy * vy
    if c1 <= 0:
        return math.hypot(px - ax, py - ay)
    c2 = vx * vx + vy * vy
    if c2 <= c1:
        return math.hypot(px - bx, py - by)
    t = c1 / c2
    return math.hypot(px - (ax + t * vx), py - (ay + t * vy))

def in_at(x, y):
    if dist_seg(x, y, 184, 158, 122, 354) <= 17:
        return True
    if dist_seg(x, y, 184, 158, 246, 354) <= 17:
        return True
    if 146 <= x <= 222 and 276 <= y <= 306:
        return True
    if 266 <= x <= 398 and 150 <= y <= 184:
        return True
    if 315 <= x <= 349 and 150 <= y <= 362:
        return True
    return False

rows = bytearray()
for y in range(H):
    rows.append(0)
    ty = y / (H - 1)
    for x in range(W):
        if not inside_rounded_rect(x, y):
            rows.extend((0, 0, 0, 0))
            continue
        if in_at(x, y):
            rows.extend((255, 255, 255, 255))
            continue
        t = (x / (W - 1) + ty) * 0.5
        R = int(79 + (56 - 79) * t)
        G = int(70 + (189 - 70) * t)
        B = int(229 + (248 - 229) * t)
        rows.extend((R, G, B, 255))

def chunk(tag, data):
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xffffffff)

ihdr = struct.pack(">IIBBBBB", W, H, 8, 6, 0, 0, 0)
png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(rows), 6)) + chunk(b"IEND", b"")
with open(out_path, "wb") as f:
    f.write(png)
PY

for sz in 16 32 128 256 512; do
  sips -z "$sz" "$sz" "$TMP_ICON_DIR/icon512.png" --out "$ICONSET/icon_${sz}x${sz}.png" >/dev/null
  dbl=$((sz * 2))
  if [ "$dbl" -le 1024 ]; then
    sips -z "$dbl" "$dbl" "$TMP_ICON_DIR/icon512.png" --out "$ICONSET/icon_${sz}x${sz}@2x.png" >/dev/null
  fi
done

iconutil -c icns "$ICONSET" -o "$RES_DIR/AppIcon.icns"
touch "$APP_DIR"
echo "Installed: $APP_DIR"
