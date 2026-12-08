# LiquidNotch — Performance & Success Roadmap

Goal: Make **LiquidNotch** run smoothly on all Windows 11 laptops (including 8 GB RAM / integrated GPU systems and during heavy workloads like Google Meet, multi-tab browsers, and IDEs) with **zero freezes**, **zero PowerShell background processes**, and **~200–280 MB total RAM**.

---

## Current Baseline vs. Target

| Metric | Original | Current (Post-Consolidation) | Target (All Phases Complete) |
| --- | --- | --- | --- |
| Background `powershell.exe` processes | 7 processes (~273 MB) | 3 processes (~130 MB) | **0 processes (~0 MB)** |
| Total App RAM (Idle) | 590–800+ MB | ~475 MB | **~220–280 MB** |
| Idle CPU Usage | 6.7%–9.7% | ~4%–7% | **< 1.5%** |
| Heavy GPU / Video Call Behavior | Notch & zoom freeze | Adaptive polling + cursor fallback | **Auto reduced-refraction + blur fallback** |

---

## Phase 1 — Instant Stability & Call/GPU Resilience (Electron + React)
*Keep the current UI/feature set intact while preventing stalls during Google Meet, Zoom, or gaming.*

1. **Main-Process Notch `blur` Safety Net** (`src/main/windowManager.ts`, `src/renderer/island/Island.tsx`)
   - When the expanded Notch/Island window loses focus (`win.on('blur')`) while `this._islandH > 50`, emit a collapse signal to the renderer so clicking away **always** closes the Notch even if a renderer frame was delayed by GPU load.
2. **Performance / Reduced Glass Mode** (`src/shared/configSchema.ts`, `src/renderer/settings/Settings.tsx`, `src/renderer/shared/GlassSurface.tsx`)
   - Add an `appearance.glassQuality` (or `performance.reducedGlass`) setting: **Full Liquid Glass** vs. **Lightweight Glass** (CSS `backdrop-filter` / translucent tint without 3-pass SVG `feDisplacementMap`).
   - Add **Auto-Reduce under Load / Fullscreen**: automatically fall back to lightweight glass when a fullscreen app/game is active or Windows Battery Saver is on.
3. **Pause Offscreen Animations** (`src/renderer/island/Island.tsx`, `src/renderer/taskbar/Taskbar.tsx`)
   - Pause CSS/Framer animations (equalizer bars, ambient art loops) whenever `opacity === 0` / hidden so Chromium GPU isn't waking up invisibly.

---

## Phase 2 — Replace PowerShell Workers with the Native C++ Addon (`native/`)
*Eliminate all 3 remaining `powershell.exe` processes (~130 MB RAM & ~2–3% CPU) using the C++ Node-API addon already scaffolded in `native/src/`.*

1. **Verify & Build Native Addon** (`native/binding.gyp`, `package.json`)
   - Ensure `npm run native:build` compiles cleanly into `native/build/Release/` and loads via `tryAddon()` in `src/main/nativeBridge.ts`.
   - Bundle the compiled `.node` binary in `electron-builder` (`package.json` `extraResources` / `asarUnpack`).
2. **Migrate Win32 Window & Taskbar Watcher** (`native/src/taskbar_manager.cpp`, `native/src/window_hook.cpp`)
   - Replace `ensureWin32Watcher()`:
     - Event-driven `SetWinEventHook` (`EVENT_SYSTEM_FOREGROUND`, `EVENT_OBJECT_SHOW/HIDE/NAMECHANGE`) instead of `180ms` `Start-Sleep` polling.
     - Native `Shell_TrayWnd` / `Shell_SecondaryTrayWnd` guard & restore.
     - Native `EnumWindows` + `HICON` -> PNG buffer icon extraction with PID caching.
3. **Migrate System Controls & Status Queries** (`native/src/system_controls.cpp`)
   - Replace `ensureControlWorker()`:
     - Volume get/set & mute via Core Audio (`IAudioEndpointVolume`) + `IMMNotificationClient` push events.
     - Brightness via `WmiMonitorBrightness` / DXVA2 (`MonitorConfigurationAPI`).
     - Battery via Win32 `GetSystemPowerStatus()` (microseconds, zero WMI).
     - Wi-Fi / Ethernet status via Win32 `GetAdaptersAddresses` + WLAN API (`wlanapi.h`).
     - Bluetooth / Night Light toggles via WinRT C++/WinRT.
4. **Migrate Media & Toast Notifications** (`native/src/media_session.cpp`)
   - Replace `ensureWinRTWatcher()`:
     - WinRT SMTC (`GlobalSystemMediaTransportControlsSessionManager`) session & timeline events + thumbnail stream.
     - Bluetooth/audio endpoint transition auto-pause.
     - `UserNotificationListener` toast forwarding.

---

## Phase 3 — Electron Memory & GPU Optimization
*Keep Chromium's footprint tight across long sessions.*

1. **On-Demand Secondary Windows** (`src/main/windowManager.ts`)
   - Keep **Taskbar** and **Island** preloaded for instant hover.
   - Destroy **Settings** on close (instead of hiding) and lazy-create **Launchpad** & **Controls** on first open.
2. **Shared Icon Cache & Memory Hygiene** (`src/main/nativeBridge.ts`, `src/renderer/shared/GlassSurface.tsx`)
   - Cache app icons once in the main process with a bounded LRU map; pass lightweight updates instead of re-sending base64 payloads.
   - Cache `GlassSurface` SDF PNG data URLs by rounded `(w, h, r, bezel)` key so identical dimensions reuse the same PNG without re-encoding.

---

## Phase 4 — Windows 11 Reliability, Packaging & Release Polish
*Make it safe and dependable for end users on any Windows 11 machine.*

1. **Taskbar Crash-Safety Watchdog**
   - Guarantee the native Windows taskbar (`Shell_TrayWnd`) is **always** restored if LiquidNotch exits unexpectedly or crashes (native exit hook / lightweight guard).
2. **DPI & Multi-Monitor Matrix Testing**
   - Verify **Floating**, **Docked**, and **Blurred** Taskbar + **Island** / **Notch** + **Launchpad** at `100%`, `125%`, and `150%` Windows DPI scaling (`1366×768`, `1920×1080`, `2560×1440`).
3. **Installer, Startup & Auto-Update**
   - Clean NSIS install/uninstall (restoring Windows taskbar on uninstall), optional "Launch at Windows Startup" toggle in Settings (`General`), and verified GitHub Releases updates via `.github/workflows/release.yml`.

---

## Recommended Implementation Order
1. **Phase 1** (1–2 sessions) — immediate fix for Google Meet / heavy GPU lag and Notch collapse safety.
2. **Phase 2** (2–4 sessions) — biggest RAM & CPU win (removes all 3 PowerShell processes).
3. **Phase 3 & Phase 4** (1–2 sessions) — memory polish, crash recovery, and release verification.
