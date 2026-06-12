# Generates PWA icons (PNG) matching the PineMark logo: geometric pine on deep green.
# Run:  powershell -ExecutionPolicy Bypass -File tools\make-icons.ps1
Add-Type -AssemblyName System.Drawing

$outDir = Join-Path $PSScriptRoot "..\public\icons"
New-Item -ItemType Directory -Force $outDir | Out-Null

$pine  = [System.Drawing.Color]::FromArgb(255, 30, 91, 69)    # #1E5B45
$pine2 = [System.Drawing.Color]::FromArgb(255, 24, 74, 56)    # darker corner for depth
$cream = [System.Drawing.Color]::FromArgb(255, 244, 241, 232) # #F4F1E8

# PineMark path points in a 64x64 box: M32 10 L43 26 H37 L46 39 H39 L48 52 H16 L25 39 H18 L27 26 H21 Z
$treePts = @(
  @(32,10), @(43,26), @(37,26), @(46,39), @(39,39), @(48,52),
  @(16,52), @(25,39), @(18,39), @(27,26), @(21,26)
)

function Draw-Icon([int]$size, [string]$path, [bool]$rounded, [double]$treeScale) {
  $bmp = New-Object System.Drawing.Bitmap($size, $size)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.Clear([System.Drawing.Color]::Transparent)

  # Background: subtle two-tone diagonal gradient
  $rect = New-Object System.Drawing.Rectangle(0, 0, $size, $size)
  $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, $pine, $pine2, 55.0)

  if ($rounded) {
    $r = [int]($size * 0.235)
    $gp = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = $r * 2
    $gp.AddArc(0, 0, $d, $d, 180, 90)
    $gp.AddArc($size - $d, 0, $d, $d, 270, 90)
    $gp.AddArc($size - $d, $size - $d, $d, $d, 0, 90)
    $gp.AddArc(0, $size - $d, $d, $d, 90, 90)
    $gp.CloseFigure()
    $g.FillPath($brush, $gp)
    $gp.Dispose()
  } else {
    $g.FillRectangle($brush, $rect)
  }

  # Tree (centered, scaled)
  $scale = $size / 64.0 * $treeScale
  $offset = ($size - 64.0 * $scale) / 2.0
  $pts = New-Object 'System.Drawing.PointF[]' $treePts.Count
  for ($i = 0; $i -lt $treePts.Count; $i++) {
    $pts[$i] = New-Object System.Drawing.PointF(($treePts[$i][0] * $scale + $offset), ($treePts[$i][1] * $scale + $offset))
  }
  $treeBrush = New-Object System.Drawing.SolidBrush($cream)
  $g.FillPolygon($treeBrush, $pts)

  # Trunk: x 29.5 y 48 w 5 h 8, rx ~1.5
  $tx = 29.5 * $scale + $offset; $ty = 48 * $scale + $offset
  $tw = 5 * $scale; $th = 8 * $scale; $tr = 1.5 * $scale
  $trunk = New-Object System.Drawing.Drawing2D.GraphicsPath
  $trunk.AddArc($tx, $ty, $tr * 2, $tr * 2, 180, 90)
  $trunk.AddArc($tx + $tw - $tr * 2, $ty, $tr * 2, $tr * 2, 270, 90)
  $trunk.AddArc($tx + $tw - $tr * 2, $ty + $th - $tr * 2, $tr * 2, $tr * 2, 0, 90)
  $trunk.AddArc($tx, $ty + $th - $tr * 2, $tr * 2, $tr * 2, 90, 90)
  $trunk.CloseFigure()
  $g.FillPath($treeBrush, $trunk)

  $g.Dispose()
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  $brush.Dispose(); $treeBrush.Dispose(); $trunk.Dispose()
  Write-Output ("  {0}  ({1}x{1})" -f (Split-Path $path -Leaf), $size)
}

Write-Output "Generating Portage icons..."
Draw-Icon 192 (Join-Path $outDir "icon-192.png")          $true  0.92
Draw-Icon 512 (Join-Path $outDir "icon-512.png")          $true  0.92
Draw-Icon 512 (Join-Path $outDir "icon-maskable-512.png") $false 0.62
Draw-Icon 180 (Join-Path $outDir "apple-touch-icon.png")  $false 0.80
Write-Output "Done."
