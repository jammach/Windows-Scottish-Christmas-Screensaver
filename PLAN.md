# Plan: Windows port of the Scottish Christmas screensaver

**For:** Claude Code on Orac (Windows 11).
**Source:** https://github.com/jammach/Mac-Scottish-Christmas-Screensaver, the **live version** (v2.0.0, `live-version` branch, merged into `main`).
**Goal:** a Windows screensaver (`Scottish Christmas.scr`) that looks and moves the same as `Scottish Christmas Live.saver` on the Mac. It should be endless, generated from the same seeds, and smooth at the display's refresh rate.

Work through the phases in order. Each phase ends with a check. Don't start the next phase until the check passes.

---

## 0. Ground rules for Claude Code

- Read the whole Mac source before writing anything: `Sources/*.swift`, `Live/LiveEngine.swift`, `Live/LiveView.swift`, `PROGRESS.md`, `README.md`. The Swift is the specification. Port it line by line and don't redesign the artwork.
- Keep every random seed, constant and colour exactly as it is in the Swift. The aim is the same houses and trees in the same places as on the Mac.
- Create a **new** repository, `Windows-Scottish-Christmas-Screensaver`, rather than adding Windows code to the Mac one. Credit the Mac repo in the README, and keep the MIT licence.
- Commit at the end of each phase.

## 1. Approach (decided)

| Part | Choice | Why |
|---|---|---|
| Drawing | JavaScript, HTML `<canvas>` 2D | Core Graphics maps almost one-to-one onto Canvas 2D (paths, gradients, round rects, additive blending). It can be previewed and tested in Edge with no build step. |
| Background baking | A Web Worker with `OffscreenCanvas`, returning `ImageBitmap`s | Mirrors the Mac's background baking queue, so the screen never stutters while new scenery is drawn. |
| Windows host | C# .NET 8 WinForms app with **WebView2**, published as one self-contained exe, renamed `.scr` | WebView2 (Edge's engine) is built into Windows 11 and draws the canvas on the GPU. The host handles only the screensaver protocol. |

Alternative, not chosen: a native C++/Direct2D port. It would be lighter, but it means far more code and no browser preview while working on it. Revisit only if WebView2 performance proves poor.

## 1a. Graphics hardware: a requirement, not a hope

The screensaver must use the graphics chip when there is one, on both target machines:

| Machine | Graphics | What's expected |
|---|---|---|
| **Zen** | NVIDIA RTX 3080 (desktop) | Full quality at the display's native resolution, with plenty of headroom. |
| **Orac** | Intel HD Graphics (integrated) | Full artwork, smooth motion at 60 fps; the drawing resolution may drop a step if frame times say so. |

How this is achieved, and what Claude Code must do:

