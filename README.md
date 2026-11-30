# 🌊 LiquidNotch

> **iOS/macOS-inspired Liquid Glass desktop experience for Windows 11**

Transform your Windows 11 desktop with a custom floating taskbar, Dynamic Island, and quick controls — all with a stunning Liquid Glass aesthetic.

---

## ✨ Features

| Feature | Description |
|---|---|
| 🧊 **Liquid Glass Taskbar** | Floating, translucent taskbar with running app icons and smooth animations |
| 🏝️ **Dynamic Island** | macOS-style pill showing music, notifications, and volume OSD |
| 🎛️ **Quick Controls** | Volume, brightness, Wi-Fi, Bluetooth, battery at a glance |
| ⚙️ **Settings** | Fully customizable appearance, behavior, and animations |

---

## 🏗️ Architecture

```
React (UI) ←→ Electron IPC ←→ Node.js (Main) ←→ C++ Native Addon ←→ Win32 / WinRT APIs
```

- **Frontend**: React 18 + TypeScript + Framer Motion
- **Desktop**: Electron 31 + electron-vite
- **Native**: C++ node-addon-api → Win32 API, WASAPI, SMTC, WlanApi, BluetoothApis

---

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- npm 9+
- Visual Studio 2022 with "Desktop development with C++" workload
- Windows 11

### Install & Run

```bash
# Install dependencies
npm install

# Build native addon (requires VS2022 + node-gyp)
npm run native:build

# Start in development mode
npm run dev
```

### Build for Distribution

```bash
npm run package
```

---

## 📁 Project Structure

```
LiquidNotch/
├── src/
│   ├── main/           # Electron main process
│   ├── preload/        # Context bridge scripts (per window)
│   └── renderer/
│       ├── taskbar/    # Floating taskbar UI
│       ├── island/     # Dynamic Island UI
│       ├── controls/   # Quick Controls panel
│       ├── settings/   # Settings window
│       └── shared/     # Shared components & hooks
├── native/             # C++ native addon (Win32 / WinRT)
│   └── src/
│       ├── addon.cpp           # NAPI entry point
│       ├── taskbar_manager.*   # Windows taskbar hide/show, app enumeration
│       ├── media_session.*     # Windows Media Session (SMTC)
│       ├── system_controls.*   # Volume, brightness, battery, Wi-Fi, BT
│       └── window_hook.*       # Foreground window tracking
└── resources/          # Icons and assets
```

---

## 🔧 Development

### Native Addon

The C++ addon (`native/`) must be compiled before first run:

```bash
# Install node-gyp globally if not present
npm install -g node-gyp

# Build the addon
cd native
node-gyp configure --msvs_version=2022
node-gyp build
```

### IPC Channels

| Channel | Direction | Description |
|---|---|---|
| `media:current` | main→renderer | Now-playing info |
| `media:control` | renderer→main | play/pause/next/prev |
| `volume:get/set` | bidirectional | Master volume |
| `brightness:get/set` | bidirectional | Monitor brightness |
| `taskbar:apps` | main→renderer | Running app list |
| `wifi:status/set` | bidirectional | Wi-Fi state |
| `bluetooth:status/set` | bidirectional | Bluetooth state |
| `battery:status` | main→renderer | Battery info |
| `config:get/set` | bidirectional | Settings persistence |

---

## 🎨 Design Tokens

```css
--glass-bg:     rgba(20, 20, 30, 0.72)
--glass-border: rgba(255, 255, 255, 0.14)
--glass-blur:   blur(32px) saturate(180%)
--glass-shadow: 0 8px 40px rgba(0,0,0,0.5)
--glass-radius: 22px
```

---

## ⚠️ Notes

- **Hiding the Windows Taskbar** requires the app to restore it on exit (handled automatically)
- **Monitor brightness** via DXVA2 may not work on all external monitors (depends on DDC/CI support)
- **Bluetooth toggle** opens Windows Settings as a fallback (full programmatic control requires signed drivers)
- Build the native addon with the **same Node.js bitness** (x64) as your Electron version

---

## 📄 License

MIT © LiquidNotch
