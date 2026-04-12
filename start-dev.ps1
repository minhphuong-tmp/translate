# Script khởi động môi trường dev
# Chạy: .\start-dev.ps1 [-TunnelUrl "https://xxx.ngrok-free.app:5000"]
param (
    [string]$TunnelUrl = ""
)

$ROOT = $PSScriptRoot

# (Đã bỏ Step 0: Tự động kill port để cho phép chạy nhiều project song song)

Write-Host "=== Step 1: Building Cloud Functions (first compile) ===" -ForegroundColor Cyan
Write-Host "Please wait..." -ForegroundColor Yellow
# Compile functions once before starting emulators
& yarn --cwd "$ROOT" workspace "@avada/functions" run development
if ($LASTEXITCODE -ne 0) {
    Write-Host "Functions build FAILED! Check the error above." -ForegroundColor Red
    exit 1
}
Write-Host "Functions built successfully!" -ForegroundColor Green

Write-Host "=== Step 2: Starting Firebase Emulators ===" -ForegroundColor Cyan
$env:GOOGLE_APPLICATION_CREDENTIALS = "$ROOT\serviceAccount.development.json"
$env:NODE_ENV = "development"

# Mở terminal mới cho emulators (bao gồm auth)
Start-Process pwsh -ArgumentList "-NoExit", "-Command", "cd '$ROOT'; `$env:GOOGLE_APPLICATION_CREDENTIALS='$ROOT\serviceAccount.development.json'; `$env:NODE_ENV='development'; .\node_modules\.bin\firebase emulators:start --only hosting,functions,pubsub,auth"

Write-Host "Waiting 30 seconds for emulators to initialize..." -ForegroundColor Yellow
Start-Sleep -Seconds 30

Write-Host "=== Step 3: Starting esbuild watch (functions) ===" -ForegroundColor Cyan
# Mở terminal mới cho esbuild watch (functions)
Start-Process pwsh -ArgumentList "-NoExit", "-Command", "cd '$ROOT'; yarn workspace '@avada/functions' run watch"

Write-Host "=== Step 3.5: Starting ScriptTag Auto-Resync watcher ===" -ForegroundColor Magenta
# Mở terminal riêng để theo dõi URL tunnel và tự động resync ScriptTag
Start-Process pwsh -ArgumentList "-NoExit", "-Command", @"
cd '$ROOT'
Write-Host '=== ScriptTag Auto-Resync ===' -ForegroundColor Magenta
Write-Host 'Dang cho URL tunnel duoc cap nhat...' -ForegroundColor Yellow
`$envFile = '$ROOT\packages\functions\.env'
`$embedJs = '$ROOT\extensions\theme-extension\assets\avada-embed.js'
`$scripttagEnv = '$ROOT\packages\scripttag\.env.development'
`$lastUrl = ''
while (`$true) {
    Start-Sleep -Seconds 5
    if (Test-Path `$envFile) {
        `$content = Get-Content `$envFile -Raw
        if (`$content -match 'APP_BASE_URL=(.+)') {
            `$currentUrl = `$Matches[1].Trim()
            if (`$currentUrl -ne `$lastUrl -and `$currentUrl -ne '') {
                `$lastUrl = `$currentUrl
                Write-Host ('URL moi: ' + `$currentUrl) -ForegroundColor Green
                Write-Host 'Dang resync ScriptTag Bundle...' -ForegroundColor Cyan

                # STEP 1.5: Sync API_URL to scripttag/.env.development for build:dev
                if (Test-Path `$scripttagEnv) {
                    `$stEnvVars = Get-Content `$scripttagEnv -Raw
                    if (`$stEnvVars -match 'API_URL=') {
                        `$stEnvVars = `$stEnvVars -replace 'API_URL=[^\r\n]+', ('API_URL=https://' + `$currentUrl)
                    } else {
                        `$stEnvVars = `$stEnvVars.TrimEnd() + [Environment]::NewLine + 'API_URL=https://' + `$currentUrl
                    }
                    Set-Content -Path `$scripttagEnv -Value `$stEnvVars -NoNewline
                } else {
                    Set-Content -Path `$scripttagEnv -Value ('API_URL=https://' + `$currentUrl)
                }
                Write-Host 'Synced API_URL to scripttag/.env.development' -ForegroundColor Green

                # STEP 1.7: Sync BASE_URL to avada-embed.js for Theme App Extension
                if (Test-Path `$embedJs) {
                    `$embedContent = Get-Content `$embedJs -Raw
                    `$embedContent = `$embedContent -replace 'const BASE_URL = ''https://[^'']+''\s*;', ('const BASE_URL = ''https://' + `$currentUrl + '/scripttag'';')
                    Set-Content -Path `$embedJs -Value `$embedContent -NoNewline
                    Write-Host 'Synced BASE_URL to avada-embed.js' -ForegroundColor Green
                }

                # STEP 2: Rebuild ScriptTag Bundle for new URL
                Write-Host 'Dang rebuild bundle...' -ForegroundColor Green
                yarn workspace "@avada/scripttag" run build:dev
                if (`$LASTEXITCODE -eq 0) {
                    Write-Host 'Done! Hard refresh browser (Ctrl+Shift+R) de ap dung.' -ForegroundColor Green
                } else {
                    Write-Host 'Build that bai. Chay tay: yarn workspace @avada/scripttag run build:dev' -ForegroundColor Red
                }
            }
        }
    }
}
"@


Write-Host "=== Step 4: Starting Shopify Dev ===" -ForegroundColor Green
if ($TunnelUrl) {
    Write-Host "Running 'npm run dev --tunnel-url=$TunnelUrl' in this terminal..." -ForegroundColor Yellow
    npm run dev --tunnel-url=$TunnelUrl
} else {
    Write-Host "Running 'npm run dev' in this terminal..." -ForegroundColor Yellow
    npm run dev
}
