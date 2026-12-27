# Vigília de MVP — ícone perto do relógio (bandeja do Windows).
# Liga o servidor, abre a janela, esconde ao minimizar, mostra os avisos como notificação do Windows
# e guarda as opções (ao fechar / ao minimizar / ligar com o Windows) em desktop.json, via servidor.
# Uso: powershell -NoProfile -ExecutionPolicy Bypass -STA -WindowStyle Hidden -File tray.ps1 [-Tray]
#   -Tray  liga sem abrir a janela (é como ele começa junto com o Windows)
param([switch]$Tray)

$ErrorActionPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class VigW {
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
}
"@

$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$url = 'http://localhost:7171'
$api = 'http://127.0.0.1:7171'
$janelaPerfil = Join-Path $env:LOCALAPPDATA 'VigiliaMVP\janela'

# ---- uma instância só: a segunda só pede pra primeira mostrar a janela ----
$criado = $false
$mutex = New-Object System.Threading.Mutex($true, 'Local\VigiliaMVP_Tray', [ref]$criado)
$pedeMostrar = New-Object System.Threading.EventWaitHandle($false, [System.Threading.EventResetMode]::AutoReset, 'Local\VigiliaMVP_Mostrar')
if (-not $criado) { if (-not $Tray) { [void]$pedeMostrar.Set() }; exit }

function Api([string]$caminho, [string]$metodo = 'GET', $corpo = $null) {
  try {
    $p = @{ Uri = "$api$caminho"; Method = $metodo; TimeoutSec = 3; UseBasicParsing = $true; Headers = @{ 'X-Vigilia' = '1' } }
    if ($null -ne $corpo) { $p.Body = ($corpo | ConvertTo-Json -Compress); $p.ContentType = 'application/json' }
    return Invoke-RestMethod @p
  } catch { return $null }
}

# ---- servidor ----
function Ligar-Servidor {
  if (Api '/api/desktop') { return }
  $node = Join-Path $dir 'runtime\node.exe'   # o instalador leva o Node junto
  if (-not (Test-Path $node)) { $node = 'C:\Program Files\nodejs\node.exe' }
  if (-not (Test-Path $node)) { $node = (Get-Command node -ErrorAction SilentlyContinue).Source }
  if (-not $node) { return }
  Start-Process -FilePath $node -ArgumentList "`"$dir\server.js`"" -WorkingDirectory $dir -WindowStyle Hidden | Out-Null
  for ($i = 0; $i -lt 50; $i++) { Start-Sleep -Milliseconds 150; if (Api '/api/desktop') { return } }
}
Ligar-Servidor

# ---- janela (Edge em modo app, com perfil próprio pra dar pra acompanhar) ----
$edgeExe = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") |
  Where-Object { Test-Path $_ } | Select-Object -First 1
$script:edge = $null
$script:hwnd = [IntPtr]::Zero
$script:procurarAte = [DateTime]::MinValue

function Achar-Edge {
  $p = Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" |
    Where-Object { $_.CommandLine -like '*VigiliaMVP\janela*' -and $_.CommandLine -notlike '*--type=*' } | Select-Object -First 1
  if ($p) { return Get-Process -Id $p.ProcessId }
  return $null
}
function Achar-Janela {
  if ($script:edge -and -not $script:edge.HasExited) {
    $script:edge.Refresh()
    if ($script:edge.MainWindowHandle -ne [IntPtr]::Zero) { $script:hwnd = $script:edge.MainWindowHandle }
  }
}
function Mostrar-Janela {
  if ($script:hwnd -ne [IntPtr]::Zero -and [VigW]::IsWindow($script:hwnd)) {
    [void][VigW]::ShowWindow($script:hwnd, 9)   # restaurar
    [void][VigW]::SetForegroundWindow($script:hwnd)
    return
  }
  if (-not $edgeExe) { Start-Process $url; return }
  Start-Process -FilePath $edgeExe -ArgumentList @("--user-data-dir=`"$janelaPerfil`"", "--app=$url", '--window-size=1400,900', '--no-first-run', '--no-default-browser-check') | Out-Null
  $script:procurarAte = (Get-Date).AddSeconds(12)
}

