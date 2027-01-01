@echo off
rem Opens the tool as its own window, straight from the app folder. No server or internet needed.
setlocal
set "P=%~dp0app/index.html"
set "P=%P:\=/%"
set "KEY=SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths"
for %%B in (msedge chrome) do (
  for %%H in (HKLM HKCU) do (
    reg query "%%H\%KEY%\%%B.exe" >nul 2>&1 && (
      start "" %%B --app="file:///%P%"
      exit /b
    )
  )
)
start "" "%~dp0app\index.html"
