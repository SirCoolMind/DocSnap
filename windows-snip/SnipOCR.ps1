#Requires -Version 5.1
<#
.SYNOPSIS
    SnipOCR - drag a box anywhere on screen, get the text in it.

.DESCRIPTION
    Sits in the system tray. Press the hotkey (default Ctrl+Alt+O), drag a
    rectangle, and the text inside is recognised and copied to the clipboard.

    Two engines, switchable from the tray menu:
      Windows    - the OCR built into Windows (Windows.Media.Ocr). Default.
      Tesseract  - open-source, 100+ languages. Needs Tesseract installed.

    Privacy: both engines run entirely on this machine. Snipping makes no
    network calls and never writes screenshots to disk - the captured image
    lives only in memory (Tesseract receives it over a pipe) and is discarded
    after recognition. The only network access is -AddLanguage, which you run
    yourself to download a Tesseract language model.

.EXAMPLE
    .\SnipOCR.ps1                     # run in the tray
    .\SnipOCR.ps1 -Hotkey 'Ctrl+Shift+T'
    .\SnipOCR.ps1 -Engine Tesseract -Language 'eng+chi_sim'
    .\SnipOCR.ps1 -AddLanguage chi_sim, jpn, ara   # download Tesseract languages
    .\SnipOCR.ps1 -Image receipt.jpg  # OCR an image file, print the text
    .\SnipOCR.ps1 -Install            # start with Windows + Start Menu entry
    .\SnipOCR.ps1 -Uninstall
#>
[CmdletBinding()]
param(
    [string]$Hotkey = 'Ctrl+Alt+O',
    [ValidateSet('Windows', 'Tesseract')]
    [string]$Engine,
    [string]$Language,
    [string]$TesseractPath,
    [string[]]$AddLanguage,
    [string]$Image,
    [switch]$Install,
    [switch]$Uninstall
)

$ErrorActionPreference = 'Stop'
$AppName = 'SnipOCR'

# ----------------------------------------------------------------- settings --

# Engine and language choices persist between runs; command-line values win.
$SettingsPath = Join-Path $env:APPDATA "$AppName\settings.json"
$Settings = @{ Engine = 'Windows'; Language = 'eng' }
if (Test-Path $SettingsPath) {
    try {
        $saved = Get-Content $SettingsPath -Raw | ConvertFrom-Json
        foreach ($k in 'Engine', 'Language') { if ($saved.$k) { $Settings[$k] = $saved.$k } }
    } catch { }
}
if ($Engine) { $Settings.Engine = $Engine }
if ($Language) { $Settings.Language = $Language }

function Save-Settings {
    $null = New-Item -ItemType Directory -Force (Split-Path $SettingsPath)
    $Settings | ConvertTo-Json | Set-Content $SettingsPath -Encoding UTF8
}

# ---------------------------------------------------------------- Tesseract --

# Languages added with -AddLanguage live here, so Program Files needs no admin rights.
$UserTessdata = Join-Path $env:LOCALAPPDATA "$AppName\tessdata"

function Find-Tesseract {
    @(
        $TesseractPath,
        (Get-Command tesseract -ErrorAction SilentlyContinue).Source,
        "$env:ProgramFiles\Tesseract-OCR\tesseract.exe",
        "$env:LOCALAPPDATA\Programs\Tesseract-OCR\tesseract.exe"
    ) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
}
$script:Tesseract = Find-Tesseract

