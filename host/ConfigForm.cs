namespace ScottishChristmas;

/// <summary>The /c dialog: frame rate and sound.</summary>
internal sealed class ConfigForm : Form
{
    readonly Settings s;
    readonly ComboBox fps = new() { DropDownStyle = ComboBoxStyle.DropDownList, Width = 230 };
    readonly ComboBox sound = new() { DropDownStyle = ComboBoxStyle.DropDownList, Width = 230 };
    readonly TrackBar volume = new() { Minimum = 0, Maximum = 100, TickFrequency = 10, Width = 230 };
    readonly Label volumeLabel = new() { AutoSize = true };
    readonly ComboBox night = new() { DropDownStyle = ComboBoxStyle.DropDownList, Width = 230 };

    public ConfigForm()
    {
        s = Settings.Load();
        Text = "Scottish Christmas Screensaver";
        FormBorderStyle = FormBorderStyle.FixedDialog; MaximizeBox = false; MinimizeBox = false; StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(420, 330); Font = new Font("Segoe UI", 9f);

        var title = new Label { Text = "Scottish Christmas", Font = new Font("Segoe UI Semibold", 14f), AutoSize = true, Left = 16, Top = 12 };
        var about = new Label { Text = "An endless flight over snowy rooftops and treetops, with Santa's sleigh delivering presents.\nWindows port of the Mac screensaver.", Left = 16, Top = 44, Width = 390, Height = 36 };
        Controls.Add(title); Controls.Add(about);

        int y = 96;
        void Row(string label, Control c) { Controls.Add(new Label { Text = label, Left = 16, Top = y + 4, Width = 120 }); c.Left = 150; c.Top = y; Controls.Add(c); y += 44; }

        fps.Items.AddRange(new object[] { "30 frames per second", "60 frames per second", "Match the display" });
        fps.SelectedIndex = s.Fps == 30 ? 0 : s.Fps == 0 ? 2 : 1;
        Row("Frame rate", fps);

        sound.Items.AddRange(new object[] { "Off", "Effects only", "Effects and ambience", "Everything (adds Silent Night)" });
        sound.SelectedIndex = s.Sound;
        Row("Sound", sound);

        volume.Value = s.Volume;
        volume.ValueChanged += (_, _) => volumeLabel.Text = volume.Value + " %";
        volumeLabel.Text = volume.Value + " %";
        Row("Volume", volume);
        volumeLabel.Left = 150 + 236; volumeLabel.Top = y - 44 + 8; Controls.Add(volumeLabel);

        night.Items.AddRange(new object[] { "Every journey", "Every other journey" });
        night.SelectedIndex = s.SilentNight;
        Row("Silent Night", night);

        var ok = new Button { Text = "OK", Left = 240, Top = ClientSize.Height - 44, Width = 80, DialogResult = DialogResult.OK };
        var cancel = new Button { Text = "Cancel", Left = 328, Top = ClientSize.Height - 44, Width = 80, DialogResult = DialogResult.Cancel };
        ok.Click += (_, _) => Apply();
        Controls.Add(ok); Controls.Add(cancel); AcceptButton = ok; CancelButton = cancel;
    }

    void Apply()
    {
        s.Fps = fps.SelectedIndex switch { 0 => 30, 2 => 0, _ => 60 };
        s.Sound = sound.SelectedIndex; s.Volume = volume.Value; s.SilentNight = night.SelectedIndex;
        try { s.Save(); } catch (Exception e) { MessageBox.Show("Could not save the settings: " + e.Message); }
    }
}