# ---- ícone ----
$icone = New-Object System.Windows.Forms.NotifyIcon
$icone.Icon = New-Object System.Drawing.Icon("$dir\vigilia.ico")
$icone.Text = 'Vigília de MVP'
$menu = New-Object System.Windows.Forms.ContextMenuStrip
$miAbrir = $menu.Items.Add('Abrir a Vigília')
$miAbrir.Font = New-Object System.Drawing.Font($miAbrir.Font, [System.Drawing.FontStyle]::Bold)
$miProximo = $menu.Items.Add('Nenhum MVP marcado')
$miProximo.Enabled = $false
[void]$menu.Items.Add((New-Object System.Windows.Forms.ToolStripSeparator))
$miFechar = $menu.Items.Add('Ao fechar a janela, continuar aqui perto do relógio')
$miMin = $menu.Items.Add('Ao minimizar, esconder aqui perto do relógio')
$miAuto = $menu.Items.Add('Ligar junto com o Windows')
[void]$menu.Items.Add((New-Object System.Windows.Forms.ToolStripSeparator))
$miSair = $menu.Items.Add('Sair da Vigília')
$icone.ContextMenuStrip = $menu
$icone.Visible = $true

$script:cfg = [pscustomobject]@{ close = 'tray'; minimize = 'tray'; autostart = $false }
$script:avisado = @{}
function Avisar-Uma-Vez([string]$chave, [string]$titulo, [string]$texto) {
  if ($script:avisado[$chave]) { return }
  $script:avisado[$chave] = $true
  $icone.ShowBalloonTip(6000, $titulo, $texto, [System.Windows.Forms.ToolTipIcon]::Info)
}

