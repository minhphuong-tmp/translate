# Script khởi động môi trường dev
# Chạy: .\start-dev.ps1 [-TunnelUrl "https://xxx.ngrok-free.app:5000"]
param (
    [string]$TunnelUrl = ""
)

$ROOT = $PSScriptRoot

Write-Host "=== Step 0: Killing processes on emulator ports ===" -ForegroundColor Cyan
# Firebase emulator ports: hosting=5000, functions=5001, auth=9099, pubsub=8085, firestore=8080, ui=4000, hub=4400, shopify=3000
$portsToKill = @(3000, 4000, 4400, 5000, 5001, 8080, 8085, 9000, 9099)
foreach ($port in $portsToKill) {
    $pids = netstat -ano | Select-String ":$port " | ForEach-Object {
        ($_ -split '\s+')[-1]
    } | Sort-Object -Unique
    foreach ($p in $pids) {
        if ($p -match '^\d+$' -and $p -ne '0') {
            Write-Host "  Killing PID $p on port $port..." -ForegroundColor Yellow
            Stop-Process -Id $p -Force -ErrorAction SilentlyContinue
        }
    }
}
Write-Host "All emulator ports cleared!" -ForegroundColor Green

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
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$ROOT'; `$env:GOOGLE_APPLICATION_CREDENTIALS='$ROOT\serviceAccount.development.json'; `$env:NODE_ENV='development'; .\node_modules\.bin\firebase emulators:start --only hosting,functions,pubsub,auth"

Write-Host "Waiting 5 seconds for emulators to initialize..." -ForegroundColor Yellow
Start-Sleep -Seconds 5

Write-Host "=== Step 3: Starting esbuild watch (functions) ===" -ForegroundColor Cyan
# Mở terminal mới cho esbuild watch (functions)
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$ROOT'; yarn workspace '@avada/functions' run watch"

Write-Host "=== Step 3.5: Starting ScriptTag Auto-Resync watcher ===" -ForegroundColor Magenta
# Mở terminal riêng để theo dõi URL tunnel và tự động resync ScriptTag
Start-Process powershell -ArgumentList "-NoExit", "-Command", @"
cd '$ROOT'
Write-Host '=== ScriptTag Auto-Resync ===' -ForegroundColor Magenta

# Doi Firestore emulator san sang (port 8080)
Write-Host 'Dang cho Firestore emulator (port 8080)...' -ForegroundColor Yellow
`$firestoreReady = `$false
for (`$i = 0; `$i -lt 60; `$i++) {
    Start-Sleep -Seconds 2
    try {
        `$tcp = New-Object System.Net.Sockets.TcpClient
        `$tcp.Connect('localhost', 8080)
        `$tcp.Close()
        `$firestoreReady = `$true
        break
    } catch {}
}
if (-not `$firestoreReady) {
    Write-Host 'Firestore khong san sang sau 120s. Resync co the that bai.' -ForegroundColor Red
} else {
    Write-Host 'Firestore ready!' -ForegroundColor Green
}

Write-Host 'Dang theo doi APP_BASE_URL trong .env...' -ForegroundColor Yellow
`$envFile = '$ROOT\packages\functions\.env'
`$embedJs = '$ROOT\extensions\theme-extension\assets\avada-embed.js'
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

                # BUOC 1: Cap nhat avada-embed.js ngay (khong can Firestore)
                if (Test-Path `$embedJs) {
                    `$jsContent = Get-Content `$embedJs -Raw
                    `$newJs = `$jsContent -replace "const BASE_URL = 'https://[^']+/scripttag'", ("const BASE_URL = 'https://" + `$currentUrl + "/scripttag'")
                    Set-Content -Path `$embedJs -Value `$newJs -NoNewline
                    Write-Host 'Da cap nhat avada-embed.js! Shopify CLI se tu dong sync.' -ForegroundColor Green
                }

                # BUOC 2: Resync Shopify ScriptTag API
                Write-Host 'Dang resync ScriptTag API...' -ForegroundColor Cyan
                `$maxRetry = 3
                for (`$r = 1; `$r -le `$maxRetry; `$r++) {
                    node '$ROOT\scripts\resync-scripttag.js'
                    if (`$LASTEXITCODE -eq 0) {
                        Write-Host ('Resync thanh cong! Hard refresh browser Ctrl+Shift+R') -ForegroundColor Green
                        break
                    } else {
                        Write-Host ('Resync that bai (lan ' + `$r + '/' + `$maxRetry + '). Retry sau 5s...') -ForegroundColor Red
                        Start-Sleep -Seconds 5
                    }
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
