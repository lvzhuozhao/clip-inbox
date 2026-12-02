Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Text;

public class WinList {
    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);
    [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }
}
"@

$fg = [WinList]::GetForegroundWindow()
$sb = New-Object System.Text.StringBuilder 512
[void][WinList]::GetWindowText($fg, $sb, 512)
Write-Output "FOREGROUND: $($sb.ToString())"

$cb = [WinList+EnumWindowsProc]{
    param($hWnd, $lParam)
    $sb = New-Object System.Text.StringBuilder 512
    [void][WinList]::GetWindowText($hWnd, $sb, 512)
    $title = $sb.ToString()
    if ($title -match "Obsidian \d") {
        $r = New-Object WinList+RECT
        [void][WinList]::GetWindowRect($hWnd, [ref]$r)
        $vis = [WinList]::IsWindowVisible($hWnd)
        Write-Output ("HWND={0} visible={1} rect={2},{3} {4}x{5} title={6}" -f $hWnd, $vis, $r.Left, $r.Top, ($r.Right - $r.Left), ($r.Bottom - $r.Top), $title)
    }
    return $true
}
[void][WinList]::EnumWindows($cb, [IntPtr]::Zero)
