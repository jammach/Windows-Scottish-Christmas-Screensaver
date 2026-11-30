# Windows Scottish Christmas Screensaver

A Christmas screensaver for Windows, drawn in the style of a children's animation. It is a port of the
[Mac Scottish Christmas Screensaver](https://github.com/jammach/Mac-Scottish-Christmas-Screensaver) (live version),
and it looks and moves the same.

The camera stays still while the world glides past, as if you were flying across the United Kingdom at rooftop and treetop height on a snowy night. The journey never ends: every 112 seconds a new stretch of houses and trees is made, and it starts at a different place each time.

- **English terraces**: pastel houses under deep snow, with chimney stacks, TV aerials, long icicles, fairy lights, and little Christmas trees glowing in the windows.
- **Snowy countryside**: a stone farmhouse, a red barn, sheep, a frozen pond, a snowman, drystone walls and fences.
- **A forest canopy**: treetops of Scots pine, spruce, bare oak, silver birch, copper beech, holly and berry-laden rowan.
- **A Scottish stone village**: cottages with big chimney stacks, a Highland castle in the distance, and a moon over the hills.
- **Santa**: whenever you pass rooftops, Santa's sleigh and reindeer (Rudolph leading) appear and drop presents down the chimneys in a burst of sparkles.
- **Optional sound**, all made in code: sleigh bells that follow Santa, a chime as each present lands, robins, winter wind that changes with the scenery, and *Silent Night* on a music box.

| Rooftops | Countryside |
|---|---|
| ![Rooftops with Santa](docs/scene-10.jpg) | ![Snowy countryside](docs/scene-28.jpg) |
| **Forest canopy** | **Scottish village** |
| ![Forest canopy](docs/scene-46.jpg) | ![Scottish village with Santa](docs/scene-64.jpg) |

## What you need

- Windows 10 or 11, 64-bit, with the **Microsoft Edge WebView2 runtime**. It is already part of Windows 11; on Windows 10 it comes with Microsoft Edge or can be installed from Microsoft.
- Any graphics chip. It uses the graphics hardware when there is one (see [Graphics](#graphics)).
- About 65 MB of disk space.

## Install

### The easy way: download it

1. Download `Scottish-Christmas-Screensaver-Windows-1.0.0.zip` and unpack it.
2. Right-click `install.ps1` and choose **Run with PowerShell** (or, in a PowerShell window in that folder: `.\install.ps1`). To also set how long Windows waits before it starts: `.\install.ps1 -Minutes 5`.
   - If PowerShell refuses to run scripts: `powershell -ExecutionPolicy Bypass -File .\install.ps1`.
3. Open **Settings > Personalisation > Lock screen > Screen saver settings** to check it, change the wait time, or press **Preview**.

Or without PowerShell: right-click `Scottish Christmas.scr` and choose **Install**.

### Or build it yourself

You need [Git](https://git-scm.com), the [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0) and [Node.js](https://nodejs.org) (Node is only used to bundle the web files and to run the tests).

```powershell
winget install --id Git.Git -e
winget install --id Microsoft.DotNet.SDK.8 -e
winget install --id OpenJS.NodeJS.LTS -e

git clone https://github.com/jammach/Windows-Scottish-Christmas-Screensaver.git
cd Windows-Scottish-Christmas-Screensaver
.\build.ps1          # makes dist\Scottish Christmas.scr
.\install.ps1        # (run from a folder that holds the .scr, e.g. copy it next to the script)
.\package.ps1 1.0.0  # makes the download zip in dist\
```

## Settings

Run `"Scottish Christmas.scr" /c`, or press **Settings** in the Windows screen saver dialog.

| Setting | Choices | Default |
|---|---|---|
| Frame rate | 30 / 60 / match the display | 60 |
| Sound | Off / Effects only / Effects and ambience / Everything (adds *Silent Night*) | **Off**, so a screensaver never surprises anyone |
| Volume | 0 to 100 % | 40 % |
| *Silent Night* | every journey / every other journey | every other (about every 3¾ minutes) |

They are kept in `HKEY_CURRENT_USER\Software\ScottishChristmas`. Only the window on your main monitor ever plays sound, the preview is always silent, and sound fades out the moment the picture goes.

## Take it off again

```powershell
.\uninstall.ps1          # removes the screensaver
.\uninstall.ps1 -Purge   # also removes the saved settings and the cached browser files
```

## If something is not right

| Problem | What to try |
|---|---|
| Windows says **"Windows protected your PC"** (SmartScreen) | The file is not code-signed, so Windows has never heard of it. Click **More info**, then **Run anyway**. Or right-click the `.scr`, open **Properties**, tick **Unblock** and press OK. `install.ps1` does the unblock for you. |
| **"An Application Control policy has blocked this file"** | This is **Smart App Control**, which blocks every unsigned program, with no "run anyway" option. Either sign the file with a publicly trusted code-signing certificate (self-signed certificates do not count), or switch Smart App Control off in **Windows Security > App & browser control > Smart App Control settings**. Switching it off cannot be undone without resetting Windows. Check whether it is on: `(Get-ItemProperty HKLM:\SYSTEM\CurrentControlSet\Control\CI\Policy).VerifiedAndReputablePolicyState` (1 = on). |
| "The screensaver needs the Microsoft Edge WebView2 runtime" | Install the Evergreen WebView2 runtime from Microsoft. |
| Choppy motion | Run `"Scottish Christmas.scr" /s /diag` to see the frame rate and which graphics chip is drawing (see below). On a slow or remote display it lowers its own picture resolution, never the artwork. The 30 fps setting also halves the work. |
| Black or blue screen for a second at start | Normal: the first scenery is drawn while the screen is dark, then the picture fades up. |
| It does not start after a while | Check the wait time in the screen saver settings. Windows does not start a screensaver while a video is playing or a presentation is showing. |

Running it by hand (open a PowerShell window; double-clicking a `.scr` always starts it full screen):

| Command | What it does |
|---|---|
| `& "Scottish Christmas.scr" /s` | Full screen on every monitor. Any key, click or mouse movement exits. |
| `& "Scottish Christmas.scr" /s /diag` | Same, with a small overlay: frames per second, average and worst frame time, picture resolution, the graphics chip, and whether it is in software mode. |
| `& "Scottish Christmas.scr" /c` | The settings dialog. |
| `& "Scottish Christmas.scr" /gpu` | Opens Edge's graphics status page; "Canvas" and "Compositing" should say *Hardware accelerated*. |

(Windows runs a `.scr` that you double-click with its own `/S`, which drops other switches. To pass switches, copy it to `ScottishChristmas.exe` first: it is the same program.)

## Graphics

The screensaver draws on the graphics chip. It uses the browser engine built into Windows (WebView2), which draws 2D canvas through Direct3D 11 on NVIDIA, AMD and Intel alike. Nothing in the program turns graphics acceleration off. Scenery is drawn ahead of time into pictures that stay on the graphics chip, and each frame mostly slides those pictures across the screen.

- It starts at the display's native resolution (at most 1.5 pixels per Windows pixel). If it cannot keep up with 60 frames per second it steps the **resolution** down (1.5, 1.25, 1.0, 0.75), and back up after 20 seconds of headroom. The scenery itself (snow, sprites, detail) is never reduced.
- It caps at 60 frames per second by default, so a powerful card stays almost idle.
- It checks at start-up which chip is drawing. If that is a software renderer (for example over Remote Desktop) it starts at the lowest resolution.
- **Laptops with two graphics chips:** Windows decides which one the browser engine uses. To choose, go to **Settings > System > Display > Graphics**, add `msedgewebview2.exe` (in `C:\Program Files (x86)\Microsoft\EdgeWebView\Application\<version>\`), open **Options** and pick **High performance**.

Measured with `/s /diag` (about 2 minutes, full screen, 1920 x 1080 at 125 % scaling), plus the other checks listed under *How it is tested*:

| | NVIDIA RTX 3080 desktop | Intel UHD (integrated) |
|---|---|---|
| Renderer string | not yet measured | ANGLE (Intel, Intel(R) UHD Graphics, Direct3D 11) |
| Software mode | | no |
| Average / worst frame time | | 16.7 ms / 16.7 ms (a steady 60 fps) |
| Resolution step it settled at | | stayed at the starting step (1.25) |
| CPU / GPU (Task Manager) | | 11 % of the whole CPU (8 logical cores); GPU 3D engine about 44 % |

## How it is made

The artwork is drawn entirely in code, with no image files, exactly as in the Mac version: the scene is a pure function of time, and every random number comes from a fixed seed, so the same journey always looks the same, and the same houses and trees appear in the same places as on the Mac.

| Part | What it does |
|---|---|
| `web/src/1-support.js` | 64-bit random numbers (as pairs of 32-bit numbers, checked against a BigInt reference), colours, drawing helpers, sprites, snow, icicles, glitter, and the "baking" support |
| `web/src/2-nature.js` | UK trees, sheep, snowman, fences, walls, hedges, pond |
| `web/src/3-buildings.js` | Houses, chimneys, aerials, windows, lights, church, barn |
| `web/src/4-santa.js` | Santa, sleigh, reindeer, presents, magic dust |
| `web/src/5-world.js` | The world (built from a seed for each journey so it can go on for ever), the layers, snowfall, Santa's flight and present timing |
| `web/src/6-engine.js`, `web/worker.js` | The live engine: scenery tiles drawn in Web Workers, and the per-frame drawing |
| `web/src/7-audio.js` | Sound, made with the Web Audio API; it can also render a whole journey to a `.wav` |
| `web/main.js` | Start-up, timing, adaptive resolution, the diagnostics overlay, exit on input |
| `host/` | A small Windows program (C#, .NET 8, WinForms) that speaks the screensaver protocol (`/s`, `/p`, `/c`) and shows the page full screen on each monitor in WebView2 |
| `tools/` | Bundling (`inline.mjs`), headless render and speed tests, the seam, sound and random-number tests |

**How it stays fast.** The houses, trees and snowy ground only ever slide sideways, so they are drawn once into 1024-unit tiles in background workers, a little ahead of the camera. Each frame then slides the tiles, and draws only what moves (falling snow, smoke, twinkling lights, Santa, the presents), which takes 2 to 5 ms of the main thread. The page never reads pixels back, so the canvas stays on the graphics chip.

### How it is tested

```powershell
node tools/test-rng.mjs                                   # random numbers match the BigInt reference
node tools/test-audio.mjs                                 # every bar of Silent Night adds up; the verse is 28.8 s
node tools/render-test.mjs "t=10&freeze=1" frame.png      # the live picture at 10 s, in headless Edge
node tools/render-test.mjs still=10 film.png              # the film composition at 10 s
node tools/seam-test.mjs                                  # neighbouring tiles agree where they overlap
node tools/perf-test.mjs "t=10&diag=1" 60                 # frame times for 60 s
node tools/audio-preview.mjs                              # renders a whole journey of sound to dist\journey-audio.wav
```

Open `web/index.html` through any local web server to run it in a browser (add `?diag=1` for the overlay, `?sound=3` for sound).

## Licence and credits

Released under the [MIT Licence](LICENSE): you are free to use, change and share it, including the artwork and code, as long as the licence notice stays with it.

This is a port of [Mac-Scottish-Christmas-Screensaver](https://github.com/jammach/Mac-Scottish-Christmas-Screensaver), which holds the original Swift artwork code. *Silent Night* (Franz Gruber, 1818) is in the public domain.

Drawn, ported and generated with Claude.
