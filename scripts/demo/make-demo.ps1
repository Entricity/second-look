# Builds the captioned demo video from screen recordings.
# Each segment: a 1920x1080 frame (logo, step label, headline, body text) with the phone recording on the left.
# Usage: powershell -NoProfile -ExecutionPolicy Bypass -File make-demo.ps1 -Clips <dir with clip mp4s> -Out <demo.mp4>
param([Parameter(Mandatory = $true)][string]$Clips, [Parameter(Mandatory = $true)][string]$Out, [switch]$FramesOnly,
  [string]$SegmentsFile = (Join-Path $PSScriptRoot 'segments.json'))
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$work = Join-Path $Clips 'build'
New-Item -ItemType Directory -Force -Path $work | Out-Null
$segments = Get-Content $SegmentsFile -Raw -Encoding UTF8 | ConvertFrom-Json
$dot = [string][char]0x00B7
$logoPath = Join-Path $PSScriptRoot '..\..\assets\images\icon-512.png'
$W = 1920; $H = 1080
# Phone area: the recording is 1080x2400 (or 720x1600), shown 423x940 inside a bezel.
$phoneW = 423; $phoneH = 940; $phoneX = 300; $phoneY = 70; $pad = 14

function Color([string]$hex, [int]$a = 255) {
  $h = $hex.TrimStart('#')
  [System.Drawing.Color]::FromArgb($a, [Convert]::ToInt32($h.Substring(0, 2), 16), [Convert]::ToInt32($h.Substring(2, 2), 16), [Convert]::ToInt32($h.Substring(4, 2), 16))
}

