#!/bin/bash

# start-mac.sh
# macOS equivalent of start-dev.ps1

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TUNNEL_URL=""

# Parse arguments for --tunnel-url
for arg in "$@"; do
  case $arg in
    --tunnel-url=*)
      TUNNEL_URL="${arg#*=}"
      shift
      ;;
  esac
done

echo -e "\033[0;36m=== Step 1: Building Cloud Functions (first compile) ===\033[0m"
yarn --cwd "$ROOT" workspace "@avada/functions" run development
if [ $? -ne 0 ]; then
  echo -e "\033[0;31mFunctions build FAILED! Check the error above.\033[0m"
  exit 1
fi
echo -e "\033[0;32mFunctions built successfully!\033[0m"

# Hàm hỗ trợ mở Terminal mới trên macOS
function new_terminal {
  osascript -e 'tell application "Terminal" to do script "'"$1"'"' > /dev/null
}

echo -e "\033[0;36m=== Step 2: Starting Firebase Emulators ===\033[0m"
new_terminal "cd '$ROOT' && export GOOGLE_APPLICATION_CREDENTIALS='$ROOT/serviceAccount.development.json' && export NODE_ENV='development' && ./node_modules/.bin/firebase emulators:start --only hosting,functions,pubsub,auth"

echo -e "\033[0;33mWaiting 15 seconds for emulators to initialize...\033[0m"
sleep 15

echo -e "\033[0;36m=== Step 3: Starting esbuild watch (functions) ===\033[0m"
new_terminal "cd '$ROOT' && yarn workspace '@avada/functions' run watch"

echo -e "\033[0;35m=== Step 3.5: Starting ScriptTag Auto-Resync watcher ===\033[0m"
# Helper script để chạy file theo dõi cấu hình cập nhật ngrok/cloudflare URL
cat << 'EOF' > "$ROOT/scripts/mac-watcher.sh"
#!/bin/bash
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT/packages/functions/.env"
EMBED_JS="$ROOT/extensions/theme-extension/assets/avada-embed.js"
SCRIPTTAG_ENV="$ROOT/packages/scripttag/.env.development"
LAST_URL=""

echo -e "\033[0;35m=== ScriptTag Auto-Resync ===\033[0m"
echo -e "\033[0;33mDang cho URL tunnel duoc cap nhat...\033[0m"

while true; do
  sleep 5
  if [ -f "$ENV_FILE" ]; then
    # Doc URL tu file .env, xoa khoang trang va ky tu xuong dong
    CURRENT_URL=$(grep "^APP_BASE_URL=" "$ENV_FILE" | cut -d '=' -f2- | tr -d '\r' | xargs)
    if [ "$CURRENT_URL" != "$LAST_URL" ] && [ -n "$CURRENT_URL" ]; then
      LAST_URL="$CURRENT_URL"
      echo -e "\033[0;32mURL moi: $CURRENT_URL\033[0m"
      echo -e "\033[0;36mDang resync ScriptTag Bundle...\033[0m"
      
      # Step 1.5 Sync API_URL (Dung sed cua Mac (BSD sed))
      if [ -f "$SCRIPTTAG_ENV" ]; then
        if grep -q "API_URL=" "$SCRIPTTAG_ENV"; then
          sed -i '' "s|API_URL=.*|API_URL=https://$CURRENT_URL|g" "$SCRIPTTAG_ENV"
        else
          echo "API_URL=https://$CURRENT_URL" >> "$SCRIPTTAG_ENV"
        fi
      else
        echo "API_URL=https://$CURRENT_URL" > "$SCRIPTTAG_ENV"
      fi
      echo -e "\033[0;32mSynced API_URL to scripttag/.env.development\033[0m"

      # Step 1.7 Sync BASE_URL
      if [ -f "$EMBED_JS" ]; then
        sed -i '' -E "s|const BASE_URL = 'https://[^']+';|const BASE_URL = 'https://$CURRENT_URL/scripttag';|g" "$EMBED_JS"
        echo -e "\033[0;32mSynced BASE_URL to avada-embed.js\033[0m"
      fi

      # Step 2 Rebuild
      echo -e "\033[0;32mDang rebuild bundle...\033[0m"
      yarn --cwd "$ROOT" workspace "@avada/scripttag" run build:dev
      if [ $? -eq 0 ]; then
        echo -e "\033[0;32mDone! Hard refresh browser (Cmd+Shift+R) de ap dung.\033[0m"
      else
        echo -e "\033[0;31mBuild that bai. Chay tay: yarn workspace @avada/scripttag run build:dev\033[0m"
      fi
    fi
  fi
done
EOF

chmod +x "$ROOT/scripts/mac-watcher.sh"
new_terminal "$ROOT/scripts/mac-watcher.sh"

echo -e "\033[0;32m=== Step 4: Starting Shopify Dev ===\033[0m"
if [ -n "$TUNNEL_URL" ]; then
  npm run dev --tunnel-url="$TUNNEL_URL"
else
  npm run dev
fi
