param(
  [string]$OutFile = "assets\screens\obsidian.png"
)

Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Text;

public class Win32Shot {
    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

    [DllImport("user32.dll")]
    public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

    [DllImport("user32.dll")]
    public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);

    [StructLayout(LayoutKind.Sequential)]
    public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }
}
"@

$script:target = [IntPtr]::Zero
$script:title = ""

$cb = [Win32Shot+EnumWindowsProc]{
    param($hWnd, $lParam)
    $sb = New-Object System.Text.StringBuilder 512
    [void][Win32Shot]::GetWindowText($hWnd, $sb, 512)
    $title = $sb.ToString()
    if ($title -match "Obsidian \d" -and $title -notmatch "Firefox|Chrome|Edge|Brave|Opera") {
        $script:target = $hWnd
        $script:title = $title
        return $false
    }
    return $true
}

[void][Win32Shot]::EnumWindows($cb, [IntPtr]::Zero)

if ($script:target -eq [IntPtr]::Zero) {
    Write-Output "NO_OBSIDIAN_WINDOW"
    exit 1
}

$rect = New-Object Win32Shot+RECT
[void][Win32Shot]::GetWindowRect($script:target, [ref]$rect)
$w = $rect.Right - $rect.Left
$h = $rect.Bottom - $rect.Top
Write-Output "TITLE: $($script:title)"
Write-Output "RECT: $($rect.Left),$($rect.Top) ${w}x${h}"

if ($rect.Left -lt -10000 -or $w -lt 200 -or $h -lt 200) {
    Write-Output "WINDOW_NOT_VISIBLE"
    exit 2
}

Add-Type -AssemblyName System.Drawing
$bmp = New-Object System.Drawing.Bitmap($w, $h)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.CopyFromScreen($rect.Left, $rect.Top, 0, 0, (New-Object System.Drawing.Size($w, $h)))
$g.Dispose()

$full = Join-Path (Get-Location) $OutFile
$dir = Split-Path $full -Parent
if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Force $dir | Out-Null }
$bmp.Save($full, [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()
Write-Output "SAVED: $full"
