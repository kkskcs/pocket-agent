@echo off
setlocal

set "ROOT_DIR=%~dp0"
set "WIN_DIR=%ROOT_DIR%scripts\windows"
set "CMD=%~1"

if "%CMD%"=="" goto :help
if /i "%CMD%"=="help" goto :help
if /i "%CMD%"=="-h" goto :help
if /i "%CMD%"=="--help" goto :help
if "%CMD%"=="/?" goto :help

if /i "%CMD%"=="setup" (
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%WIN_DIR%\setup.ps1" %2 %3 %4 %5 %6 %7 %8 %9
  exit /b %ERRORLEVEL%
)
if /i "%CMD%"=="start" (
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%WIN_DIR%\start.ps1" %2 %3 %4 %5 %6 %7 %8 %9
  exit /b %ERRORLEVEL%
)
if /i "%CMD%"=="daemon" (
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%WIN_DIR%\start.ps1" -Daemon %2 %3 %4 %5 %6 %7 %8 %9
  exit /b %ERRORLEVEL%
)
if /i "%CMD%"=="start-daemon" (
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%WIN_DIR%\start.ps1" -Daemon %2 %3 %4 %5 %6 %7 %8 %9
  exit /b %ERRORLEVEL%
)
if /i "%CMD%"=="reload" (
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%WIN_DIR%\reload.ps1" %2 %3 %4 %5 %6 %7 %8 %9
  exit /b %ERRORLEVEL%
)
if /i "%CMD%"=="stop" (
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%WIN_DIR%\stop.ps1" %2 %3 %4 %5 %6 %7 %8 %9
  exit /b %ERRORLEVEL%
)
if /i "%CMD%"=="status" (
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%WIN_DIR%\status.ps1" %2 %3 %4 %5 %6 %7 %8 %9
  exit /b %ERRORLEVEL%
)

echo Unknown command: %CMD% 1>&2
echo. 1>&2
call :print_help 1>&2
exit /b 1

:help
call :print_help
exit /b 0

:print_help
echo Usage: .\pocket.cmd ^<command^> [options]
echo.
echo Commands:
echo   setup          Initial setup, or reconfigure port, password, or alerts
echo                    (-AutoInstall, -Defaults)
echo   start          Start server and Cloudflare tunnel in foreground (-Retry)
echo   daemon         Start server and Cloudflare tunnel in background (-Retry)
echo   reload         Restart server.mjs while keeping the active tunnel URL
echo   stop           Stop background server and tunnel
echo   status         Show server/tunnel status and current URL (-Qr)
echo   help           Show this help message
exit /b 0
