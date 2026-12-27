# Instalador da Vigília de MVP. Roda de dentro do .exe (IExpress), na pasta temporária com o app.zip.
# Instala só pro usuário (sem pedir administrador) em %LOCALAPPDATA%\Programs\VigiliaMVP.
# Numa reinstalação/atualização mantém os dados da pessoa (state.json, alerts.json, desktop.json).
param([string]$Destino = (Join-Path $env:LOCALAPPDATA 'Programs\VigiliaMVP'), [switch]$SemAtalhos, [switch]$SemAbrir, [switch]$Silencioso)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
$nome = 'Vigília de MVP'
$aqui = Split-Path -Parent $MyInvocation.MyCommand.Path
function Msg([string]$t, [string]$icone = 'Information') { if (-not $Silencioso) { [void][System.Windows.Forms.MessageBox]::Show($t, $nome, 'OK', $icone) } }

try {
  $zip = Join-Path $aqui 'app.zip'
  if (-not (Test-Path $zip)) { throw "Não achei o app.zip junto do instalador." }

  # fecha a versão que estiver aberta (servidor, ícone do relógio e janela)
  $alvo = [IO.Path]::GetFullPath($Destino).TrimEnd('\')
  Get-CimInstance Win32_Process | Where-Object {
    ($_.Name -in 'node.exe','powershell.exe') -and $_.ProcessId -ne $PID -and $_.CommandLine -and $_.CommandLine -like "*$alvo*"
  } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -like '*VigiliaMVP\janela*' } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Start-Sleep -Milliseconds 600

  # guarda os dados da pessoa, troca os arquivos do programa, devolve os dados
  $guardar = @('state.json', 'alerts.json', 'desktop.json')
  $tmp = Join-Path $env:TEMP ('vigilia-dados-' + [guid]::NewGuid())
  New-Item -ItemType Directory -Path $tmp -Force | Out-Null
  foreach ($f in $guardar) { $p = Join-Path $alvo $f; if (Test-Path $p) { Copy-Item $p $tmp -Force } }
  if (Test-Path $alvo) {
    foreach ($d in 'build', 'public', 'runtime', 'installer') { $p = Join-Path $alvo $d; if (Test-Path $p) { Remove-Item $p -Recurse -Force } }
  }
  New-Item -ItemType Directory -Path $alvo -Force | Out-Null
  $tar = Join-Path $env:WINDIR 'System32\tar.exe'
  if (Test-Path $tar) { & $tar -xf $zip -C $alvo; if ($LASTEXITCODE) { throw "Falhou ao extrair os arquivos ($LASTEXITCODE)." } }
  else { Expand-Archive -Path $zip -DestinationPath $alvo -Force }
  foreach ($f in $guardar) { $p = Join-Path $tmp $f; if (Test-Path $p) { Copy-Item $p $alvo -Force } }
  Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue

  $versao = '1.0'
  $vf = Join-Path $alvo 'versao.txt'; if (Test-Path $vf) { $versao = (Get-Content $vf -Raw).Trim() }
  $vbs = Join-Path $alvo 'Abrir Vigilia.vbs'
  $ico = Join-Path $alvo 'vigilia.ico'
  $wscript = Join-Path $env:WINDIR 'System32\wscript.exe'

  if (-not $SemAtalhos) {
    $sh = New-Object -ComObject WScript.Shell
    $menu = Join-Path ([Environment]::GetFolderPath('Programs')) $nome
    New-Item -ItemType Directory -Path $menu -Force | Out-Null
    foreach ($lnk in @((Join-Path ([Environment]::GetFolderPath('Desktop')) "$nome.lnk"), (Join-Path $menu "$nome.lnk"))) {
      $a = $sh.CreateShortcut($lnk)
      $a.TargetPath = $wscript; $a.Arguments = "`"$vbs`""; $a.WorkingDirectory = $alvo
      $a.IconLocation = $ico; $a.Description = 'Timers de MVP do Midgard Eternal'; $a.Save()
    }
    $un = $sh.CreateShortcut((Join-Path $menu "Desinstalar $nome.lnk"))
    $un.TargetPath = 'powershell.exe'
    $un.Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$alvo\desinstalar.ps1`""
    $un.IconLocation = $ico; $un.Save()

    # aparece em Configurações > Aplicativos instalados, com Desinstalar
    $reg = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\VigiliaMVP'
    New-Item -Path $reg -Force | Out-Null
    $kb = [int]((Get-ChildItem $alvo -Recurse -File | Measure-Object Length -Sum).Sum / 1KB)
    $vals = @{ DisplayName = $nome; DisplayVersion = $versao; Publisher = 'Vigília de MVP (projeto de fã)'; DisplayIcon = $ico
      InstallLocation = $alvo; UninstallString = "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$alvo\desinstalar.ps1`"" }
    foreach ($k in $vals.Keys) { Set-ItemProperty -Path $reg -Name $k -Value $vals[$k] }
    Set-ItemProperty -Path $reg -Name EstimatedSize -Value $kb -Type DWord
    Set-ItemProperty -Path $reg -Name NoModify -Value 1 -Type DWord
    Set-ItemProperty -Path $reg -Name NoRepair -Value 1 -Type DWord
  }

  if (-not $SemAbrir) { Start-Process -FilePath $wscript -ArgumentList "`"$vbs`"" -WorkingDirectory $alvo }
  Msg "$nome $versao instalada!`n`nO atalho está na área de trabalho e no menu Iniciar. O programa fica perto do relógio e se atualiza sozinho com o site do Midgard."
} catch {
  Msg ("Não deu pra instalar: " + $_.Exception.Message) 'Error'
  [Console]::Error.WriteLine($_.Exception.Message)
  exit 1
}
