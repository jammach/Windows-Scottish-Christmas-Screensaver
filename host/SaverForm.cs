using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace ScottishChristmas;

/// <summary>One borderless, topmost form per monitor (or a child of the Settings preview window) hosting the saver page in WebView2.</summary>
internal sealed class SaverForm : Form
{
    static readonly Color Night = Color.FromArgb(9, 13, 56);

    readonly WebView2 wv = new();
    readonly IntPtr parentHwnd;
    readonly Rectangle bounds;
    readonly string query;
    readonly Action requestExit;
    readonly bool windowed, devtools;
    readonly System.Windows.Forms.Timer? parentWatch;

    public SaverForm(Rectangle bounds, string query, Action requestExit, IntPtr parent = default, bool windowed = false, bool devtools = false)
    {
        this.bounds = bounds; this.query = query; this.requestExit = requestExit; parentHwnd = parent; this.windowed = windowed; this.devtools = devtools;
        FormBorderStyle = windowed ? FormBorderStyle.Sizable : FormBorderStyle.None;
        StartPosition = windowed ? FormStartPosition.CenterScreen : FormStartPosition.Manual;
        ShowInTaskbar = windowed; TopMost = !windowed && parent == IntPtr.Zero;
        BackColor = Night;             // no white flash while WebView2 starts
        Text = "Scottish Christmas";
        if (windowed) ClientSize = new Size(1280, 720); else Bounds = bounds;
        wv.Dock = DockStyle.Fill;
        wv.DefaultBackgroundColor = Night;
        Controls.Add(wv);
        if (parent != IntPtr.Zero)
        {
            // the Settings preview window can go away without telling us: close when it does
            parentWatch = new System.Windows.Forms.Timer { Interval = 500 };
            parentWatch.Tick += (_, _) => { if (!IsWindow(parentHwnd)) requestExit(); };
            parentWatch.Start();
        }
    }

    protected override CreateParams CreateParams
    {
        get
        {
            var cp = base.CreateParams;
            if (parentHwnd != IntPtr.Zero)
            {
                cp.Style = unchecked((int)(0x40000000 | 0x10000000));   // WS_CHILD | WS_VISIBLE
                cp.Parent = parentHwnd;
                if (GetClientRect(parentHwnd, out var r)) { cp.X = 0; cp.Y = 0; cp.Width = r.Right - r.Left; cp.Height = r.Bottom - r.Top; }
            }
            return cp;
        }
    }

    protected override void OnShown(EventArgs e)
    {
        base.OnShown(e);
        // with per-monitor DPI a form first created on another monitor can end up the wrong size: set the bounds again once it is shown
        if (!windowed && parentHwnd == IntPtr.Zero) Bounds = bounds;
    }

    /// <summary>Starts WebView2 (the environment is shared by every window, so there is one browser GPU process) and loads the page.</summary>
    public async Task StartAsync(CoreWebView2Environment env, string webFolder)
    {
        await wv.EnsureCoreWebView2Async(env);
        var core = wv.CoreWebView2;
        core.SetVirtualHostNameToFolderMapping("saver.local", webFolder, CoreWebView2HostResourceAccessKind.Allow);
        var st = core.Settings;
        st.AreDefaultContextMenusEnabled = false; st.AreDevToolsEnabled = devtools; st.IsZoomControlEnabled = false;
        st.AreBrowserAcceleratorKeysEnabled = false; st.IsStatusBarEnabled = false; st.IsSwipeNavigationEnabled = false;
        st.IsPinchZoomEnabled = false; st.IsGeneralAutofillEnabled = false; st.IsPasswordAutosaveEnabled = false;
        core.NewWindowRequested += (_, a) => a.Handled = true;
        core.WebMessageReceived += (_, a) => { if (a.TryGetWebMessageAsString() == "exit") requestExit(); };
        core.Navigate("https://saver.local/saver.html?" + query + (windowed ? "&windowed=1" : ""));
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing) { parentWatch?.Dispose(); wv.Dispose(); }
        base.Dispose(disposing);
    }

    [DllImport("user32.dll")] static extern bool IsWindow(IntPtr hWnd);
    [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr hWnd, out RECT rect);
    [StructLayout(LayoutKind.Sequential)] struct RECT { public int Left, Top, Right, Bottom; }
}

/// <summary>/gpu: shows edge://gpu so you can confirm "Canvas: Hardware accelerated" on this machine.</summary>
internal sealed class GpuForm : Form
{
    readonly WebView2 wv = new() { Dock = DockStyle.Fill };
    public GpuForm(CoreWebView2Environment env)
    {
        Text = "Scottish Christmas - graphics status (edge://gpu)";
        ClientSize = new Size(1100, 800); StartPosition = FormStartPosition.CenterScreen;
        Controls.Add(wv);
        Shown += async (_, _) => { await wv.EnsureCoreWebView2Async(env); wv.CoreWebView2.Navigate("edge://gpu"); };
    }
}
