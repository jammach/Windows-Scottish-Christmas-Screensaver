using System.Reflection;
using System.Security.Cryptography;
using Microsoft.Win32;
using Microsoft.Web.WebView2.Core;

namespace ScottishChristmas;

/// <summary>
/// Windows screensaver protocol:  /s run full screen on every monitor,  /p hwnd preview inside the Settings window,
/// /c (or no argument) the settings dialog.  Extra switches:  /diag  (with /s) show the frame-time and GPU overlay,
/// /gpu  open edge://gpu,  /w  run in an ordinary window (development),  /devtools,  /autoexit N  (close after N seconds).
/// </summary>
internal static class Program
{
    enum Mode { Config, Saver, Preview, Gpu, Window }

    [STAThread]
    static int Main(string[] args)
    {
        ApplicationConfiguration.Initialize();
        var mode = Mode.Config; IntPtr parent = IntPtr.Zero; bool diag = false, devtools = false; int autoExit = 0;
        for (int i = 0; i < args.Length; i++)
        {
            var a = args[i].Trim().ToLowerInvariant();
            if (a.Length == 0) continue;
            if (a[0] is '/' or '-') a = a[1..];
            string? val = null;
            int colon = a.IndexOf(':'); if (colon > 0) { val = a[(colon + 1)..]; a = a[..colon]; }
            switch (a)
            {
                case "s": mode = Mode.Saver; break;
                case "p":
                case "l":
                    mode = Mode.Preview;
                    val ??= i + 1 < args.Length ? args[++i] : null;
                    if (val != null && long.TryParse(val, out var h)) parent = new IntPtr(h);
                    break;
                case "c": mode = Mode.Config; break;
                case "gpu": mode = Mode.Gpu; break;
                case "w": mode = Mode.Window; break;
                case "diag": diag = true; break;
                case "devtools": devtools = true; break;
                case "debugport": val ??= i + 1 < args.Length ? args[++i] : null; if (int.TryParse(val, out var dp)) Host.DebugPort = dp; break;
                case "autoexit": val ??= i + 1 < args.Length ? args[++i] : null; int.TryParse(val, out autoExit); break;
            }
        }
        if (mode == Mode.Preview && parent == IntPtr.Zero) mode = Mode.Config;

        switch (mode)
        {
            case Mode.Config:
                Application.Run(new ConfigForm());
                break;
            case Mode.Gpu:
                Application.Run(new GpuApp());
                break;
            default:
                // Windows can start /s twice (e.g. a lock-screen race): only one copy may run
                using (var mutex = new Mutex(true, mode == Mode.Preview ? @"Local\ScottishChristmasPreview" : @"Local\ScottishChristmasSaver", out bool first))
                {
                    if (!first) return 0;
                    Application.Run(new SaverContext(mode == Mode.Window, parent, diag, devtools, autoExit));
                }
                break;
        }
        return 0;
    }
}

/// <summary>Where the page lives and how the shared WebView2 environment is made.</summary>
internal static class Host
{
    /// <summary>/debugport N (testing only): lets tools read the page state over the DevTools protocol.</summary>
    public static int DebugPort;
    public static string DataFolder => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "ScottishChristmas");
    public static string WebFolder => Path.Combine(DataFolder, "web");

    /// <summary>Writes saver.html next to the user data (a real origin is needed for the baking workers), only if it changed.</summary>
    public static void ExtractPage()
    {
        Directory.CreateDirectory(WebFolder);
        using var s = Assembly.GetExecutingAssembly().GetManifestResourceStream("saver.html") ?? throw new InvalidOperationException("saver.html is not embedded");
        using var ms = new MemoryStream(); s.CopyTo(ms);
        var bytes = ms.ToArray();
        var target = Path.Combine(WebFolder, "saver.html");
        if (File.Exists(target) && SHA256.HashData(File.ReadAllBytes(target)).AsSpan().SequenceEqual(SHA256.HashData(bytes))) return;
        File.WriteAllBytes(target, bytes);
    }

    /// <summary>
    /// Deliberately no GPU switches: WebView2 draws 2D canvas on the graphics chip by default. Only the autoplay policy is set,
    /// so the page can make sound without a click.
    /// </summary>
    public static Task<CoreWebView2Environment> CreateEnvironmentAsync()
    {
        var args = "--autoplay-policy=no-user-gesture-required" + (DebugPort > 0 ? " --remote-debugging-port=" + DebugPort : "");
        var options = new CoreWebView2EnvironmentOptions { AdditionalBrowserArguments = args };
        return CoreWebView2Environment.CreateAsync(null, DataFolder, options);
    }
}

internal sealed class GpuApp : ApplicationContext
{
    public GpuApp() { Start(); }
    async void Start()
    {
        var env = await Host.CreateEnvironmentAsync();
        var f = new GpuForm(env); MainForm = f; f.FormClosed += (_, _) => ExitThread(); f.Show();
    }
}

/// <summary>Owns one SaverForm per monitor and closes them all together.</summary>
internal sealed class SaverContext : ApplicationContext
{
    readonly List<SaverForm> forms = new();
    bool exiting;

    public SaverContext(bool windowed, IntPtr parent, bool diag, bool devtools, int autoExit)
    {
        var settings = Settings.Load();
        bool preview = parent != IntPtr.Zero;
        try { Host.ExtractPage(); }
        catch (Exception e) { MessageBox.Show("Could not prepare the screensaver: " + e.Message, "Scottish Christmas"); ExitThread(); return; }

        if (preview || windowed)
            forms.Add(new SaverForm(Rectangle.Empty, settings.Query(true, preview, diag), Exit, parent, windowed, devtools));
        else
            foreach (var s in Screen.AllScreens)
                forms.Add(new SaverForm(s.Bounds, settings.Query(s.Primary, false, diag), Exit, IntPtr.Zero, false, devtools));

        MainForm = forms[0];
        foreach (var f in forms) f.Show();
        if (!windowed && !preview) Cursor.Hide();

        // never leave sound playing behind a locked screen or a sleeping machine
        SystemEvents.SessionSwitch += (_, e) => { if (e.Reason is SessionSwitchReason.SessionLock or SessionSwitchReason.ConsoleDisconnect or SessionSwitchReason.RemoteDisconnect) Exit(); };
        SystemEvents.PowerModeChanged += (_, e) => { if (e.Mode == PowerModes.Suspend) Exit(); };

        if (autoExit > 0) { var t = new System.Windows.Forms.Timer { Interval = autoExit * 1000 }; t.Tick += (_, _) => Exit(); t.Start(); }
        Start();
    }

    async void Start()
    {
        try
        {
            var env = await Host.CreateEnvironmentAsync();
            foreach (var f in forms) await f.StartAsync(env, Host.WebFolder);
        }
        catch (Exception e)
        {
            Exit();
            MessageBox.Show("The screensaver needs the Microsoft Edge WebView2 runtime.\n\n" + e.Message, "Scottish Christmas");
        }
    }

    /// <summary>Hides every window at once, gives the page 250 ms to fade its sound out, then ends the program.</summary>
    public void Exit()
    {
        if (exiting) return;
        exiting = true;
        foreach (var f in forms) f.Hide();
        var t = new System.Windows.Forms.Timer { Interval = 250 };
        t.Tick += (_, _) => { t.Stop(); ExitThread(); };
        t.Start();
    }
}
