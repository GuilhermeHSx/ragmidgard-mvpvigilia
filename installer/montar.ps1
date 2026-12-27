# Monta o instalador da Vigília de MVP: dist\Vigilia-de-MVP-Instalador.exe
# Uso: powershell -NoProfile -ExecutionPolicy Bypass -File installer\montar.ps1
# Leva o Node junto (a pessoa não precisa instalar nada) e NÃO leva os seus dados (state/alerts/desktop.json).
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$dist = Join-Path $raiz 'dist'
$stage = Join-Path $dist 'stage'
$pkg = Join-Path $dist 'pacote'
$saida = Join-Path $dist 'Vigilia-de-MVP-Instalador.exe'

foreach ($d in $stage, $pkg) { if (Test-Path $d) { Remove-Item $d -Recurse -Force }; New-Item -ItemType Directory $d | Out-Null }
Write-Host 'Copiando o programa...'
foreach ($f in 'server.js', 'tray.ps1', 'Abrir Vigilia.vbs', 'vigilia.ico') { Copy-Item (Join-Path $raiz $f) $stage }
Copy-Item (Join-Path $raiz 'installer\desinstalar.ps1') $stage
Copy-Item (Join-Path $raiz 'build') $stage -Recurse
Copy-Item (Join-Path $raiz 'public') $stage -Recurse
# cópia da wiki do Midgard (monstros comuns e itens): sem ela a busca geral e o farm ficam vazios
$db = Join-Path $raiz '..\..\dados\midgard-wiki\database'
if (-not (Test-Path (Join-Path $db 'monstros.txt'))) { $db = Join-Path $raiz 'build\db' }   # clone do GitHub: a cópia vem junto
if (-not (Test-Path (Join-Path $db 'monstros.txt'))) { throw "Não achei a wiki salva em $db" }
New-Item -ItemType Directory (Join-Path $stage 'build\db') -Force | Out-Null
Copy-Item (Join-Path $db '*.txt') (Join-Path $stage 'build\db')
Get-ChildItem $stage -Recurse -Include '*.tmp' | Remove-Item -Force

# arsenal padrão genérico (o seu fica só no seu state.json)
$app = Join-Path $stage 'public\app.js'
$js = [IO.File]::ReadAllText($app)
$novo = "const DEFAULT_TOOLS = {`n  'Neutro': '',`n  'Fogo': 'Conversor de Fogo', 'Água': 'Conversor de Água', 'Vento': 'Conversor de Vento', 'Terra': 'Conversor de Terra',`n  'Sagrado': '', 'Fantasma': '', 'Veneno': '', 'Sombrio': '', 'Morto-Vivo': '',`n};"
$js2 = [regex]::Replace($js, '(?s)const DEFAULT_TOOLS = \{.*?\n\};', [System.Text.RegularExpressions.MatchEvaluator]{ param($m) $novo }, 1)
if ($js2 -eq $js) { throw 'Não achei o DEFAULT_TOOLS no app.js' }
[IO.File]::WriteAllText($app, $js2, (New-Object Text.UTF8Encoding $false))

Write-Host 'Copiando o Node...'
$node = (Get-Command node -ErrorAction Stop).Source
New-Item -ItemType Directory (Join-Path $stage 'runtime') | Out-Null
Copy-Item $node (Join-Path $stage 'runtime\node.exe')
$versao = Get-Date -Format 'yyyy.MM.dd'
Set-Content -Path (Join-Path $stage 'versao.txt') -Value $versao -Encoding ASCII

foreach ($f in 'state.json', 'alerts.json', 'desktop.json') { if (Test-Path (Join-Path $stage $f)) { throw "$f não pode ir no instalador" } }

Write-Host 'Compactando...'
$zip = Join-Path $pkg 'app.zip'
& (Join-Path $env:WINDIR 'System32\tar.exe') -a -cf $zip -C $stage .
if ($LASTEXITCODE) { throw "tar falhou ($LASTEXITCODE)" }
Copy-Item (Join-Path $raiz 'installer\instalar.ps1') $pkg

Write-Host 'Gerando o .exe...'
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) { $csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe' }
if (Test-Path $saida) { Remove-Item $saida -Force }
$inst = Join-Path $raiz 'installer'
& $csc /nologo /target:winexe /optimize+ /codepage:65001 "/out:$saida" "/win32icon:$raiz\vigilia.ico" "/win32manifest:$inst\instalador.manifest" `
  /reference:System.Windows.Forms.dll /reference:System.Drawing.dll "/resource:$zip,app.zip" "/resource:$pkg\instalar.ps1,instalar.ps1" "$inst\Instalador.cs"
if ($LASTEXITCODE -or -not (Test-Path $saida)) { throw "O csc não gerou o instalador ($LASTEXITCODE)." }
Remove-Item $stage, $pkg -Recurse -Force
$mb = [math]::Round((Get-Item $saida).Length / 1MB, 1)
Write-Host "Pronto: $saida ($mb MB, versão $versao)"