1. **Rendering path.** WebView2 draws 2D canvas on the GPU (Skia through ANGLE to Direct3D 11) by default, on both NVIDIA and Intel. Nothing in the host may weaken that: no `--disable-gpu`, no `--disable-gpu-compositing` and no software-rendering flags in `CoreWebView2EnvironmentOptions.AdditionalBrowserArguments`. Leave the defaults alone unless phase 4 shows that a GPU is being refused. Only then try `--ignore-gpu-blocklist`, and record why.
2. **Keep the work on the GPU.** Never call `getImageData`, `putImageData` or `toDataURL` in the running saver, and never create a context with `willReadFrequently: true`. Any of these forces the canvas back into software. Create the main context with `{ alpha: false }`. Scenery tiles reach the page as `ImageBitmap`s (GPU-backed textures). Sprites (glows, stars, snowflakes) are made once and reused as images, so every frame is mostly GPU texture blits.
3. **Prove it at start-up.** In `main.js`, log the renderer from WebGL's `WEBGL_debug_renderer_info` (it names the actual chip, e.g. "NVIDIA GeForce RTX 3080" or "Intel(R) HD Graphics 620"). If that string contains "SwiftShader", "Basic Render" or "Microsoft Basic", flag **software mode**.
4. **Diagnostics switch.** Add `/s /diag` (and `?diag=1` on the page). It shows a small overlay: frames per second, average and worst frame time, current drawing resolution, the GPU renderer string and software mode yes/no. Also add `/gpu`, which opens `edge://gpu` in a WebView2 window, so you can confirm "Canvas: Hardware accelerated" on each machine.
5. **Adaptive resolution, never adaptive artwork.** The main canvas starts at `min(devicePixelRatio, 1.5)` device pixels per design unit. Measure the average frame time over a rolling 2 seconds. If it stays above 18 ms (missing 60 fps), step the canvas resolution down: 1.5 → 1.25 → 1.0 → 0.75 of the screen's pixels, with CSS scaling it to fill. Bake scale follows. Step back up after 20 s of comfortable headroom. In software mode, start at 0.75. The scene itself (snow counts, sprites, detail) is never reduced, so it always looks like the Mac version.
6. **Frame rate.** Animation is driven by time, so any refresh rate is correct. Cap drawing at 60 fps by default. A screensaver gains nothing from 144 fps, and the cap keeps Zen's 3080 near idle. Add an option in the `/c` dialog: 30 / 60 / match display. Store it under `HKCU\Software\ScottishChristmas`.
7. **Multiple monitors on one GPU.** All windows share one `CoreWebView2Environment`, so there is one browser GPU process and one GPU context, not one per screen.
8. **Laptops with two GPUs (not Orac, but worth handling).** On a hybrid laptop, Windows decides which GPU WebView2's helper process (`msedgewebview2.exe`) uses. The README should say how to choose: Settings → System → Display → Graphics → add the `.scr` → Options → High performance.

## 2. Prerequisites on Orac

```powershell
winget install --id Git.Git -e
winget install --id Microsoft.DotNet.SDK.8 -e
winget install --id OpenJS.NodeJS.LTS -e     # only for the automated render tests in phase 4
```

Check them with `git --version`, `dotnet --version` (8.x) and `node --version`. The WebView2 runtime is already part of Windows 11.

## 3. Repository layout

```
Windows-Scottish-Christmas-Screensaver/
  web/
    src/1-support.js      ← Support.swift  (RNG, hashF, colours, primitives, sprites, snow mounds, icicles, glitter)
    src/2-nature.js       ← Nature.swift   (trees, sheep, snowman, fence, wall, hedge, gate, lamp, pond)
    src/3-buildings.js    ← Buildings.swift (windows, doors, aerials, smoke, chimneys, houses, church, barn)
    src/4-santa.js        ← Santa.swift    (presents, reindeer, sleigh team, magic dust)
    src/5-world.js        ← ChristmasScene.swift (Geo, WorldBuilder, ChristmasScene)
    src/6-engine.js       ← LiveEngine.swift + LiveCompositor (tiles, emitters, per-frame drawing)
    src/7-audio.js        ← new: sleigh bells, landing chimes, robin, Silent Night (Web Audio, all made in code)
    worker.js             ← tile baker (loads the src files, bakes on request)
    main.js               ← page start-up, timing, input-to-exit
    index.html            ← development page (loads the files separately)
  tools/inline.mjs        ← builds web/dist/saver.html: one self-contained file, worker included via a Blob URL
  tools/render-test.mjs   ← headless Edge render of chosen times to PNG (Playwright)
  host/ScottishChristmas.csproj, Program.cs, SaverForm.cs
  build.ps1               ← inline → dotnet publish → copy to dist\Scottish Christmas.scr
  install.ps1 / uninstall.ps1
  README.md, LICENSE
```

## 4. Phases

### Phase 1: port the scene drawing (`web/src/1-…5-*.js`)

Port every function in `Sources/` faithfully. These are the traps found while reading the Swift:

