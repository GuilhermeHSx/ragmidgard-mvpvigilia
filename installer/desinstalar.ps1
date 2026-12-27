# Desinstala a Vigília de MVP (atalhos, ícone do relógio, entrada em Aplicativos e a pasta do programa).
param([switch]$Silencioso)
Add-Type -AssemblyName System.Windows.Forms
$nome = 'Vigília de MVP'
$alvo = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $Silencioso) {
  $r = [System.Windows.Forms.MessageBox]::Show("Desinstalar a $nome?`n`nSeus MVPs registrados e ajustes também serão apagados.", $nome, 'YesNo', 'Question')
  if ($r -ne 'Yes') { exit }
}
Set-Location $env:TEMP
Get-CimInstance Win32_Process | Where-Object {
  ($_.Name -in 'node.exe','powershell.exe','wscript.exe') -and $_.ProcessId -ne $PID -and $_.CommandLine -and $_.CommandLine -like "*$alvo*"
} | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -like '*VigiliaMVP\janela*' } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Start-Sleep -Milliseconds 800

Remove-Item (Join-Path ([Environment]::GetFolderPath('Desktop')) "$nome.lnk") -Force -ErrorAction SilentlyContinue
Remove-Item (Join-Path ([Environment]::GetFolderPath('Programs')) $nome) -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item (Join-Path ([Environment]::GetFolderPath('Startup')) "$nome.lnk") -Force -ErrorAction SilentlyContinue
Remove-Item 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\VigiliaMVP' -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item (Join-Path $env:LOCALAPPDATA 'VigiliaMVP') -Recurse -Force -ErrorAction SilentlyContinue   # perfil da janela
Remove-Item $alvo -Recurse -Force -ErrorAction SilentlyContinue
if (Test-Path $alvo) {   # algum arquivo ainda preso: apaga logo depois
  Start-Process cmd.exe -ArgumentList "/c timeout /t 3 >nul & rd /s /q `"$alvo`"" -WindowStyle Hidden
}
if (-not $Silencioso) { [void][System.Windows.Forms.MessageBox]::Show("$nome desinstalada.", $nome, 'OK', 'Information') }
