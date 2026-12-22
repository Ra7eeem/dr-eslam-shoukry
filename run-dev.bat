@echo off
chcp 65001 >nul
title Dr. Omar Clinic System - Live Dev Mode
echo ========================================================
echo   عيادة د. عمر - Live Dev Mode
echo   تشغيل المنظومة في وضع التطوير المباشر (Ports 3020 / 4020)
echo ========================================================
echo.

echo [1/3] فحص وإخلاء المنافذ 3020 و 4020 من أي عمليات معلقة...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3020.*LISTENING"') do (
    if not "%%a"=="0" taskkill /f /pid %%a >nul 2>&1
)
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":4020.*LISTENING"') do (
    if not "%%a"=="0" taskkill /f /pid %%a >nul 2>&1
)
echo      تم تحرير المنافذ بنجاح.
echo.

echo [2/3] بناء وتحديث كود تشغيل الديسكتوب (Desktop TypeScript)...
cd /d "D:\realy-projects\desktop\dr-omar\desktop"
call npx tsc -p tsconfig.json
if %ERRORLEVEL% neq 0 (
    echo [ERROR] فشل تجميع كود الديسكتوب!
    pause
    exit /b 1
)
echo.

echo [3/3] تشغيل تطبيق Electron مع السيرفر والواجهة المباشرة (Ports 3020 / 4020)...
echo      جميع تعديلات الكود ستظهر فوراً بدون الحاجة لعمل Build نهائي!
echo.
call pnpm dev
pause
