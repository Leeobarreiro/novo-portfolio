param([string]$Dir, [int]$Color = 1, [int]$Passes = 24, [int]$Size = 1024)
# Preenche as frestas pretas entre os pedaços da textura com a cor vizinha (dilatação),
# depois reduz para $Size e salva em JPEG. Assim a redução e os mipmaps não puxam preto para as bordas.
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
public static class Dilate {
  public static void Run(Bitmap bmp, int passes) {
    int w = bmp.Width, h = bmp.Height;
    var rect = new Rectangle(0, 0, w, h);
    var data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format24bppRgb);
    int stride = data.Stride;
    var px = new byte[stride * h];
    Marshal.Copy(data.Scan0, px, 0, px.Length);
    var filled = new bool[w * h];
    for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
      int i = y * stride + x * 3;
      filled[y * w + x] = px[i] + px[i + 1] + px[i + 2] > 6;
    }
    for (int p = 0; p < passes; p++) {
      var next = (bool[])filled.Clone();
      for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
        if (filled[y * w + x]) continue;
        int r = 0, g = 0, b = 0, n = 0;
        for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
          int nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h || !filled[ny * w + nx]) continue;
          int j = ny * stride + nx * 3;
          b += px[j]; g += px[j + 1]; r += px[j + 2]; n++;
        }
        if (n == 0) continue;
        int k = y * stride + x * 3;
        px[k] = (byte)(b / n); px[k + 1] = (byte)(g / n); px[k + 2] = (byte)(r / n);
        next[y * w + x] = true;
      }
      filled = next;
    }
    Marshal.Copy(px, 0, data.Scan0, px.Length);
    bmp.UnlockBits(data);
  }
}
'@

$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$params = New-Object System.Drawing.Imaging.EncoderParameters 1
$params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), ([long]90)

# tex-<Color> = cor (baseColor): dilata e reduz.
$src = New-Object System.Drawing.Bitmap (Join-Path $Dir "tex-$Color.png")
$bitmap = $src.Clone((New-Object System.Drawing.Rectangle 0, 0, $src.Width, $src.Height), [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
$src.Dispose()
[Dilate]::Run($bitmap, $Passes)
$out = New-Object System.Drawing.Bitmap $Size, $Size
$g = [System.Drawing.Graphics]::FromImage($out)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$g.DrawImage($bitmap, 0, 0, $Size, $Size)
$out.Save((Join-Path $Dir "tex-$Color.jpg"), $codec, $params)
$g.Dispose(); $out.Dispose(); $bitmap.Dispose()

# As outras texturas (relevo, metal/rugosidade) deixam de ser usadas: viram imagens mínimas para não pesar no arquivo.
foreach ($png in Get-ChildItem $Dir -Filter 'tex-*.png' | Where-Object { $_.BaseName -ne "tex-$Color" }) {
  $tiny = New-Object System.Drawing.Bitmap 4, 4
  $tiny.Save((Join-Path $Dir ($png.BaseName + '.jpg')), $codec, $params)
  $tiny.Dispose()
}
Get-ChildItem $Dir -Filter *.jpg | Select-Object Name, Length