1. **64-bit random numbers.** `RNG` and `hashF` use wrapping `UInt64` arithmetic (`&*`, `&+`, shifts of 27–33). JavaScript numbers can't do this. Implement 64-bit multiply, add and xor-shift on (hi, lo) pairs of `uint32` using `Math.imul` and 16-bit limbs, or use `BigInt` with `& 0xFFFFFFFFFFFFFFFFn`. `hashF` runs thousands of times a frame, so prefer the uint32-pair version. Convert negative seeds with two's complement (`UInt64(truncatingIfNeeded:)`). The result is `(z >> 11) / 2^53`.
2. **Rounding.** Swift's `Int(x)` truncates (`Math.trunc`). `.rounded(.down)` is `Math.floor`. Plain `.rounded()` rounds halves away from zero, which `Math.round` doesn't do for negatives. `truncatingRemainder` is JavaScript's `%`.
3. **Paths.** In Core Graphics a fill, stroke or clip *uses up* the current path. Canvas keeps it. Every path must start with `beginPath()`. Where Swift builds a `CGMutablePath` and both fills and strokes it (icicles, sleigh body, star sprite), use `Path2D`.
4. **Roof-tile arcs.** `addArc(… startAngle: .pi, endAngle: 0, clockwise: true)` in the flipped (y-down) context becomes `ctx.arc(cx, cy, 10, Math.PI, 0, true)`. The scallops hang **downwards**. Check this against a screenshot.
5. **Rounded rectangles.** `CGPath(roundedRect:cornerWidth:cornerHeight:)` clamps the width and height radii separately: `ctx.roundRect(x, y, w, h, [{x: min(r, w/2), y: min(r, h/2)}])`. Skip rects with w ≤ 0 or h ≤ 0, as Swift does.
6. **Negative radii.** Canvas `arc` and `ellipse` throw on negative radii, while Core Graphics doesn't care. Use `Math.abs`.
7. **`vgrad`.** A linear gradient from the rect's top to its bottom, padded beyond both ends; fill only the rect.
8. **Additive light.** `.plusLighter` becomes `globalCompositeOperation = 'lighter'`. Glow and star sprites are 128 px pictures made once per colour, using the same quantised colour key (5 bits per channel) and the same radial stops (0 / 0.35 / 1).
9. **The mid-row haze.** `beginTransparencyLayer` plus `.sourceAtop` haze becomes: draw the mid row into an offscreen canvas with the same transform, fill the haze rect with `source-atop`, then draw that canvas back with an identity transform.
10. **Order of random calls.** Keep every `rng` call in the same order as the Swift, including calls made inside argument lists. One extra or missing call shifts the whole world.
11. **`Geo.weights` dominant biome** (`midRow`): on a tie, keep the **first** maximum, as Swift's `max(by:)` does.

Check: `index.html?still=10` draws one complete frame at t = 10 s, with no console errors.

### Phase 2: the live engine (`6-engine.js`, `worker.js`, `main.js`)

Mirror `LiveEngine.swift` and `LiveCompositor`, not the film renderer:

- **Design space:** height 1080, width `W = round(1080 × screen aspect)`. Bake scale = `clamp(pixelHeight / 1080, 0.3, 1.5)`, as in `LiveView.build()`.
- **Tiles:** four layers with parallax 0.08 / 0.22 / 0.55 / 1.0 (far hills, mid hills, mid row, front). Each tile is 1024 units wide plus an 8-unit margin either side, and covers y = 240 to 1080. Bake two tiles ahead of the camera and evict tiles more than one behind (`prepare(cam:)`). When drawing, show only the tile's middle plus 1 unit each side (the `contentsRect` trick), so there are no hairline seams and no doubled edges.
- **Which world:** far and mid hills use `scene(centre: 0)`. The mid row and front use `scene(forCam: camEq)`, where `camEq = (u0 + wD/2 − 960) / par`. Keep a cache of 5 scenes, each covering journeys k−1 to k+1.
- **Baking rules (`BakeState`):** `twinkle()` returns 1 for front tiles and 0.35 for the others. Front and mid-row tiles **record** sparkles, bulb glows and smoke as emitters instead of painting them. Coordinates go through the inverse of the tile's base transform (`ctx.getTransform().inverse()`). The scale is √(a² + b²). Sheep and the snowman are skipped while baking and drawn live.
- **Per frame, bottom to top** (the live z-order, which differs from the film): sky picture → clouds (cached pictures, moved by `cloudPosition`) → far-hill tiles → mid-hill tiles → mid-row tiles → Santa's halo (a normal-blend radial picture, 1280 units across, at pose.x + 250) → *back overlay*: sky twinkles, snowfall layer 0, Santa layer (no halo), snowfall layer 1, smoke replayed from mid-row emitters at strength × 0.8 → front tiles → *front overlay*: front emitters (sparkle, glow, smoke), sheep and snowman, chimney bursts, snowfall layer 2 → vignette picture.
- **Timing:** t = startT + seconds since the first frame, using `requestAnimationFrame`. The camera moves at 150 units per second. startT is random in [0, 20000) seconds, or 8 in preview mode so that Santa is over the rooftops. Allow `?t=` to fix it for tests. Fade the picture up from the night colour `rgb(9, 13, 56)` over 0.9 s once the first visible tiles are ready.
- **Speed:** draw snowflakes as small soft-disc sprites rather than hundreds of separate paths. If a tile isn't ready yet, skip it rather than wait. Close evicted `ImageBitmap`s.

Check: open `index.html` in Edge. It should run smoothly at full screen on Orac's display, with about 5 ms or less of main-thread time per frame in DevTools Performance, and memory should level off after 5 minutes.

### Phase 3: Windows host (`host/`)

`ScottishChristmas.csproj`: `net8.0-windows`, `UseWindowsForms`, NuGet `Microsoft.Web.WebView2`, with `web/dist/saver.html` as an embedded resource. For publishing: `PublishSingleFile`, `SelfContained`, `RuntimeIdentifier=win-x64`, `IncludeNativeLibrariesForSelfExtract`, `EnableCompressionInSingleFile`.

`Program.cs` handles the standard screensaver arguments (case-insensitive, and accepting `/p 1234`, `/p:1234` or `-p`):

| Argument | Behaviour |
|---|---|
| `/s` | Full screen on **every** monitor (`Screen.AllScreens`): one borderless, topmost form per screen, all sharing one `CoreWebView2Environment`. |
| `/p <hwnd>` | Preview inside the small Settings window: make the form a child of that window (`SetParent`, `WS_CHILD`), size it to the window's client rect, add `?preview=1`, and close when the parent window disappears. |
| `/c` or none | A small "About / no settings" dialog. |

The rest of the host:

- **Loading the page:** extract `saver.html` to `%LOCALAPPDATA%\ScottishChristmas\web\` and use that folder's parent as the WebView2 user-data folder. Then `SetVirtualHostNameToFolderMapping("saver.local", …)` and navigate to `https://saver.local/saver.html`. Don't use `NavigateToString`, because Blob workers need a proper origin.
- **Exiting:** WebView2 swallows input, so the page posts `exit` via `chrome.webview.postMessage` on keydown, mousedown, wheel, touch, or a mouse movement of more than 10 px from where it first was. The host closes every form. In `/s` mode, also hide the cursor (CSS `cursor: none`) and turn off the context menu, zoom, DevTools and browser accelerator keys.
- **Single instance:** use a named mutex, so Windows starting `/s` twice doesn't stack copies.
- **Background:** paint the form `rgb(9, 13, 56)` until the page is ready, to avoid a white flash.