function Invoke-Tesseract([string[]]$arguments, [byte[]]$stdin) {
    if (Test-Path $UserTessdata) { $arguments = @('--tessdata-dir', $UserTessdata) + $arguments }
    $psi = New-Object System.Diagnostics.ProcessStartInfo $script:Tesseract
    $psi.Arguments = ($arguments | ForEach-Object { if ($_ -match '\s') { "`"$_`"" } else { $_ } }) -join ' '
    $psi.UseShellExecute = $false
    $psi.CreateNoWindow = $true
    $psi.RedirectStandardInput = $true
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.StandardOutputEncoding = [System.Text.Encoding]::UTF8
    $p = [System.Diagnostics.Process]::Start($psi)
    try {
        $out = $p.StandardOutput.ReadToEndAsync()
        $err = $p.StandardError.ReadToEndAsync()
        if ($stdin) { $p.StandardInput.BaseStream.Write($stdin, 0, $stdin.Length) }
        $p.StandardInput.Close()
        $p.WaitForExit()
        if ($p.ExitCode -ne 0) { throw "Tesseract failed: $($err.Result.Trim())" }
        $out.Result
    }
    finally { $p.Dispose() }
}

function Get-TesseractLanguages {
    if (-not $script:Tesseract) { return @() }
    # First line is a "List of available languages ..." header; osd is orientation data, not a language.
    @((Invoke-Tesseract @('--list-langs')) -split '\r?\n' | Select-Object -Skip 1 |
        ForEach-Object { $_.Trim() } | Where-Object { $_ -and $_ -ne 'osd' } | Sort-Object)
}

function Invoke-TesseractOcr([System.Drawing.Bitmap]$bitmap) {
    if (-not $script:Tesseract) {
        throw 'Tesseract is not installed. Install it (winget install UB-Mannheim.TesseractOCR) or switch the engine back to Windows.'
    }
    $ms = New-Object System.IO.MemoryStream
    try { $bitmap.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png); $png = $ms.ToArray() }
    finally { $ms.Dispose() }
    $text = Invoke-Tesseract @('stdin', 'stdout', '-l', $Settings.Language, '--psm', '3') $png
    ($text.Trim() -split '\r?\n') -join "`r`n"
}

if ($AddLanguage) {
    if (-not $script:Tesseract) { throw 'Install Tesseract first: winget install UB-Mannheim.TesseractOCR' }
    if (-not (Test-Path $UserTessdata)) {
        # Tesseract reads one tessdata folder, so start ours with the languages that came with the install.
        $null = New-Item -ItemType Directory -Force $UserTessdata
        Copy-Item (Join-Path (Split-Path $script:Tesseract) 'tessdata\*.traineddata') $UserTessdata
    }
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $ProgressPreference = 'SilentlyContinue'
    foreach ($code in $AddLanguage) {
        if ($code -notmatch '^[A-Za-z_]+$') { throw "'$code' is not a Tesseract language code (e.g. chi_sim, jpn, ara)." }
        $dest = Join-Path $UserTessdata "$code.traineddata"
        Write-Host "Downloading $code ..."
        Invoke-WebRequest "https://github.com/tesseract-ocr/tessdata/raw/main/$code.traineddata" -OutFile "$dest.part" -UseBasicParsing
        Move-Item -Force "$dest.part" $dest
    }
    Write-Host "Installed languages: $((Get-TesseractLanguages) -join ', ')"
    return
}

# ---------------------------------------------------------------- shortcuts --

function Get-ShortcutPaths {
    @(
        (Join-Path ([Environment]::GetFolderPath('Startup')) "$AppName.lnk"),
        (Join-Path ([Environment]::GetFolderPath('Programs')) "$AppName.lnk")
    )
}

if ($Uninstall) {
    foreach ($path in Get-ShortcutPaths) {
        if (Test-Path $path) { Remove-Item $path; Write-Host "Removed $path" }
    }
    return
}

# ------------------------------------------------------------------ WinRT OCR --

Add-Type -AssemblyName System.Runtime.WindowsRuntime, System.Windows.Forms, System.Drawing
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Foundation, ContentType = WindowsRuntime]

$script:AsTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and
    $_.GetParameters().Count -eq 1 -and
    $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
} | Select-Object -First 1

function Wait-WinRt($operation, [Type]$resultType) {
    $task = $script:AsTask.MakeGenericMethod($resultType).Invoke($null, @($operation))
    $null = $task.Wait(-1)
    $task.Result
}

function Invoke-WindowsOcr([System.Drawing.Bitmap]$bitmap) {
    if (-not $script:WinEngine) {
        $script:WinEngine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
        if (-not $script:WinEngine) {
            throw 'No Windows OCR language is installed. Add one under Settings > Time & language > Language (with "Optical character recognition").'
        }
    }
    $ms = New-Object System.IO.MemoryStream
    try {
        $bitmap.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
        $null = $ms.Seek(0, 'Begin')
        $stream = [System.IO.WindowsRuntimeStreamExtensions]::AsRandomAccessStream($ms)
        $decoder = Wait-WinRt ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
        $soft = Wait-WinRt ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
        $result = Wait-WinRt ($script:WinEngine.RecognizeAsync($soft)) ([Windows.Media.Ocr.OcrResult])
        $soft.Dispose()
        ($result.Lines | ForEach-Object { $_.Text }) -join "`r`n"
    }
    finally { $ms.Dispose() }
}

function Read-Text([System.Drawing.Bitmap]$bitmap) {
    if ($Settings.Engine -eq 'Tesseract') { Invoke-TesseractOcr $bitmap } else { Invoke-WindowsOcr $bitmap }
}

function Get-EngineLabel {
    if ($Settings.Engine -eq 'Tesseract') { "Tesseract ($($Settings.Language))" } else { 'Windows OCR' }
}

# Both engines read small on-screen UI text noticeably better when it is enlarged first.
function Get-OcrScale([int]$width, [int]$height) {
    $max = [Windows.Media.Ocr.OcrEngine]::MaxImageDimension
    $longest = [Math]::Max($width, $height)
    if ($longest * 3 -le $max -and $height -le 120) { return 3 }
    if ($longest * 2 -le $max) { return 2 }
    return 1
}

if ($Image) {
    # Photos and scans are usually large enough already; only screen snips get enlarged.
    $bmp = New-Object System.Drawing.Bitmap (Resolve-Path $Image).Path
    try { Read-Text $bmp }
    finally { $bmp.Dispose() }
    return
}

# ----------------------------------------------------- native helpers (C#) --

Add-Type -ReferencedAssemblies System.Windows.Forms, System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace SnipOcr {
    public static class Native {
        [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr value);
        [DllImport("user32.dll")] static extern bool SetProcessDPIAware();

        // Work in physical pixels so the selection matches the capture on scaled displays.
        public static void EnableDpiAwareness() {
            try { if (SetProcessDpiAwarenessContext(new IntPtr(-4))) return; }
            catch (EntryPointNotFoundException) { }
            SetProcessDPIAware();
        }

        public static Bitmap CaptureVirtualScreen() {
            Rectangle b = SystemInformation.VirtualScreen;
            var bmp = new Bitmap(b.Width, b.Height, PixelFormat.Format32bppArgb);
            using (var g = Graphics.FromImage(bmp)) g.CopyFromScreen(b.Location, Point.Empty, b.Size);
            return bmp;
        }

        public static Bitmap Crop(Bitmap src, Rectangle r, int scale) {
            var bmp = new Bitmap(r.Width * scale, r.Height * scale, PixelFormat.Format32bppArgb);
            using (var g = Graphics.FromImage(bmp)) {
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                g.DrawImage(src, new Rectangle(0, 0, bmp.Width, bmp.Height), r, GraphicsUnit.Pixel);
            }
            return bmp;
        }

        // The app's logo: a blue tile with snip-selection corner brackets around a "T".
        public static Bitmap DrawLogo(int size) {
            var bmp = new Bitmap(size, size, PixelFormat.Format32bppArgb);
            using (var g = Graphics.FromImage(bmp)) {
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
                float s = size, r = s * 0.22f;
                using (var tile = new GraphicsPath()) {
                    tile.AddArc(0, 0, r * 2, r * 2, 180, 90);
                    tile.AddArc(s - r * 2 - 1, 0, r * 2, r * 2, 270, 90);
                    tile.AddArc(s - r * 2 - 1, s - r * 2 - 1, r * 2, r * 2, 0, 90);
                    tile.AddArc(0, s - r * 2 - 1, r * 2, r * 2, 90, 90);
                    tile.CloseFigure();
                    using (var bg = new LinearGradientBrush(new PointF(0, 0), new PointF(0, s),
                        Color.FromArgb(32, 146, 236), Color.FromArgb(0, 96, 186)))
                        g.FillPath(bg, tile);
                }
                // Brackets turn to mush below 24px, so tiny sizes get just a bigger "T".
                bool brackets = size >= 24;
                float pad = s * 0.17f, arm = s * 0.22f, w = Math.Max(1.5f, s / 14f);
                float a = pad, b = s - pad;
                if (brackets) using (var pen = new Pen(Color.White, w) { StartCap = LineCap.Square, EndCap = LineCap.Square }) {
                    g.DrawLines(pen, new[] { new PointF(a, a + arm), new PointF(a, a), new PointF(a + arm, a) });
                    g.DrawLines(pen, new[] { new PointF(b - arm, a), new PointF(b, a), new PointF(b, a + arm) });
                    g.DrawLines(pen, new[] { new PointF(b, b - arm), new PointF(b, b), new PointF(b - arm, b) });
                    g.DrawLines(pen, new[] { new PointF(a + arm, b), new PointF(a, b), new PointF(a, b - arm) });
                }
                using (var font = new Font("Segoe UI", s * (brackets ? 0.46f : 0.78f), FontStyle.Bold, GraphicsUnit.Pixel))
                using (var sf = new StringFormat { Alignment = StringAlignment.Center, LineAlignment = StringAlignment.Center })
                    g.DrawString("T", font, Brushes.White, new RectangleF(0, s * 0.02f, s, s), sf);
            }
            return bmp;
        }

        public static Icon MakeTrayIcon() {
            using (var bmp = DrawLogo(SystemInformation.SmallIconSize.Width)) return Icon.FromHandle(bmp.GetHicon());
        }

        // Multi-size .ico: 256px as PNG, smaller sizes as 32-bit DIBs, which every Windows component reads.
        public static void WriteIco(string path, int[] sizes) {
            var images = new byte[sizes.Length][];
            for (int i = 0; i < sizes.Length; i++)
                using (var bmp = DrawLogo(sizes[i]))
                using (var ms = new System.IO.MemoryStream()) {
                    if (sizes[i] >= 256) bmp.Save(ms, ImageFormat.Png);
                    else WriteDib(ms, bmp);
                    images[i] = ms.ToArray();
                }
            using (var w = new System.IO.BinaryWriter(System.IO.File.Create(path))) {
                w.Write((short)0); w.Write((short)1); w.Write((short)sizes.Length);
                int offset = 6 + 16 * sizes.Length;
                for (int i = 0; i < sizes.Length; i++) {
                    w.Write((byte)(sizes[i] >= 256 ? 0 : sizes[i]));
                    w.Write((byte)(sizes[i] >= 256 ? 0 : sizes[i]));
                    w.Write((byte)0); w.Write((byte)0);
                    w.Write((short)1); w.Write((short)32);
                    w.Write(images[i].Length); w.Write(offset);
                    offset += images[i].Length;
                }
                foreach (var img in images) w.Write(img);
            }
        }

        static void WriteDib(System.IO.Stream stream, Bitmap bmp) {
            int n = bmp.Width, maskStride = ((n + 31) / 32) * 4;
            var w = new System.IO.BinaryWriter(stream);
            w.Write(40); w.Write(n); w.Write(n * 2);           // header; height covers colour + mask
            w.Write((short)1); w.Write((short)32); w.Write(0);  // planes, bpp, BI_RGB
            w.Write(n * n * 4); w.Write(0); w.Write(0); w.Write(0); w.Write(0);
            for (int y = n - 1; y >= 0; y--)                    // bottom-up BGRA rows
                for (int x = 0; x < n; x++) {
                    Color c = bmp.GetPixel(x, y);
                    w.Write(c.B); w.Write(c.G); w.Write(c.R); w.Write(c.A);
                }
            w.Write(new byte[maskStride * n]);                  // AND mask unused with alpha
            w.Flush();
        }
    }

    // Receives a system-wide hotkey via RegisterHotKey.
    public class HotkeyWindow : NativeWindow, IDisposable {
        [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr hWnd, int id, uint modifiers, uint vk);
        [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr hWnd, int id);
        const int WM_HOTKEY = 0x0312;
        const uint MOD_NOREPEAT = 0x4000;

        public event EventHandler Pressed;

        public HotkeyWindow() { CreateHandle(new CreateParams()); }

        public bool Register(uint modifiers, uint key) {
            return RegisterHotKey(Handle, 1, modifiers | MOD_NOREPEAT, key);
        }

        protected override void WndProc(ref Message m) {
            if (m.Msg == WM_HOTKEY && Pressed != null) Pressed(this, EventArgs.Empty);
            base.WndProc(ref m);
        }

        public void Dispose() {
            UnregisterHotKey(Handle, 1);
            DestroyHandle();
        }
    }

    // Full-screen frozen screenshot; drag to select. Esc or right-click cancels.
    public class SnipOverlay : Form {
        readonly Bitmap shot, dim;
        Point start;
        Rectangle sel;
        bool dragging;

        public Rectangle Selection { get { return sel; } }

        public SnipOverlay(Bitmap screenshot) {
            shot = screenshot;
            dim = new Bitmap(shot.Width, shot.Height, PixelFormat.Format32bppPArgb);
            using (var g = Graphics.FromImage(dim))
            using (var veil = new SolidBrush(Color.FromArgb(110, 0, 0, 0))) {
                g.DrawImageUnscaled(shot, 0, 0);
                g.FillRectangle(veil, 0, 0, dim.Width, dim.Height);
            }
            FormBorderStyle = FormBorderStyle.None;
            StartPosition = FormStartPosition.Manual;
            Bounds = SystemInformation.VirtualScreen;
            TopMost = true;
            ShowInTaskbar = false;
            KeyPreview = true;
            Cursor = Cursors.Cross;
            Text = "SnipOCR";
            SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.UserPaint, true);
        }

        protected override void OnShown(EventArgs e) { base.OnShown(e); Activate(); }

        protected override void OnKeyDown(KeyEventArgs e) {
            if (e.KeyCode == Keys.Escape) { sel = Rectangle.Empty; DialogResult = DialogResult.Cancel; }
        }

        protected override void OnMouseDown(MouseEventArgs e) {
            if (e.Button == MouseButtons.Right) { sel = Rectangle.Empty; DialogResult = DialogResult.Cancel; return; }
            if (e.Button != MouseButtons.Left) return;
            dragging = true;
            start = e.Location;
            sel = new Rectangle(start, Size.Empty);
        }

        protected override void OnMouseMove(MouseEventArgs e) {
            if (!dragging) return;
            Rectangle old = sel;
            sel = Normalize(start, e.Location);
            Invalidate(Rectangle.Inflate(Rectangle.Union(old, sel), 3, 3));
        }

        protected override void OnMouseUp(MouseEventArgs e) {
            if (!dragging || e.Button != MouseButtons.Left) return;
            dragging = false;
            sel = Rectangle.Intersect(Normalize(start, e.Location), new Rectangle(Point.Empty, shot.Size));
            DialogResult = (sel.Width >= 4 && sel.Height >= 4) ? DialogResult.OK : DialogResult.Cancel;
        }

        protected override void OnPaintBackground(PaintEventArgs e) { }

        protected override void OnPaint(PaintEventArgs e) {
            Graphics g = e.Graphics;
            g.DrawImage(dim, e.ClipRectangle, e.ClipRectangle, GraphicsUnit.Pixel);
            if (sel.Width <= 0 || sel.Height <= 0) return;
            g.DrawImage(shot, sel, sel, GraphicsUnit.Pixel);
            using (var pen = new Pen(Color.FromArgb(0, 120, 215), 2))
                g.DrawRectangle(pen, sel.X, sel.Y, sel.Width - 1, sel.Height - 1);
        }

        // Keep the overlay pinned to the virtual screen when it spans monitors with different scaling.
        protected override void WndProc(ref Message m) {
            const int WM_DPICHANGED = 0x02E0;
            if (m.Msg == WM_DPICHANGED) { m.Result = IntPtr.Zero; return; }
            base.WndProc(ref m);
        }

        static Rectangle Normalize(Point a, Point b) {
            return Rectangle.FromLTRB(Math.Min(a.X, b.X), Math.Min(a.Y, b.Y), Math.Max(a.X, b.X), Math.Max(a.Y, b.Y));
        }

        protected override void Dispose(bool disposing) {
            if (disposing) dim.Dispose();
            base.Dispose(disposing);
        }
    }
}
'@

# ------------------------------------------------------------------ install --

# SnipOCR.exe is a tiny windowless launcher for this script. It exists so that
# Task Manager's startup list shows "SnipOCR" with the app icon, rather than
# "Windows Based Script Host" for the .vbs launcher.
$LauncherSource = @'
using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Text;

[assembly: AssemblyTitle("SnipOCR")]
[assembly: AssemblyProduct("SnipOCR")]
[assembly: AssemblyDescription("Select a screen region and copy its text (offline OCR)")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

static class Launcher {
    static void Main(string[] args) {
        string dir = AppDomain.CurrentDomain.BaseDirectory;
        var cmd = new StringBuilder("-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"")
            .Append(Path.Combine(dir, "SnipOCR.ps1")).Append('"');
        foreach (string a in args) cmd.Append(" \"").Append(a.Replace("\"", "\\\"")).Append('"');
        var psi = new ProcessStartInfo(Path.Combine(Environment.SystemDirectory, @"WindowsPowerShell\v1.0\powershell.exe"), cmd.ToString());
        psi.UseShellExecute = false;
        psi.CreateNoWindow = true;
        psi.WorkingDirectory = dir;
        Process.Start(psi);
    }
}
'@

function Build-Launcher {
    $ico = Join-Path $PSScriptRoot "$AppName.ico"
    $exe = Join-Path $PSScriptRoot "$AppName.exe"
    [SnipOcr.Native]::WriteIco($ico, [int[]](16, 20, 24, 32, 40, 48, 64, 256))
    $csc = Join-Path ([Runtime.InteropServices.RuntimeEnvironment]::GetRuntimeDirectory()) 'csc.exe'
    $src = Join-Path ([IO.Path]::GetTempPath()) "$AppName-launcher.cs"
    try {
        Set-Content $src $LauncherSource -Encoding UTF8
        $out = & $csc /nologo /target:winexe /optimize+ "/out:$exe" "/win32icon:$ico" $src 2>&1
        if ($LASTEXITCODE -ne 0) { throw "Could not build $AppName.exe: $out" }
    }
    finally { Remove-Item $src -ErrorAction SilentlyContinue }
    $exe
}

if ($Install) {
    $exe = Build-Launcher
    Write-Host "Built $exe"
    $shell = New-Object -ComObject WScript.Shell
    foreach ($path in Get-ShortcutPaths) {
        $lnk = $shell.CreateShortcut($path)
        $lnk.TargetPath = $exe
        $lnk.Arguments = "-Hotkey `"$Hotkey`""
        $lnk.WorkingDirectory = $PSScriptRoot
        $lnk.IconLocation = "$exe,0"
        $lnk.Description = 'Select a screen region and copy its text (offline OCR)'
        $lnk.Save()
        Write-Host "Created $path"
    }
    # Windows remembers if a startup entry was switched off, even after the shortcut is replaced.
    $approved = Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\StartupFolder' -Name "$AppName.lnk" -ErrorAction SilentlyContinue
    if ($approved -and $approved."$AppName.lnk"[0] -ne 2) {
        Write-Warning "Start with Windows is switched off. Turn it on in Task Manager > Startup apps > $AppName (right-click > Enable)."
    }
    return
}

# ------------------------------------------------------------------- the app --

$mutex = New-Object System.Threading.Mutex($false, "Local\$AppName")
if (-not $mutex.WaitOne(0)) {
    [System.Windows.Forms.MessageBox]::Show("$AppName is already running in the system tray.", $AppName) | Out-Null
    return
}

[SnipOcr.Native]::EnableDpiAwareness()
[System.Windows.Forms.Application]::EnableVisualStyles()

function ConvertTo-HotkeyCode([string]$text) {
    $mods = 0
    $parts = $text -split '\+' | ForEach-Object { $_.Trim() }
    foreach ($m in $parts[0..($parts.Count - 2)]) {
        switch -Regex ($m) {
            '^alt$'            { $mods = $mods -bor 1 }
            '^(ctrl|control)$' { $mods = $mods -bor 2 }
            '^shift$'          { $mods = $mods -bor 4 }
            '^win$'            { $mods = $mods -bor 8 }
            default            { throw "Unknown modifier '$m' in hotkey '$text'." }
        }
    }
    $key = [System.Windows.Forms.Keys]$parts[-1]
    @{ Modifiers = [uint32]$mods; Key = [uint32]$key }
}

# --- result window: editable text, already on the clipboard ---
$resultForm = New-Object System.Windows.Forms.Form -Property @{
    Text = $AppName; Width = 520; Height = 320; TopMost = $true; KeyPreview = $true
    StartPosition = 'Manual'; MinimizeBox = $false; MaximizeBox = $false; ShowInTaskbar = $false
    FormBorderStyle = 'SizableToolWindow'
}
$textBox = New-Object System.Windows.Forms.TextBox -Property @{
    Multiline = $true; ScrollBars = 'Vertical'; Dock = 'Fill'; AcceptsReturn = $true
    Font = New-Object System.Drawing.Font('Segoe UI', 10)
}
$bar = New-Object System.Windows.Forms.FlowLayoutPanel -Property @{
    Dock = 'Bottom'; Height = 38; FlowDirection = 'RightToLeft'; Padding = '4,4,4,4'
}
$copyButton = New-Object System.Windows.Forms.Button -Property @{ Text = 'Copy'; Width = 90; Height = 28 }
$againButton = New-Object System.Windows.Forms.Button -Property @{ Text = 'Snip again'; Width = 90; Height = 28 }
$status = New-Object System.Windows.Forms.Label -Property @{ AutoSize = $true; Padding = '0,7,8,0'; ForeColor = 'DimGray' }
$bar.Controls.AddRange(@($copyButton, $againButton, $status))
$resultForm.Controls.AddRange(@($textBox, $bar))

$resultForm.add_FormClosing({ param($s, $e)
    if ($e.CloseReason -eq 'UserClosing') { $e.Cancel = $true; $resultForm.Hide() }
})
$resultForm.add_KeyDown({ param($s, $e) if ($e.KeyCode -eq 'Escape') { $resultForm.Hide() } })
$copyButton.add_Click({
    if ($textBox.Text) { [System.Windows.Forms.Clipboard]::SetText($textBox.Text); $status.Text = 'Copied' }
})
$againButton.add_Click({ $resultForm.Hide(); Start-Snip })

function Show-Result([string]$text, [System.Drawing.Rectangle]$near) {
    $textBox.Text = $text
    if ($text) {
        [System.Windows.Forms.Clipboard]::SetText($text)
        $status.Text = "Copied to clipboard - $(Get-EngineLabel)"
    } else {
        $status.Text = "No text found - $(Get-EngineLabel)"
    }
    # Place the window just below the selection, kept on the same monitor.
    $area = [System.Windows.Forms.Screen]::FromRectangle($near).WorkingArea
    $x = [Math]::Min([Math]::Max($near.Left, $area.Left), $area.Right - $resultForm.Width)
    $y = $near.Bottom + 8
    if ($y + $resultForm.Height -gt $area.Bottom) { $y = [Math]::Max($area.Top, $near.Top - $resultForm.Height - 8) }
    $resultForm.Location = New-Object System.Drawing.Point($x, $y)
    $resultForm.Show()
    $resultForm.Activate()
    $textBox.Focus() | Out-Null
    $textBox.SelectAll()
}

# --- the snip itself ---
$script:Busy = $false
function Start-Snip {
    if ($script:Busy) { return }
    $script:Busy = $true
    $shot = $null; $overlay = $null; $crop = $null
    try {
        $resultForm.Hide()
        $origin = [System.Windows.Forms.SystemInformation]::VirtualScreen.Location
        $shot = [SnipOcr.Native]::CaptureVirtualScreen()
        $overlay = New-Object SnipOcr.SnipOverlay $shot
        if ($overlay.ShowDialog() -ne 'OK') { return }
        $sel = $overlay.Selection
        $crop = [SnipOcr.Native]::Crop($shot, $sel, (Get-OcrScale $sel.Width $sel.Height))
        $text = Read-Text $crop
        $sel.Offset($origin)   # bitmap coordinates -> screen coordinates
        Show-Result $text $sel
    }
    catch {
        $tray.ShowBalloonTip(4000, $AppName, "OCR failed: $($_.Exception.Message)", 'Error')
    }
    finally {
        if ($overlay) { $overlay.Dispose() }
        if ($crop) { $crop.Dispose() }
        if ($shot) { $shot.Dispose() }
        $script:Busy = $false
    }
}

# --- tray icon ---
$tray = New-Object System.Windows.Forms.NotifyIcon -Property @{
    Icon = [SnipOcr.Native]::MakeTrayIcon(); Visible = $true
}

if ($Settings.Engine -eq 'Tesseract' -and -not $script:Tesseract) {
    $Settings.Engine = 'Windows'
    $tray.ShowBalloonTip(5000, $AppName, 'Tesseract was not found, so the Windows engine is used.', 'Warning')
}

$engineMenu = New-Object System.Windows.Forms.ToolStripMenuItem 'Engine'
$windowsItem = $engineMenu.DropDownItems.Add('Windows (built-in)', $null, { Set-Engine 'Windows' })
$tesseractItem = $engineMenu.DropDownItems.Add('Tesseract', $null, { Set-Engine 'Tesseract' })
$langMenu = New-Object System.Windows.Forms.ToolStripMenuItem 'Tesseract languages'
# Keep the list open while ticking several languages.
$langMenu.DropDown.add_Closing({ param($s, $e) if ($e.CloseReason -eq 'ItemClicked') { $e.Cancel = $true } })
$langMenu.add_DropDownOpening({ Update-LanguageMenu })

function Update-Menu {
    $windowsItem.Checked = $Settings.Engine -eq 'Windows'
    $tesseractItem.Checked = $Settings.Engine -eq 'Tesseract'
    $tesseractItem.Enabled = [bool]$script:Tesseract
    $langMenu.Enabled = [bool]$script:Tesseract
    $tray.Text = "$AppName ($Hotkey) - $(Get-EngineLabel)"   # tray tooltips are capped at 63 chars
    if ($tray.Text.Length -gt 63) { $tray.Text = $tray.Text.Substring(0, 63) }
}

# Re-read on every open so languages added with -AddLanguage show up without a restart.
function Update-LanguageMenu {
    $chosen = $Settings.Language -split '\+'
    $langMenu.DropDownItems.Clear()
    foreach ($code in Get-TesseractLanguages) {
        $item = $langMenu.DropDownItems.Add($code, $null, { param($s, $e) Switch-Language $s.Text })
        $item.Checked = $chosen -contains $code
    }
    if ($langMenu.DropDownItems.Count -eq 0) { $langMenu.DropDownItems.Add('(none installed)').Enabled = $false }
}

function Set-Engine([string]$name) {
    $Settings.Engine = $name
    Save-Settings
    Update-Menu
}

# Tick/untick a language; at least one stays selected. The first ticked is tried first.
function Switch-Language([string]$code) {
    $langs = [System.Collections.Generic.List[string]]@($Settings.Language -split '\+' | Where-Object { $_ })
    if ($langs.Contains($code)) { if ($langs.Count -gt 1) { $null = $langs.Remove($code) } }
    else { $langs.Add($code) }
    $Settings.Language = $langs -join '+'
    Save-Settings
    Update-Menu
    foreach ($item in $langMenu.DropDownItems) { $item.Checked = $langs.Contains($item.Text) }
}

$menu = New-Object System.Windows.Forms.ContextMenuStrip
$null = $menu.Items.Add("Snip text  ($Hotkey)", $null, { Start-Snip })
$null = $menu.Items.Add('Show last result', $null, { if ($textBox.Text) { $resultForm.Show(); $resultForm.Activate() } })
$null = $menu.Items.Add('-')
$null = $menu.Items.Add($engineMenu)
$null = $menu.Items.Add($langMenu)
$null = $menu.Items.Add('-')
$null = $menu.Items.Add('Exit', $null, { [System.Windows.Forms.Application]::Exit() })
$tray.ContextMenuStrip = $menu
Update-Menu
Update-LanguageMenu
$tray.add_MouseClick({ param($s, $e) if ($e.Button -eq 'Left') { Start-Snip } })

# --- hotkey ---
$hk = New-Object SnipOcr.HotkeyWindow
$hk.add_Pressed({ Start-Snip })
$code = ConvertTo-HotkeyCode $Hotkey
if ($hk.Register($code.Modifiers, $code.Key)) {
    $tray.ShowBalloonTip(2500, $AppName, "Ready. Press $Hotkey to snip text.", 'Info')
} else {
    $tray.ShowBalloonTip(5000, $AppName, "$Hotkey is taken by another app. Click the tray icon to snip, or restart with -Hotkey.", 'Warning')
}

try {
    [System.Windows.Forms.Application]::Run()
}
finally {
    $hk.Dispose()
    $tray.Visible = $false
    $tray.Dispose()
    $mutex.ReleaseMutex()
}
