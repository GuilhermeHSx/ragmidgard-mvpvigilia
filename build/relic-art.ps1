# Arte das relíquias sem o fundo branco: lê public/img/collection/<id>.png e grava public/img/relic/<id>.png.
# Apaga só o branco ligado às bordas (flood fill), então o branco de dentro do desenho (olhos, brilho) fica.
# Uso: powershell -ExecutionPolicy Bypass -File build\relic-art.ps1
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$src = Join-Path $root 'public\img\collection'
$dst = Join-Path $root 'public\img\relic'
New-Item -ItemType Directory -Force -Path $dst | Out-Null
$list = (Get-Content (Join-Path $root 'public\data\reliquias.json') -Raw -Encoding UTF8 | ConvertFrom-Json).list
$done = 0
foreach ($r in $list) {
  $in = Join-Path $src "$($r.id).png"
  if (-not (Test-Path $in)) { continue }
  $orig = [System.Drawing.Bitmap]::FromFile($in)
  $bmp = New-Object System.Drawing.Bitmap $orig.Width, $orig.Height, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp); $g.DrawImage($orig, 0, 0, $orig.Width, $orig.Height); $g.Dispose(); $orig.Dispose()
  $w = $bmp.Width; $h = $bmp.Height
  $seen = New-Object 'bool[]' ($w * $h)
  $q = New-Object System.Collections.Generic.Queue[int]
  for ($x = 0; $x -lt $w; $x++) { $q.Enqueue($x); $q.Enqueue(($h - 1) * $w + $x) }
  for ($y = 0; $y -lt $h; $y++) { $q.Enqueue($y * $w); $q.Enqueue($y * $w + $w - 1) }
  while ($q.Count -gt 0) {
    $i = $q.Dequeue()
    if ($seen[$i]) { continue }
    $seen[$i] = $true
    $px = $i % $w; $py = [math]::Floor($i / $w)
    $c = $bmp.GetPixel($px, $py)
    $light = [math]::Min([math]::Min($c.R, $c.G), $c.B)
    if ($c.A -gt 0 -and $light -lt 232) { continue }
    # branco puro some; quase-branco da borda do desenho vira semitransparente (sem serrilhado)
    $a = if ($light -ge 248) { 0 } else { [int](255 * (248 - $light) / 16) }
    $bmp.SetPixel($px, $py, [System.Drawing.Color]::FromArgb($a, $c.R, $c.G, $c.B))
    if ($light -lt 248) { continue }
    if ($px -gt 0) { $q.Enqueue($i - 1) }; if ($px -lt $w - 1) { $q.Enqueue($i + 1) }
    if ($py -gt 0) { $q.Enqueue($i - $w) }; if ($py -lt $h - 1) { $q.Enqueue($i + $w) }
  }
  $bmp.Save((Join-Path $dst "$($r.id).png"), [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
  $done++
}
Write-Output "arte sem fundo: $done"
