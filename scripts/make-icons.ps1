# Draws Second Look's icons (shield with an eye cut out) with System.Drawing and writes them to assets/images.
# Run: powershell -NoProfile -ExecutionPolicy Bypass -File scripts/make-icons.ps1
Add-Type -AssemblyName System.Drawing
$out = Join-Path $PSScriptRoot '..\assets\images'
$blueTop = [System.Drawing.Color]::FromArgb(255, 0x2E, 0x96, 0xF5)
$blueBottom = [System.Drawing.Color]::FromArgb(255, 0x12, 0x5F, 0xC9)

function New-Glyph([double]$cx, [double]$cy, [double]$size) {
  # Shield, as tall as $size. The eye is a second figure, so alternate fill cuts it out.
  $w = $size * 0.86; $h = $size
  $l = $cx - $w / 2; $r = $cx + $w / 2; $t = $cy - $h / 2; $b = $cy + $h / 2
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath ([System.Drawing.Drawing2D.FillMode]::Alternate)
  $p.StartFigure()
  $p.AddBezier([float]$cx, [float]$t, [float]($cx + $w * 0.22), [float]($t + $h * 0.07), [float]($r - $w * 0.12), [float]($t + $h * 0.09), [float]$r, [float]($t + $h * 0.10))
  $p.AddLine([float]$r, [float]($t + $h * 0.10), [float]$r, [float]($t + $h * 0.46))
  $p.AddBezier([float]$r, [float]($t + $h * 0.46), [float]$r, [float]($t + $h * 0.74), [float]($cx + $w * 0.20), [float]($b - $h * 0.08), [float]$cx, [float]$b)
  $p.AddBezier([float]$cx, [float]$b, [float]($cx - $w * 0.20), [float]($b - $h * 0.08), [float]$l, [float]($t + $h * 0.74), [float]$l, [float]($t + $h * 0.46))
  $p.AddLine([float]$l, [float]($t + $h * 0.46), [float]$l, [float]($t + $h * 0.10))
  $p.AddBezier([float]$l, [float]($t + $h * 0.10), [float]($l + $w * 0.12), [float]($t + $h * 0.09), [float]($cx - $w * 0.22), [float]($t + $h * 0.07), [float]$cx, [float]$t)
  $p.CloseFigure()
  # Eye (almond), centred a little above the shield's middle
  $ey = $cy - $h * 0.04; $ew = $w * 0.66; $eh = $h * 0.20
  $el = $cx - $ew / 2; $er = $cx + $ew / 2
  $p.StartFigure()
  $p.AddBezier([float]$el, [float]$ey, [float]($cx - $ew * 0.22), [float]($ey - $eh * 1.05), [float]($cx + $ew * 0.22), [float]($ey - $eh * 1.05), [float]$er, [float]$ey)
  $p.AddBezier([float]$er, [float]$ey, [float]($cx + $ew * 0.22), [float]($ey + $eh * 1.05), [float]($cx - $ew * 0.22), [float]($ey + $eh * 1.05), [float]$el, [float]$ey)
  $p.CloseFigure()
  $pupilR = $h * 0.085
  return @{ Path = $p; Pupil = [System.Drawing.RectangleF]::new([float]($cx - $pupilR), [float]($ey - $pupilR), [float]($pupilR * 2), [float]($pupilR * 2)) }
}

function New-Canvas([int]$n) {
  $bmp = New-Object System.Drawing.Bitmap $n, $n, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.Clear([System.Drawing.Color]::Transparent)
  return @{ Bmp = $bmp; G = $g }
}

function Draw-Glyph($g, [double]$cx, [double]$cy, [double]$size, [System.Drawing.Color]$color) {
  $glyph = New-Glyph $cx $cy $size
  $brush = New-Object System.Drawing.SolidBrush $color
  $g.FillPath($brush, $glyph.Path)
  $g.FillEllipse($brush, $glyph.Pupil)
  $brush.Dispose(); $glyph.Path.Dispose()
}

function Fill-Gradient($g, [int]$n) {
  $rect = New-Object System.Drawing.Rectangle 0, 0, $n, $n
  $grad = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect, $blueTop, $blueBottom, ([System.Drawing.Drawing2D.LinearGradientMode]::Vertical)
  $g.FillRectangle($grad, $rect)
  $grad.Dispose()
}

function Save($c, [string]$name) {
  $path = Join-Path $out $name
  $c.Bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $c.G.Dispose(); $c.Bmp.Dispose()
  "wrote $name"
}

$white = [System.Drawing.Color]::White

# 1. Full icon (store listings, legacy launchers): gradient square with the glyph.
$c = New-Canvas 1024; Fill-Gradient $c.G 1024; Draw-Glyph $c.G 512 520 560 $white; Save $c 'icon.png'
# 2. Adaptive icon: background gradient, and the glyph inside the 66% safe zone on transparent.
$c = New-Canvas 1024; Fill-Gradient $c.G 1024; Save $c 'android-icon-background.png'
$c = New-Canvas 1024; Draw-Glyph $c.G 512 520 430 $white; Save $c 'android-icon-foreground.png'
$c = New-Canvas 1024; Draw-Glyph $c.G 512 520 430 $white; Save $c 'android-icon-monochrome.png'
# 3. Splash: white glyph on transparent (shown on the blue splash background).
$c = New-Canvas 512; Draw-Glyph $c.G 256 260 440 $white; Save $c 'splash-icon.png'
# 4. Notification small icon: white on transparent (Android uses only its alpha).
$c = New-Canvas 96; Draw-Glyph $c.G 48 49 84 $white; Save $c 'notification-icon.png'
# 5. Favicon and a 512 px copy for listings.
$c = New-Canvas 48; Fill-Gradient $c.G 48; Draw-Glyph $c.G 24 24.5 28 $white; Save $c 'favicon.png'
$c = New-Canvas 512; Fill-Gradient $c.G 512; Draw-Glyph $c.G 256 260 280 $white; Save $c 'icon-512.png'