function Ligar-Com-Windows([bool]$ligar) {
  $lnk = Join-Path ([Environment]::GetFolderPath('Startup')) 'Vigília de MVP.lnk'
  if ($ligar -and -not (Test-Path $lnk)) {
    $sh = New-Object -ComObject WScript.Shell
    $a = $sh.CreateShortcut($lnk)
    $a.TargetPath = "$env:WINDIR\System32\wscript.exe"
    $a.Arguments = "`"$dir\Abrir Vigilia.vbs`" /tray"
    $a.WorkingDirectory = $dir
    $a.IconLocation = "$dir\vigilia.ico"
    $a.Description = 'Vigília de MVP perto do relógio'
    $a.Save()
  } elseif (-not $ligar -and (Test-Path $lnk)) { Remove-Item $lnk -Force }
}
function Ler-Ajustes {
  $d = Api '/api/desktop'
  if (-not $d) { return }
  $script:cfg = $d
  $miFechar.Checked = ($d.close -eq 'tray')
  $miMin.Checked = ($d.minimize -eq 'tray')
  $miAuto.Checked = [bool]$d.autostart
  Ligar-Com-Windows ([bool]$d.autostart)
}
function Mudar([hashtable]$o) { [void](Api '/api/desktop' 'PUT' $o); Ler-Ajustes }

function Sair {
  $relogio.Stop()
  if ($script:hwnd -ne [IntPtr]::Zero -and [VigW]::IsWindow($script:hwnd)) { [void][VigW]::PostMessage($script:hwnd, 0x10, [IntPtr]::Zero, [IntPtr]::Zero) }
  [void](Api '/api/quit' 'POST')
  $icone.Visible = $false
  $icone.Dispose()
  [System.Windows.Forms.Application]::Exit()
}

$miAbrir.Add_Click({ Mostrar-Janela })
$miFechar.Add_Click({ Mudar @{ close = $(if ($script:cfg.close -eq 'tray') { 'quit' } else { 'tray' }) } })
$miMin.Add_Click({ Mudar @{ minimize = $(if ($script:cfg.minimize -eq 'tray') { 'taskbar' } else { 'tray' }) } })
$miAuto.Add_Click({ Mudar @{ autostart = -not [bool]$script:cfg.autostart } })
$miSair.Add_Click({ Sair })
$icone.Add_MouseClick({ param($s, $e) if ($e.Button -eq [System.Windows.Forms.MouseButtons]::Left) { Mostrar-Janela } })
$icone.Add_BalloonTipClicked({ Mostrar-Janela })

# ---- avisos (o servidor decide; aqui só mostra) ----
$script:seq = -1
$script:falhas = 0
function Ler-Avisos {
  $r = Api "/api/events?from=tray&after=$([Math]::Max(0, $script:seq))"
  if (-not $r) {
    $script:falhas++
    if ($script:falhas -ge 3) { $script:falhas = 0; Ligar-Servidor }   # servidor caiu: liga de novo
    return
  }
  $script:falhas = 0
  if ($r.next) {
    $txt = "Próximo: $($r.next.name) às $($r.next.time)"
    $miProximo.Text = $txt
    $dica = "Vigília · $($r.next.name) $($r.next.time)"
    if ($dica.Length -gt 63) { $dica = $dica.Substring(0, 63) }
    $icone.Text = $dica
  } else { $miProximo.Text = 'Nenhum MVP pra nascer'; $icone.Text = 'Vigília de MVP' }
  if ($script:seq -lt 0) { $script:seq = $r.seq; return }
  foreach ($e in @($r.events)) {
    if ($e.quiet) { continue }   # atualização automática sem mudança: não incomoda
    $tipo = if ($e.kind -eq 'data') { [System.Windows.Forms.ToolTipIcon]::Info } else { [System.Windows.Forms.ToolTipIcon]::Warning }
    $icone.ShowBalloonTip(20000, $e.title, $e.body, $tipo)
  }
  $script:seq = $r.seq
}

# ---- relógio interno: 1 vez por segundo ----
$script:n = 0
$relogio = New-Object System.Windows.Forms.Timer
$relogio.Interval = 1000
$relogio.Add_Tick({
  $script:n++
  if ($pedeMostrar.WaitOne(0)) { Mostrar-Janela }

  # depois de abrir: achar o processo e a janela
  if ((-not $script:edge -or $script:edge.HasExited) -and (Get-Date) -lt $script:procurarAte -and ($script:n % 2 -eq 0)) { $script:edge = Achar-Edge }
  if ($script:hwnd -eq [IntPtr]::Zero) { Achar-Janela; if ($script:hwnd -ne [IntPtr]::Zero) { $script:procurarAte = [DateTime]::MinValue } }

  if ($script:hwnd -ne [IntPtr]::Zero) {
    if (-not [VigW]::IsWindow($script:hwnd)) {
      # a janela foi fechada no X
      $script:hwnd = [IntPtr]::Zero
      if ($script:cfg.close -eq 'quit') { Sair; return }
      Avisar-Uma-Vez 'fechou' 'A Vigília continua aqui' 'Fechei a janela, mas sigo avisando dos MVPs. Clique no ícone pra abrir de novo.'
    } elseif ($script:cfg.minimize -eq 'tray' -and [VigW]::IsIconic($script:hwnd) -and [VigW]::IsWindowVisible($script:hwnd)) {
      [void][VigW]::ShowWindow($script:hwnd, 0)   # esconder
      Avisar-Uma-Vez 'min' 'A Vigília está aqui' 'Escondi a janela perto do relógio. Clique no ícone pra abrir.'
    }
  }
  if ($script:n % 4 -eq 0) { Ler-Avisos }
  if ($script:n % 15 -eq 1) { Ler-Ajustes }
})

Ler-Ajustes
Ler-Avisos
$script:edge = Achar-Edge          # janela que já estava aberta (se o ícone foi religado)
Achar-Janela
if (-not $Tray) { Mostrar-Janela }
$relogio.Start()
$ctx = New-Object System.Windows.Forms.ApplicationContext
[System.Windows.Forms.Application]::Run($ctx)
$mutex.ReleaseMutex()
