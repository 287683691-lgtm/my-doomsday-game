# 一键出 APK：复制最新游戏 -> www -> cap sync -> gradle 构建
# 用法：在 mobile/ 目录下执行  powershell -ExecutionPolicy Bypass -File build-apk.ps1
$ErrorActionPreference = 'Stop'
$mobile = $PSScriptRoot
$root = Split-Path -Parent $mobile

# 0) 暂存目录可能不存在（首次构建 / 被清理过），先保证它在
$www = Join-Path $mobile 'www'
if (-not (Test-Path $www)) { New-Item -ItemType Directory -Path $www | Out-Null }

# 1) 同步最新游戏文件：首页＝Trae 新做的单文件 menu.html（两段式点击+封面+人声），第1作改名保留，第2作整目录带入
#    menu.html 内部相对链接＝我的末日-方块人大战方块僵尸.html / 坦克大战/index.html，层级不能变
Copy-Item (Join-Path $root 'menu.html') (Join-Path $www 'index.html') -Force
$menuArtDst = Join-Path $www 'art\menu'
if (Test-Path $menuArtDst) { Remove-Item $menuArtDst -Recurse -Force }
New-Item -ItemType Directory -Path $menuArtDst -Force | Out-Null
Copy-Item (Join-Path $root 'art\menu\*.png') $menuArtDst -Force
Copy-Item (Join-Path $root '我的末日-方块人大战方块僵尸.html') (Join-Path $www '我的末日-方块人大战方块僵尸.html') -Force
$tankSrc = Join-Path $root '坦克大战'
$tankDst = Join-Path $www '坦克大战'
if (Test-Path $tankDst) { Remove-Item $tankDst -Recurse -Force }
Copy-Item $tankSrc $tankDst -Recurse -Force

# 1.5) 内置语音/音效（voice/*.wav，由 gen-audio.ps1 生成）
# 必须先删再拷：目标已存在时 Copy-Item -Recurse 会把源目录套成 www\voice\voice\，
# 结果游戏读 voice/*.wav 落空（新音效全丢），APK 里还多塞一整套重复音频。
$voiceDst = Join-Path $www 'voice'
if (Test-Path $voiceDst) { Remove-Item $voiceDst -Recurse -Force }
if (Test-Path (Join-Path $root 'voice')) {
    Copy-Item (Join-Path $root 'voice') $voiceDst -Recurse -Force
} else { Write-Host 'voice 源目录不存在，跳过内置音频（桌面合成器通路不受影响）' }

# 2) 原生工程用 ASCII 入口路径（AGP 拒绝中文路径）：junction 指向 mobile/
$junction = 'D:\AndroidTools\mydoomsday-mobile'
if (Test-Path $junction) {
    # codex#19：junction 必须仍指向当前工程，否则会从旧目录构建出旧包
    # PS5.1 的 Remove-Item 删 junction 会抛 NullReferenceException，改用 rmdir（只删链接不删目标）
    $tgt = (Get-Item $junction).Target
    $norm = { param($p) if ($p) { $p.TrimEnd('\') } else { '' } }
    if ((& $norm $tgt) -ne (& $norm $mobile)) {
        cmd /c rmdir "$junction"
        New-Item -ItemType Junction -Path $junction -Target $mobile | Out-Null
    }
} else {
    New-Item -ItemType Junction -Path $junction -Target $mobile | Out-Null
}

# 3) 便携式构建环境
$env:JAVA_HOME = 'D:\AndroidTools\jdk-21.0.12.1+1'
$env:ANDROID_HOME = 'D:\AndroidTools\android-sdk'
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
# codex#19：代理没开就不设代理，避免拉依赖必失败
$proxyUp = Test-NetConnection -ComputerName 127.0.0.1 -Port 7897 -WarningAction SilentlyContinue -InformationLevel Quiet
if ($proxyUp) {
    $env:GRADLE_OPTS = '-Dhttp.proxyHost=127.0.0.1 -Dhttp.proxyPort=7897 -Dhttps.proxyHost=127.0.0.1 -Dhttps.proxyPort=7897'
} else { $env:GRADLE_OPTS = ''; Write-Host '本地代理 7897 未开，gradle 直连' }

# 4) cap sync（Node CLI 不怕中文路径，从真实工程根跑；junction 会让它误判平台未添加）
Push-Location $mobile
npx cap sync android
if ($LASTEXITCODE -ne 0) { Pop-Location; throw 'cap sync failed' }
Pop-Location

# 5) gradle 构建（AGP 拒绝中文路径，必须从 junction 入口跑）
Push-Location (Join-Path $junction 'android')
& (Join-Path $junction 'android\gradlew.bat') assembleDebug --console=plain
if ($LASTEXITCODE -ne 0) { Pop-Location; throw 'gradle build failed' }
Pop-Location

# 6) 复制产物到项目根目录
$apk = Join-Path $junction 'android\app\build\outputs\apk\debug\app-debug.apk'
$dest = Join-Path $root '我的末日-装机包.apk'
Copy-Item $apk $dest -Force
Write-Host ""
Write-Host "==== APK 已生成: $dest ===="
Write-Host "大小: $([math]::Round((Get-Item $dest).Length/1MB,2)) MB"