function RoundedRect([float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $p.AddArc($x, $y, 2 * $r, 2 * $r, 180, 90)
  $p.AddArc($x + $w - 2 * $r, $y, 2 * $r, 2 * $r, 270, 90)
  $p.AddArc($x + $w - 2 * $r, $y + $h - 2 * $r, 2 * $r, 2 * $r, 0, 90)
  $p.AddArc($x, $y + $h - 2 * $r, 2 * $r, 2 * $r, 90, 90)
  $p.CloseFigure()
  $p
}

function New-Frame($seg, [string]$path, [bool]$withPhone) {
  $bmp = New-Object System.Drawing.Bitmap $W, $H
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'; $g.TextRenderingHint = 'AntiAliasGridFit'; $g.InterpolationMode = 'HighQualityBicubic'
  # Background: dark gradient with a soft blue glow.
  $bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush (New-Object System.Drawing.Rectangle 0, 0, $W, $H), (Color '#0A1424'), (Color '#0F2142'), ([System.Drawing.Drawing2D.LinearGradientMode]::ForwardDiagonal)
  $g.FillRectangle($bg, 0, 0, $W, $H)
  $glowPath = New-Object System.Drawing.Drawing2D.GraphicsPath
  $glowPath.AddEllipse(-200, -150, 1300, 1400)
  $glow = New-Object System.Drawing.Drawing2D.PathGradientBrush $glowPath
  $glow.CenterColor = Color '#208AEF' 70
  $glow.SurroundColors = @((Color '#208AEF' 0))
  $g.FillPath($glow, $glowPath)

  $white = New-Object System.Drawing.SolidBrush (Color '#FFFFFF')
  $muted = New-Object System.Drawing.SolidBrush (Color '#B8C4D6')
  $dim = New-Object System.Drawing.SolidBrush (Color '#7F8EA6')
  $blue = New-Object System.Drawing.SolidBrush (Color '#5AAEFF')
  # Typographic format: no GDI+ side padding, so the headline lines up with the body text.
  $fmt = [System.Drawing.StringFormat]::GenericTypographic.Clone()
  $fmt.Trimming = 'Word'

  if ($withPhone) {
    $bezel = RoundedRect ($phoneX - $pad) ($phoneY - $pad) ($phoneW + 2 * $pad) ($phoneH + 2 * $pad) 46
    $g.FillPath((New-Object System.Drawing.SolidBrush (Color '#05080F')), $bezel)
    $g.DrawPath((New-Object System.Drawing.Pen (Color '#2B3A55'), 3), $bezel)
    $textX = 860; $textW = 960
  } else {
    $textX = 260; $textW = 1400
  }

  # Brand row
  $logo = [System.Drawing.Image]::FromFile((Resolve-Path $logoPath))
  $logoY = if ($withPhone) { 110 } else { 300 }
  $g.DrawImage($logo, $textX, $logoY, 76, 76)
  $logo.Dispose()
  $brandFont = New-Object System.Drawing.Font 'Segoe UI Semibold', 30, ([System.Drawing.FontStyle]::Regular), ([System.Drawing.GraphicsUnit]::Pixel)
  $g.DrawString('Second Look', $brandFont, $white, ($textX + 96), ($logoY + 18))

  $y = if ($withPhone) { 300 } else { 440 }
  if ($seg.step) {
    $stepFont = New-Object System.Drawing.Font 'Segoe UI Semibold', 26, ([System.Drawing.FontStyle]::Regular), ([System.Drawing.GraphicsUnit]::Pixel)
    $g.DrawString($seg.step.ToUpper(), $stepFont, $blue, $textX, $y)
    $y += 52
  }
  $titleSize = if ($withPhone) { 62 } else { 84 }
  $titleFont = New-Object System.Drawing.Font 'Segoe UI', $titleSize, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
  $titleBox = New-Object System.Drawing.RectangleF $textX, $y, $textW, 400
  $titleSz = $g.MeasureString($seg.title, $titleFont, $textW, $fmt)
  $g.DrawString($seg.title, $titleFont, $white, $titleBox, $fmt)
  $y += [Math]::Ceiling($titleSz.Height) + 24
  if ($seg.body) {
    $bodyFont = New-Object System.Drawing.Font 'Segoe UI', 34, ([System.Drawing.FontStyle]::Regular), ([System.Drawing.GraphicsUnit]::Pixel)
    $g.DrawString($seg.body, $bodyFont, $muted, (New-Object System.Drawing.RectangleF $textX, $y, $textW, 420), $fmt)
  }
  $footFont = New-Object System.Drawing.Font 'Segoe UI', 24, ([System.Drawing.FontStyle]::Regular), ([System.Drawing.GraphicsUnit]::Pixel)
  $foot = "Onchain data: CoinGecko API  $dot  Wallet: Solana Mobile Wallet Adapter  $dot  Swaps: Jupiter"
  $g.DrawString($foot, $footFont, $dim, $textX, 1010)
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}

$ffmpeg = (Get-Command ffmpeg -ErrorAction SilentlyContinue).Source
if (-not $ffmpeg) { $ffmpeg = Get-ChildItem "$env:LOCALAPPDATA\Microsoft\WinGet\Packages" -Recurse -Filter ffmpeg.exe | Select-Object -First 1 -ExpandProperty FullName }
$list = @()
$total = 0.0
$i = 0
foreach ($seg in $segments) {
  $i++
  $frame = Join-Path $work ("frame{0:D2}.png" -f $i)
  $segOut = Join-Path $work ("seg{0:D2}.mp4" -f $i)
  $hasClip = [bool]$seg.clip
  New-Frame $seg $frame $hasClip
  if ($FramesOnly) { continue }
  $speed = if ($seg.speed) { [double]$seg.speed } else { 1.0 }
  if ($hasClip) {
    # The parts of the recording to keep: "cuts" ([[start, end], ...]) or one "start" + "duration" range.
    # (Assigned inside the branches: an if-expression would unroll a single [start, end] pair into two numbers.)
    if ($seg.cuts) { $cuts = @($seg.cuts) } else { $cuts = @(, @([double]$seg.start, ([double]$seg.start + [double]$seg.duration * $speed))) }
    $kept = 0.0
    foreach ($c in $cuts) { $kept += [double]$c[1] - [double]$c[0] }
    # "hold": seconds to keep showing the clip's last frame (the overlay repeats it once the clip ends).
    $hold = if ($seg.hold) { [double]$seg.hold } else { 0.0 }
    $d = [Math]::Round($kept / $speed + $hold, 2)
  } else {
    $d = [double]$seg.duration
  }
  $total += $d
  $fadeOut = [Math]::Max(0, $d - 0.35)
  $fades = "fade=t=in:st=0:d=0.35,fade=t=out:st=${fadeOut}:d=0.35,format=yuv420p"
  if ($hasClip) {
    $clip = Join-Path $Clips $seg.clip
    # Screen recordings have a variable frame rate (no frames while the screen is still), so make it 30 fps first.
    $n = $cuts.Count
    $labels = (0..($n - 1) | ForEach-Object { "[c$_]" }) -join ''
    $parts = (0..($n - 1) | ForEach-Object { "[c$_]trim=start=$($cuts[$_][0]):end=$($cuts[$_][1]),setpts=PTS-STARTPTS[t$_]" }) -join ';'
    $joined = (0..($n - 1) | ForEach-Object { "[t$_]" }) -join ''
    $vf = "[1:v]fps=30,split=$n$labels;$parts;${joined}concat=n=${n}:v=1:a=0[cat];" +
      "[cat]setpts=PTS/$speed,scale=${phoneW}:${phoneH}:flags=lanczos,setsar=1[ph];" +
      "[0:v][ph]overlay=${phoneX}:${phoneY}:eof_action=repeat,$fades[v]"
    & $ffmpeg -hide_banner -loglevel error -y -loop 1 -framerate 30 -i $frame -i $clip -f lavfi -t $d -i anullsrc=r=48000:cl=stereo `
      -filter_complex $vf -map '[v]' -map 2:a -t $d -r 30 -c:v libx264 -preset medium -crf 18 -c:a aac -b:a 128k $segOut
  } else {
    & $ffmpeg -hide_banner -loglevel error -y -loop 1 -framerate 30 -i $frame -f lavfi -t $d -i anullsrc=r=48000:cl=stereo `
      -vf $fades -t $d -r 30 -c:v libx264 -preset medium -crf 18 -c:a aac -b:a 128k $segOut
  }
  if ($LASTEXITCODE -ne 0) { throw "ffmpeg failed on segment $i" }
  "segment $i ($(if ($hasClip) { $seg.clip } else { 'title' })): $d s"
  $list += "file '$($segOut.Replace([char]92, [char]47))'"
}
if ($FramesOnly) { "frames written to $work"; return }
$listFile = Join-Path $work 'list.txt'
$list | Out-File $listFile -Encoding ascii
& $ffmpeg -hide_banner -loglevel error -y -f concat -safe 0 -i $listFile -c copy -movflags +faststart $Out
if ($LASTEXITCODE -ne 0) { throw 'concat failed' }
"wrote $Out ($([Math]::Round($total, 1)) s)"
