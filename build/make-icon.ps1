param([string]$Gif, [string]$Out)
Add-Type -AssemblyName System.Drawing
$src = [System.Drawing.Image]::FromFile($Gif)
$size = 256
$bmp = New-Object System.Drawing.Bitmap $size, $size
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = 'AntiAlias'
$g.Clear([System.Drawing.Color]::Transparent)
# lápide arredondada
$path = New-Object System.Drawing.Drawing2D.GraphicsPath
$path.AddArc(20, 8, 216, 200, 180, 180)
$path.AddLine(236, 108, 236, 236)
$path.AddLine(236, 236, 20, 236)
$path.CloseFigure()
$rect = New-Object System.Drawing.Rectangle 0, 0, $size, $size
$brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect, ([System.Drawing.Color]::FromArgb(255, 58, 66, 98)), ([System.Drawing.Color]::FromArgb(255, 20, 24, 40)), 90
$g.FillPath($brush, $path)
$glow = New-Object System.Drawing.Drawing2D.PathGradientBrush $path
$glow.CenterColor = [System.Drawing.Color]::FromArgb(110, 231, 167, 74)
$glow.SurroundColors = @([System.Drawing.Color]::FromArgb(0, 231, 167, 74))
$g.FillPath($glow, $path)
$pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(255, 231, 167, 74)), 6
$g.DrawPath($pen, $path)
# sprite
$g.InterpolationMode = 'NearestNeighbor'
$g.PixelOffsetMode = 'Half'
$scale = [Math]::Min(190 / $src.Width, 190 / $src.Height)
$w = [int]($src.Width * $scale); $h = [int]($src.Height * $scale)
$g.DrawImage($src, [int](($size - $w) / 2), [int](232 - $h), $w, $h)
$g.Dispose()
$bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
