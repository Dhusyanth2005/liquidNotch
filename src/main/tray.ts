import { Tray, Menu, nativeImage, app } from 'electron'
import { join } from 'path'
import type { WindowManager } from './windowManager'

export function setupTray(wm: WindowManager): Tray {
  // Use a simple built-in icon if the resource doesn't exist yet
  const iconPath = join(app.getAppPath(), 'resources/icons/tray.png')
  let icon: Electron.NativeImage
  try {
    icon = nativeImage.createFromPath(iconPath)
  } catch {
    icon = nativeImage.createEmpty()
  }

  const tray = new Tray(icon.isEmpty() ? nativeImage.createEmpty() : icon)
  tray.setToolTip('LiquidNotch')

  const contextMenu = Menu.buildFromTemplate([
    { label: 'LiquidNotch', enabled: false },
    { type: 'separator' },
    { label: 'Settings', click: () => wm.createSettingsWindow() },
    { label: 'Quick Controls', click: () => wm.toggleControls() },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() }
  ])

  tray.setContextMenu(contextMenu)

  tray.on('double-click', () => wm.createSettingsWindow())

  return tray
}
