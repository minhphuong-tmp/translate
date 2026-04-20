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