`build.ps1`: `node tools/inline.mjs`, then `dotnet publish host -c Release`, then copy the exe to `dist\Scottish Christmas.scr`.
`install.ps1`: copy it to `%LOCALAPPDATA%\ScottishChristmas\` and set `HKCU\Control Panel\Desktop\SCRNSAVE.EXE` to that path, or tell the user to right-click the `.scr` and choose **Install**. `uninstall.ps1` reverses this.

Check: `"Scottish Christmas.scr" /s` fills all screens and exits on a key press or mouse move. `/p` shows in Settings → Personalisation → Lock screen → Screen saver. `/c` shows the dialog.

### Phase 3b: sound (`web/src/7-audio.js`)

All sound is **made in code** with the Web Audio API: no recordings, nothing to license, and nothing added to the download, in the same spirit as the artwork. *Silent Night* (Gruber, 1818) is in the public domain.

**Settings** (in the `/c` dialog, stored under `HKCU\Software\ScottishChristmas`, passed to the page as URL parameters):

| Setting | Choices | Default |
|---|---|---|
| Sound | Off / Effects only / Effects and ambience / Everything (effects, ambience and *Silent Night*) | **Off**, so a screensaver never surprises anyone. On the developer's own machines, set it to Everything when testing. |
| Volume | 0–100 % | 40 % |
| *Silent Night* | Every journey / every other journey | Every other journey (about every 3¾ minutes) |

**Sound effects**, all timed from the scene's own clock so they line up exactly with the picture:

1. **Sleigh bells.** Follow `santaPose()`. Fade in as he enters, hold steady while he hovers, and fade and rise slightly in pitch as he leaves. Jingle in time with the reindeer's gait (their legs run on `t × 9`, so one jingle cluster per stride). Pan left to right with the sleigh's x position (`StereoPannerNode`, pan = x / W × 2 − 1, clamped to ±0.7). The sound is several short bursts of inharmonic sine partials (around 2.4, 3.1, 4.7 and 6.2 kHz, decaying over 80–150 ms) over a little band-passed noise, with the timing jittered slightly so it never sounds mechanical.
2. **Present landing.** At each drop's `tLand`, play a soft low "whoomph" (filtered noise, low-pass falling from 400 to 120 Hz over 0.3 s), then a three-note rising chime from the C-major pentatonic scale. Choose the notes with `hashF(seed, …)` so each chimney has its own. Pan to the chimney's position.
3. **Robin.** Occasional two- or three-note chirps (fast pitch sweeps around 3–5 kHz) when the countryside or village weight is above 0.5. Space them 8–20 s apart at random, pan them at random, and keep them quiet.
4. **Winter wind ambience.** A continuous, very soft bed made from two layers of filtered noise: a low rumble (low-pass around 250 Hz) and an airy whistle (band-pass around 800–1,400 Hz, its centre drifting slowly). Each layer's level and filter follow `Geo.weights()` at the centre of the screen, crossfading over about 3 s. It is more open and gusty over the countryside (with occasional swells of 4–8 s), muffled and hushed in the forest (lower level, low-pass down to about 600 Hz, a faint creak of branches now and then), calm and still in the village, and quietest in the towns. Gusts are random but seeded, so the same journey always sounds the same. The wind sits about 18 dB below the effects and ducks a further 6 dB while *Silent Night* plays.
5. **Mixing.** A shared, gentle reverb (a `ConvolverNode` whose impulse is made in code: 2.5 s of decaying stereo noise) at about 25 % wet. A compressor (`DynamicsCompressorNode`) on the master output so nothing ever spikes.

***Silent Night*** **on a music box.** Each note is a sine wave plus quieter partials at ×2 and ×5.4 of its frequency, with a soft attack and an exponential decay over about 1.6 s. Add slight detuning between notes for warmth and play it through the reverb. Play it an octave above the written pitches. Tempo: a dotted crotchet at 50 bpm (a quaver lasts 0.4 s), so one verse takes about 29 s. Start it as the Scottish village comes into view, about 50 s into each journey (check against `Geo.b3`), and let it end as the last town begins. Duck it by 30 % while the sleigh bells play. Add an optional soft bass note on each bar's chord (C or G, at 25 % of the melody's volume).

Melody in C major, 6/8. Each entry is note and length in quavers; middle C is C4:

```
Bar 1  "Si-lent night"           G4 1.5, A4 0.5, G4 1, E4 3      chord C
Bar 2  "Ho-ly night"             G4 1.5, A4 0.5, G4 1, E4 3      chord C
Bar 3  "All is calm"             D5 2,   D5 1,   B4 3            chord G
Bar 4  "All is bright"           C5 2,   C5 1,   G4 3            chord C
Bar 5  "Round yon vir-gin"       A4 2,   A4 1,   C5 1.5, B4 0.5, A4 1   chord F
Bar 6  "Mo-ther and child"       G4 1.5, A4 0.5, G4 1, E4 3      chord C
Bar 7  "Ho-ly in-fant so"        A4 2,   A4 1,   C5 1.5, B4 0.5, A4 1   chord F
Bar 8  "ten-der and mild"        G4 1.5, A4 0.5, G4 1, E4 3      chord C
Bar 9  "Sleep in hea-ven-ly"     D5 2,   D5 1,   F5 1.5, D5 0.5, B4 1   chord G
Bar 10 "peace"                   C5 3,   E5 3                    chord C
Bar 11 "Sleep in hea-ven-ly"     C5 1.5, G4 0.5, E4 1, G4 1.5, F4 0.5, D4 1   chord C, then G for the second half
Bar 12 "peace"                   C4 6                            chord C
```

Every bar adds up to 6 quavers; check this in a unit test.

**Engineering:**
- **Scheduling.** Use the standard look-ahead scheduler: every 50 ms, schedule all sound events in the next 250 ms on `AudioContext.currentTime`, mapped from scene time. Never trigger sounds from inside `requestAnimationFrame`.
- **Which windows play sound.** Only the window on the primary monitor. All other windows, and the `/p` preview, stay silent.
- **Starting and stopping.** On start, fade the master volume up over 2 s, beginning 1 s after the picture appears. On exit, the host hides the windows immediately, the page fades the sound down over 150 ms, then the host closes. Sound mustn't carry on after the picture has gone, or cut off with a click, including when Windows locks the screen.
- **Autoplay.** The host adds `--autoplay-policy=no-user-gesture-required` to `AdditionalBrowserArguments`. Without it, WebView2 blocks the sound.
- **Listening without installing.** Add `tools/audio-preview.mjs`, which renders one full journey (112 s) of sound through an `OfflineAudioContext` to `dist\journey-audio.wav`. Add a "Start sound" button on the development page as well.

Check: listen to `journey-audio.wav`. The wind should change audibly but gently between town, countryside, forest and village. The bells should rise and fall with Santa's three visits. Each landing should have its chime. *Silent Night* should play once, in tune and in time, with no clicks or clipping. Then run `/s` with sound on: it should start gently and stop at once on a mouse move.

### Phase 4: verify against the Mac

1. **Faithfulness.** Using `tools/render-test.mjs` (Playwright driving Edge), render the live composition at t = 10, 28, 46 and 64 s at 1920×1080, and compare them side by side with `docs/scene-10.jpg`, `scene-28`, `scene-46` and `scene-64` in the Mac repo. These are film frames, so the far hills, castle and moon placement will differ slightly (see the "Differences from the film" section of `PROGRESS.md`). The houses, chimneys, trees and Santa's position should match. If the houses differ, the RNG port is wrong: test `hashF(1, 2)` and `RNG(20261125).u()` against values printed by a small Swift snippet if a Mac is to hand.
2. **Seams.** Step t in 1/60 s increments across a tile boundary at x = 1024. There should be no visible line.
3. **Endurance.** Run `/s` for 30 minutes and watch memory in Task Manager; it should stay flat. Run for a whole journey (112 s) with Santa's drops landing in chimneys.
4. **Displays.** Test 100%, 150% and 200% scaling, an ultra-wide display if available, and two monitors.
5. **Graphics hardware, on both machines.** Run `/gpu` and check that "Canvas" and "Compositing" say *Hardware accelerated*. Then run `/s /diag` for 5 minutes and record the following in a table in the README:

   | | Zen (RTX 3080) | Orac (Intel HD) |
   |---|---|---|
   | Renderer string | | |
   | Software mode | must be **no** | must be **no** |
   | Average / worst frame time | | |
   | Resolution level settled at | | |
   | CPU % / GPU % (Task Manager, 3D engine) | | |

   Pass criteria: no software mode on either machine. Zen holds 60 fps at full resolution. Orac holds 60 fps, at most one resolution step down, with no visible stutter when new scenery tiles arrive. If Orac misses this, profile in DevTools (`/s /diag /devtools` in debug builds) before changing anything else. Likely causes are tile uploads that are too large (lower bake scale on Orac) or too many additive sprites per frame (batch the emitters by colour).
6. **Remote Desktop check.** Run it once over Remote Desktop, where Windows has no real GPU. It should notice software mode, drop to the lowest resolution and still run without errors.

### Phase 5: package and document

- `dist\Scottish-Christmas-Screensaver-Windows-1.0.0.zip` containing the `.scr`, `install.ps1`, `uninstall.ps1` and a short README.
- README sections: what it is (reuse the Mac README's description and screenshots), install, uninstall, troubleshooting, and how it's made.
- Troubleshooting must cover SmartScreen. The `.scr` is unsigned, so Windows will warn "Windows protected your PC" the first time: choose **More info → Run anyway**. Alternatively, right-click the file, open **Properties** and tick **Unblock**.
- Optionally, publish a GitHub release with the zip.

## 5. Risks and mitigations

| Risk | Mitigation |
|---|---|
| The RNG port is subtly wrong, so the world differs from the Mac | Test-vector check in phase 4; the scene still looks right, just with different houses |
| WebView2 throttles animation in a background or occluded window | Set `CoreWebView2Controller.IsVisible = true`; the forms are topmost, so this shouldn't arise |
| The `/p` child-window preview is temperamental in the Settings app | Fall back to a static frame (`?still=8`) in preview mode |
| Dropped frames on 4K or on Orac's Intel graphics | Adaptive resolution (section 1a, item 5); bake scale capped at 1.5 |
| Canvas silently falls back to software (old driver, GPU on the blocklist) | Start-up renderer check and `/diag` overlay make it visible; update the Intel or NVIDIA driver first, then consider `--ignore-gpu-blocklist` |
| Sound plays unexpectedly (an office, late at night) | Off by default; only the primary screen plays; quick fade-out on exit |
| Sound out of step with the picture after a long run | All sounds are scheduled from scene time; the scene-to-audio clock mapping is recalculated every minute |
| SmartScreen blocks the unsigned `.scr` | Documented; code signing is a later option |

## 6. Prompt to start Claude Code on Orac

> Read `PLAN-windows-scottish-christmas.md` in this folder. First create a public GitHub repository, `jammach/Windows-Scottish-Christmas-Screensaver` (using `gh repo create`; install the GitHub CLI with `winget install GitHub.cli` and sign in with `gh auth login` if needed). Commit this plan to it as `PLAN.md` and push, so that the other machine can pull it. Then clone https://github.com/jammach/Mac-Scottish-Christmas-Screensaver alongside it and read its Swift sources in full. Then carry out the plan phase by phase, committing at the end of each phase and stopping to show me the phase 4 comparison images before packaging. Graphics-hardware use (section 1a) is a requirement: show me the `/gpu` and `/diag` results from this machine (Orac, Intel HD), and give me the exact commands to repeat the check on Zen (RTX 3080). Before switching sound on in the screensaver, send me `journey-audio.wav` (phase 3b) to listen to.
