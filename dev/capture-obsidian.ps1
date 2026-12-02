param(
  [string]$OutFile = "assets\screens\obsidian.png"
)

Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Text;

public class Win32Cap {
    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

    [DllImport("user32.dll")]
    public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

    [DllImport("user32.dll")]
    public static extern bool IsWindowVisible(IntPtr hWnd);

    [DllImport("user32.dll")]
    public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);

    [DllImport("user32.dll")]
    public static extern bool SetForegroundWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

    [StructLayout(LayoutKind.Sequential)]
    public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }
}
"@

$script:target = [IntPtr]::Zero
$script:title = ""

$cb = [Win32Cap+EnumWindowsProc]{
    param($hWnd, $lParam)
    $sb = New-Object System.Text.StringBuilder 512
    [void][Win32Cap]::GetWindowText($hWnd, $sb, 512)
    $title = $sb.ToString()
    if ($title -match "Obsidian \d" -and $title -notmatch "Firefox|Chrome|Edge|Brave|Opera") {
        $script:target = $hWnd
        $script:title = $title
        return $false
    }
    return $true
}

[void][Win32Cap]::EnumWindows($cb, [IntPtr]::Zero)

if ($script:target -eq [IntPtr]::Zero) {
    Write-Output "NO_OBSIDIAN_WINDOW"
    exit 1
}

Write-Output "FOUND: $($script:title)"

[void][Win32Cap]::ShowWindow($script:target, 9)
Start-Sleep -Milliseconds 600
[void][Win32Cap]::ShowWindow($script:target, 3)
[void][Win32Cap]::SetForegroundWindow($script:target)
Start-Sleep -Milliseconds 1200

$rect = New-Object Win32Cap+RECT
[void][Win32Cap]::GetWindowRect($script:target, [ref]$rect)
$w = $rect.Right - $rect.Left
$h = $rect.Bottom - $rect.Top
Write-Output "RECT: $($rect.Left),$($rect.Top) ${w}x${h}"

if ($rect.Left -lt -10000 -or $w -lt 200) {
    Write-Output "MINIMIZED_CANNOT_RESTORE"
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
