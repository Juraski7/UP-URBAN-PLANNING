@echo off
rem UP! Urban Planning — cópia .zip de uma versão do Git na pasta _BKP
rem Uso: clique duas vezes (usa a última versão etiquetada, ex.: v3.9) ou: backup_versao.cmd v3.8
setlocal
cd /d "%~dp0.."

set VERSAO=%1
if "%VERSAO%"=="" for /f %%v in ('git describe --tags --abbrev^=0') do set VERSAO=%%v
if "%VERSAO%"=="" (echo Nenhuma versao etiquetada encontrada. & pause & exit /b 1)

for /f %%d in ('powershell -NoProfile -Command "Get-Date -Format yyyy-MM-dd"') do set DATA=%%d
set ARQ=_BKP\URBAN_PLANNING_%VERSAO%_%DATA%.zip

git archive --format=zip -o "%ARQ%" %VERSAO% && echo Backup criado: %ARQ%
pause
