@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo.
echo  Transporte escolar CEC Las Vizcachas - vista local
echo  ------------------------------------------------
echo  Abriendo el sitio en el navegador...
echo  No cierres esta ventana mientras lo revisas.
echo.
start "" /min cmd /c "py -m http.server 8765 --bind 127.0.0.1 2>nul || python -m http.server 8765 --bind 127.0.0.1"
timeout /t 2 >nul
start "" "http://127.0.0.1:8765/index.html"
echo  Direccion: http://127.0.0.1:8765/
echo.
echo  Cuando termines, cierra esta ventana y la ventana
echo  minimizada del servidor.
echo.
pause
