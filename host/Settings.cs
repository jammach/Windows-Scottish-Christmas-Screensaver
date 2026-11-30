using Microsoft.Win32;

namespace ScottishChristmas;

/// <summary>Settings kept under HKCU\Software\ScottishChristmas and passed to the page as URL parameters.</summary>
internal sealed class Settings
{
    const string KeyPath = @"Software\ScottishChristmas";

    /// <summary>Frame-rate cap: 30, 60, or 0 = match the display.</summary>
    public int Fps = 60;
    /// <summary>0 Off, 1 Effects only, 2 Effects and ambience, 3 Everything (adds Silent Night).</summary>
    public int Sound = 0;
    public int Volume = 40;
    /// <summary>0 = Silent Night every journey, 1 = every other journey.</summary>
    public int SilentNight = 1;

    public static Settings Load()
    {
        var s = new Settings();
        try
        {
            using var k = Registry.CurrentUser.OpenSubKey(KeyPath);
            if (k != null)
            {
                s.Fps = Read(k, "Fps", 60, v => v is 0 or 30 or 60);
                s.Sound = Read(k, "Sound", 0, v => v is >= 0 and <= 3);
                s.Volume = Read(k, "Volume", 40, v => v is >= 0 and <= 100);
                s.SilentNight = Read(k, "SilentNight", 1, v => v is 0 or 1);
            }
        }
        catch { /* defaults */ }
        return s;
    }

    static int Read(RegistryKey k, string name, int def, Func<int, bool> ok)
        => k.GetValue(name) is int v && ok(v) ? v : def;

    public void Save()
    {
        using var k = Registry.CurrentUser.CreateSubKey(KeyPath);
        k.SetValue("Fps", Fps, RegistryValueKind.DWord);
        k.SetValue("Sound", Sound, RegistryValueKind.DWord);
        k.SetValue("Volume", Volume, RegistryValueKind.DWord);
        k.SetValue("SilentNight", SilentNight, RegistryValueKind.DWord);
    }

    /// <summary>URL parameters for the page. Only the window on the primary monitor ever plays sound.</summary>
    public string Query(bool primary, bool preview, bool diag)
    {
        var q = new List<string> { "saver=1", "fps=" + Fps };
        if (preview) q.Add("preview=1");
        if (diag) q.Add("diag=1");
        if (primary && !preview && Sound > 0)
        {
            q.Add("sound=" + Sound); q.Add("volume=" + Volume); q.Add("silentnight=" + SilentNight);
        }
        return string.Join("&", q);
    }
}
