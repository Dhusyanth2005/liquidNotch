# LiquidNotch — Windows Integration & Performance Solution

## 1. Root Cause Analysis

### Why the app & audio stutter
LiquidNotch currently spawns heavy background `powershell.exe` processes that compile C# (`Add-Type` -> `csc.exe`) repeatedly:
1. **`keepHiddenTimer`** (`src/main/index.ts`) calls `native.hideWindowsTaskbar()` every **2 seconds**, spawning a new `powershell.exe` and compiling `TBHide`.
2. **`startAppsPolling`** (`src/main/ipcHandlers.ts`) calls `native.getRunningApps()` every **8 seconds**, spawning `powershell.exe` and compiling `IconExtractor` (`System.Drawing` + `EnumWindows`).
3. Repeated `csc.exe` compilation spikes CPU and disk I/O continuously, causing audio playback (`Feishin` / `mpv`) and Electron's UI/hover loop to stutter.

### What happens when Bluetooth turns On or Off
1. **Windows taskbar pops back up**: Connecting/disconnecting Bluetooth triggers `WM_DEVICECHANGE` and tray-icon updates in `explorer.exe`. Windows automatically calls `ShowWindow(Shell_TrayWnd, SW_SHOW)`, overriding the previous hide.
2. **Audio & Core Audio handoff**: Windows Audio Service (`audiosrv`) tears down the Bluetooth A2DP endpoint and switches the default output device back to internal speakers (~300ms–1s). During that handoff, Core Audio queries (`GetDefaultAudioEndpoint` / `IAudioSessionManager2`) temporarily block.

### Why we should NOT directly modify `explorer.exe` / Windows' taskbar UI
- Windows 11's taskbar (`Shell_TrayWnd`) is rendered inside `explorer.exe` using private internal XAML/WinUI APIs.
- Modifying it requires C++ DLL injection into `explorer.exe` (like Windhawk/ExplorerPatcher), which breaks on Windows updates and triggers antivirus/Defender flags.
- Keeping LiquidNotch's own React/Electron taskbar gives full UI control; hiding `Shell_TrayWnd` itself (`ShowWindow(h, 0)`) takes `< 0.01ms` and causes **zero** lag when done without spawning PowerShell repeatedly.

---

## 2. Recommended Solution

### A. Eliminate periodic PowerShell + `csc.exe` spawns
Replace all `setInterval` polling that spawns `powershell.exe` with **single persistent workers** that compile C# **once** at startup and loop in-memory:

| Feature | Current | Target |
|---|---|---|
| Media detection | `watchMedia()` persistent worker *(done)* | Keep single worker, ~2ms per in-memory tick |
| Windows taskbar hide | `keepHiddenTimer` spawning PS every 2s | Persistent `startTaskbarGuard()` checking `IsWindowVisible` every `250ms` |
| Running apps list | `startAppsPolling` spawning PS every 8s | Persistent `watchRunningApps()` caching icons by `exe` path, emitting only on window changes |

### B. Instant Taskbar Re-hide on Bluetooth / Device Events
- A persistent `startTaskbarGuard()` compiles `TBGuard` **once** and checks `IsWindowVisible(Shell_TrayWnd)` every `250ms` in-memory (~0.05% CPU, zero spawns).
- When `explorer.exe` restores `Shell_TrayWnd` during a Bluetooth/audio switch, it is hidden again within `< 250ms`.

### C. Avoid Core Audio Contention During Bluetooth Switching
- In `watchMedia()` (`src/main/nativeBridge.ts`), keep WinRT and COM timeouts short (`2500ms`) inside the isolated worker process so an `audiosrv` endpoint lock never blocks Electron's main process or the `16ms` notch hover loop.
- Optionally pause Core Audio peak checks (`AudioCheckW`) for 1–2 seconds when an audio endpoint change is detected, relying on SMTC + window title during the handoff.

### D. Optional Long-Term Upgrade: Native C++ Addon (`.node`)
- Moving `ShowWindow`, `GetForegroundWindow`, `EnumWindows`, `IAudioEndpointVolume`, and `IAudioMeterInformation` into a small prebuilt N-API C++ addon (`native/prebuilt/liquidnotch_native.node`, which `nativeBridge.ts` already has a `tryAddon()` hook for) removes **all** `powershell.exe` child processes completely (< 0.1ms direct Win32 calls).
