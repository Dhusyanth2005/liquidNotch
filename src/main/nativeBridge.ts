/**
 * nativeBridge.ts — Works WITHOUT the C++ addon.
 * All features use PowerShell + Electron APIs as fallback.
 */

import { spawn, spawnSync } from 'child_process'
import { app as electronApp, net } from 'electron'
import { writeFileSync, unlinkSync } from 'fs'
import { join } from 'path'
import { tmpdir } from 'os'

// ─── PS runner ───────────────────────────────────────────────────────────────

function runPS(script: string, timeoutMs = 10_000): Promise<string> {
  const tmp = join(tmpdir(), `liquidnotch_${Date.now()}_${Math.random().toString(36).slice(2)}.ps1`)
  writeFileSync(tmp, `\uFEFF${script}`, 'utf8')
  return new Promise(resolve => {
    let out = ''
    const child = spawn(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', tmp],
      { windowsHide: true }
    )
    child.stdout?.on('data', (d: Buffer) => { out += d.toString('utf8') })
    const cleanup = () => { try { unlinkSync(tmp) } catch { } }
    child.on('close', () => { cleanup(); resolve(out.trim()) })
    child.on('error', () => { cleanup(); resolve('') })
    setTimeout(() => { try { child.kill() } catch { }; cleanup(); resolve(out.trim()) }, timeoutMs)
  })
}

function runPSSync(script: string, timeoutMs = 6_000): string {
  const tmp = join(tmpdir(), `liquidnotch_s_${Date.now()}.ps1`)
  writeFileSync(tmp, `\uFEFF${script}`, 'utf8')
  try {
    const r = spawnSync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', tmp],
      { encoding: 'utf8', timeout: timeoutMs, windowsHide: true }
    )
    return (r.stdout || '').trim()
  } finally {
    try { unlinkSync(tmp) } catch { }
  }
}

// ─── Electron icon cache ──────────────────────────────────────────────────────

const _iconCache = new Map<string, string>()
const _albumArtCache = new Map<string, { art: string | null; ts: number }>()

function cleanMusicQuery(s: string): string {
  return s
    .replace(/^[▶⏸⏹♫♪\s]+/, '')
    .replace(/\s*[\(\[](?:feat\.?|ft\.?|official\s*video|official\s*audio|lyric\s*video|lyrics|audio|hd|4k|flac|mp3|remaster(?:ed)?[^\)\]]*)[\)\]]/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
}

async function fetchJson(url: string, headers?: Record<string, string>): Promise<any | null> {
  try {
    const fn = net?.fetch ? net.fetch.bind(net) : fetch
    const res = await fn(url, { headers, signal: AbortSignal.timeout(4500) })
    if (!res.ok) return null
    return await res.json()
  } catch { return null }
}

async function downloadAsBase64(url: string): Promise<string | null> {
  try {
    const fn = net?.fetch ? net.fetch.bind(net) : fetch
    const res = await fn(url, { signal: AbortSignal.timeout(4500) })
    if (!res.ok) return null
    const buf = Buffer.from(await res.arrayBuffer())
    return buf.length > 0 ? buf.toString('base64') : null
  } catch { return null }
}

async function tryItunesArt(query: string, country = ''): Promise<string | null> {
  if (!query) return null
  const cParam = country ? `&country=${country}` : ''
  const data = await fetchJson(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&limit=5${cParam}`)
  const results: any[] = Array.isArray(data?.results) ? data.results : []
  for (const r of results) {
    if (r?.artworkUrl100) {
      const b64 = await downloadAsBase64(String(r.artworkUrl100).replace('100x100bb', '300x300bb'))
      if (b64) return b64
    }
  }
  return null
}

async function tryDeezerArt(query: string): Promise<string | null> {
  if (!query) return null
  const data = await fetchJson(`https://api.deezer.com/search?q=${encodeURIComponent(query)}&limit=5`)
  const items: any[] = Array.isArray(data?.data) ? data.data : []
  for (const item of items) {
    const url: string | undefined = item?.album?.cover_big || item?.album?.cover_medium || item?.album?.cover
    if (url) {
      const b64 = await downloadAsBase64(url)
      if (b64) return b64
    }
  }
  return null
}

async function tryMusicBrainzArt(title: string, artist: string): Promise<string | null> {
  if (!title) return null
  const q = artist ? `recording:"${title}" AND artist:"${artist}"` : `recording:"${title}"`
  const data = await fetchJson(
    `https://musicbrainz.org/ws/2/recording/?query=${encodeURIComponent(q)}&fmt=json&limit=4`,
    { 'User-Agent': 'LiquidNotch/1.0 (https://github.com/Dhusyanth2005/liquidNotch)' }
  )
  const recs: any[] = Array.isArray(data?.recordings) ? data.recordings : []
  for (const rec of recs) {
    const releases: any[] = Array.isArray(rec?.releases) ? rec.releases : []
    for (const rel of releases) {
      if (!rel?.id) continue
      const b64 = await downloadAsBase64(`https://coverartarchive.org/release/${rel.id}/front-250`)
      if (b64) return b64
    }
  }
  return null
}

function parseDurationSec(txt: string): number {
  const parts = txt.split(':').map(Number)
  if (parts.some(isNaN)) return 0
  if (parts.length === 2) return parts[0] * 60 + parts[1]
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2]
  return 0
}

async function tryYouTubeArt(title: string, artist: string): Promise<string | null> {
  if (!title) return null
  try {
    const query = `${title} ${artist} audio`.trim()
    const fn = net?.fetch ? net.fetch.bind(net) : fetch
    const res = await fn(`https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      signal: AbortSignal.timeout(5000)
    })
    if (!res.ok) return null
    const html = await res.text()
    const marker = 'var ytInitialData = '
    const start = html.indexOf(marker)
    if (start < 0) return null
    const end = html.indexOf(';</script>', start)
    if (end < 0) return null
    const json = JSON.parse(html.slice(start + marker.length, end))

    const contents: any[] =
      json?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents ?? []
    const videos: any[] = []
    for (const sec of contents) {
      for (const item of sec?.itemSectionRenderer?.contents ?? []) {
        if (item?.videoRenderer?.videoId) videos.push(item.videoRenderer)
      }
    }
    if (videos.length === 0) return null

    const titleWords  = title.toLowerCase().split(/\s+/).filter(w => w.length > 1)
    const artistWords = artist.toLowerCase().split(/\s+/).filter(w => w.length > 1)
    const junkWords   = ['reaction', 'cover', 'karaoke', 'remix', 'slowed', 'reverb', '8d', 'tutorial', 'guitar', 'piano', 'live']
    const qLower      = `${title} ${artist}`.toLowerCase()

    let bestId: string | null = null
    let bestScore = -Infinity

    for (const v of videos.slice(0, 10)) {
      const vTitle   = (v.title?.runs?.map((r: any) => r.text).join('') ?? '').toLowerCase()
      const channel  = (v.ownerText?.runs?.map((r: any) => r.text).join('') ?? '').toLowerCase()
      const durSec   = parseDurationSec(v.lengthText?.simpleText ?? '')

      let titleHits = 0
      for (const w of titleWords) { if (vTitle.includes(w)) titleHits++ }
      if (titleWords.length > 0 && titleHits < Math.ceil(titleWords.length * 0.5)) continue

      let score = titleHits * 4
      for (const w of artistWords) {
        if (vTitle.includes(w) || channel.includes(w)) score += 3
      }
      if (channel.endsWith('- topic') || channel.includes('vevo')) score += 6
      if (vTitle.includes('official audio') || vTitle.includes('audio')) score += 3
      for (const j of junkWords) {
        if (!qLower.includes(j) && vTitle.includes(j)) score -= 6
      }
      if (durSec > 0 && (durSec < 45 || durSec > 720)) score -= 8

      if (score > bestScore) {
        bestScore = score
        bestId = v.videoId
      }
    }

    if (!bestId || bestScore < 4) return null
    return await downloadAsBase64(`https://i.ytimg.com/vi/${bestId}/mqdefault.jpg`)
  } catch { return null }
}

async function fetchAlbumArtFallback(title: string, artist: string, album = ''): Promise<string | null> {
  const key = `${title}::${artist}`.toLowerCase()
  const cached = _albumArtCache.get(key)
  if (cached) {
    if (cached.art) return cached.art
    if (Date.now() - cached.ts < 30_000) return null
  }

  const cTitle  = cleanMusicQuery(title)
  const cArtist = artist.toLowerCase() === 'feishin' ? '' : cleanMusicQuery(artist)
  const firstArtist = cArtist.split(/[,;&\/]/)[0]?.trim() ?? ''
  const cAlbum  = cleanMusicQuery(album)

  const queries = Array.from(new Set([
    `${cTitle} ${cArtist}`.trim(),
    firstArtist && firstArtist !== cArtist ? `${cTitle} ${firstArtist}`.trim() : '',
    cAlbum && firstArtist ? `${cAlbum} ${firstArtist}`.trim() : '',
    cTitle,
  ].filter(Boolean)))

  let art: string | null = null
  for (const q of queries) {
    art = await tryItunesArt(q)
    if (art) break
  }
  if (!art) {
    for (const q of queries) {
      art = await tryItunesArt(q, 'in')
      if (art) break
    }
  }
  if (!art) {
    for (const q of queries) {
      art = await tryDeezerArt(q)
      if (art) break
    }
  }
  if (!art && cTitle) {
    art = await tryMusicBrainzArt(cTitle, firstArtist)
  }
  if (!art && cTitle) {
    art = await tryYouTubeArt(cTitle, firstArtist)
  }

  console.log(`[Media] art lookup "${cTitle}" / "${cArtist}" -> ${art ? `OK (${art.length} chars)` : 'MISS'}`)
  if (_albumArtCache.size > 60) _albumArtCache.clear()
  _albumArtCache.set(key, { art, ts: Date.now() })
  return art
}

async function getElectronIcon(exePath: string): Promise<string> {
  if (!exePath || !exePath.includes('\\')) return ''
  if (_iconCache.has(exePath)) return _iconCache.get(exePath)!
  try {
    const img = await electronApp.getFileIcon(exePath, { size: 'large' })
    const b64 = img.toPNG().toString('base64')
    if (b64) _iconCache.set(exePath, b64)
    return b64
  } catch { return '' }
}

// ─── C++ addon (optional) ─────────────────────────────────────────────────────

let _addon: any = null
function tryAddon(): any {
  if (_addon !== null) return _addon
  try {
    const p = join(electronApp.getAppPath(), 'native/prebuilt/liquidnotch_native.node')
    _addon = require(p)
    console.log('[NativeBridge] C++ addon loaded')
  } catch { _addon = false }
  return _addon || null
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AppInfo { pid: number; hwnd: number; title: string; exe: string; icon: string }
export interface InstalledApp { name: string; appId: string; exe: string; icon: string }
export interface MediaInfo { title: string; artist: string; album: string; albumArt: string | null; isPlaying: boolean; duration: number; position: number }
export interface BatteryInfo { percentage: number; isCharging: boolean; timeRemaining: number }
export interface WifiInfo { connected: boolean; ssid: string; signalStrength: number; enabled: boolean }
export interface BtInfo { enabled: boolean; devices: { name: string; connected: boolean }[] }

let _installedAppsCache: InstalledApp[] | null = null

// ─── Native bridge ────────────────────────────────────────────────────────────

export const native = {

  // ── Taskbar hide/show via SHAppBarMessage + ShowWindow ────────────────────
  hideWindowsTaskbar(): void {
    // Only SW_HIDE — do NOT set auto-hide via SHAppBarMessage(lParam=1)
    // because auto-hide causes Windows to pop it back up on mouse-to-bottom-edge.
    const script = `
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public class TBHide {
    [DllImport("user32.dll")] public static extern IntPtr FindWindow(string c, string w);
    [DllImport("user32.dll")] public static extern IntPtr FindWindowEx(IntPtr p, IntPtr a, string c, string w);
    [DllImport("user32.dll")] public static extern bool   ShowWindow(IntPtr h, int n);
    [DllImport("user32.dll")] public static extern bool   SetWindowPos(IntPtr h, IntPtr i, int x,int y,int cx,int cy, uint f);
}
'@ -IgnoreWarnings 2>\$null
function Hide-Tray(\$h) {
    if (\$h -eq [IntPtr]::Zero) { return }
    [TBHide]::ShowWindow(\$h, 0) | Out-Null
    # Also move off-screen as belt-and-suspenders
    [TBHide]::SetWindowPos(\$h, [IntPtr]::Zero, 0, 9999, 0, 0, 0x0001 -bor 0x0002 -bor 0x0010) | Out-Null
}
Hide-Tray([TBHide]::FindWindow("Shell_TrayWnd", \$null))
\$h = [TBHide]::FindWindow("Shell_SecondaryTrayWnd", \$null)
while (\$h -ne [IntPtr]::Zero) {
    Hide-Tray(\$h)
    \$h = [TBHide]::FindWindowEx([IntPtr]::Zero, \$h, "Shell_SecondaryTrayWnd", \$null)
}
`
    runPSSync(script)
  },

  showWindowsTaskbar(): void {
    const script = `
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public class TBShow {
    [DllImport("user32.dll")] public static extern IntPtr FindWindow(string c, string w);
    [DllImport("user32.dll")] public static extern IntPtr FindWindowEx(IntPtr p, IntPtr a, string c, string w);
    [DllImport("user32.dll")] public static extern bool   ShowWindow(IntPtr h, int n);
}
'@ -IgnoreWarnings 2>\$null
function Show-Tray(\$h) {
    if (\$h -eq [IntPtr]::Zero) { return }
    [TBShow]::ShowWindow(\$h, 1) | Out-Null
}
Show-Tray([TBShow]::FindWindow("Shell_TrayWnd", \$null))
\$h = [TBShow]::FindWindow("Shell_SecondaryTrayWnd", \$null)
while (\$h -ne [IntPtr]::Zero) {
    Show-Tray(\$h)
    \$h = [TBShow]::FindWindowEx([IntPtr]::Zero, \$h, "Shell_SecondaryTrayWnd", \$null)
}
`
    runPSSync(script)
  },

  // ── Running windows with real icons (EnumWindows) ───────────────────────
  async getRunningApps(): Promise<AppInfo[]> {
    const script = `
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

public class IconExtractor {
    public delegate bool EnumWinProc(IntPtr hWnd, IntPtr lParam);
    [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWinProc lpEnumFunc, IntPtr lParam);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern int GetWindowTextLength(IntPtr hWnd);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);
    [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr hWnd, uint uCmd);
    [DllImport("user32.dll", EntryPoint="GetWindowLongW")] public static extern int GetWindowLong32(IntPtr hWnd, int nIndex);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
    [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr hwnd, int dwAttribute, out int pvAttribute, int cbAttribute);
    [DllImport("user32.dll")] public static extern IntPtr FindWindow(string cls, string win);
    [DllImport("user32.dll")] public static extern IntPtr SendMessageTimeout(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam, uint fuFlags, uint uTimeout, out IntPtr lpdwResult);
    [DllImport("user32.dll", EntryPoint="GetClassLongPtrW")] public static extern IntPtr GetClassLongPtr64(IntPtr hWnd, int nIndex);
    [DllImport("user32.dll", EntryPoint="GetClassLongW")] public static extern uint GetClassLong32(IntPtr hWnd, int nIndex);

    public static IntPtr GetClassIcon(IntPtr hWnd, int idx) {
        if (IntPtr.Size == 8) return GetClassLongPtr64(hWnd, idx);
        return new IntPtr(GetClassLong32(hWnd, idx));
    }

    public static List<long[]> ListWindows() {
        var res = new List<long[]>();
        EnumWindows((h, l) => {
            if (!IsWindowVisible(h)) return true;
            if (GetWindowTextLength(h) == 0) return true;
            var cls = new StringBuilder(128);
            GetClassName(h, cls, 128);
            string c = cls.ToString();
            if (c == "Progman" || c == "WorkerW" || c == "Shell_TrayWnd" || c == "Shell_SecondaryTrayWnd" || c == "Windows.UI.Core.CoreWindow") return true;
            if (c != "CabinetWClass" && c != "ExploreWClass") {
                if (GetWindow(h, 4) != IntPtr.Zero) return true;
                int ex = GetWindowLong32(h, -20);
                if ((ex & 0x80) != 0 && (ex & 0x40000) == 0) return true;
                int cloaked = 0;
                DwmGetWindowAttribute(h, 14, out cloaked, 4);
                if (cloaked != 0) return true;
            }
            uint procId = 0;
            GetWindowThreadProcessId(h, out procId);
            res.Add(new long[] { (long)procId, h.ToInt64() });
            return true;
        }, IntPtr.Zero);
        return res;
    }

    public static string GetTitle(long hwndVal) {
        var sb = new StringBuilder(512);
        GetWindowText(new IntPtr(hwndVal), sb, 512);
        return sb.ToString();
    }

    public static string GetIconBase64(long hwndVal) {
        IntPtr hWnd = new IntPtr(hwndVal);
        IntPtr hIcon = IntPtr.Zero;
        SendMessageTimeout(hWnd, 0x007F, new IntPtr(1), IntPtr.Zero, 2, 100, out hIcon);
        if (hIcon == IntPtr.Zero) SendMessageTimeout(hWnd, 0x007F, new IntPtr(2), IntPtr.Zero, 2, 100, out hIcon);
        if (hIcon == IntPtr.Zero) SendMessageTimeout(hWnd, 0x007F, IntPtr.Zero, IntPtr.Zero, 2, 100, out hIcon);
        if (hIcon == IntPtr.Zero) hIcon = GetClassIcon(hWnd, -14);
        if (hIcon == IntPtr.Zero) hIcon = GetClassIcon(hWnd, -34);
        if (hIcon == IntPtr.Zero) return "";
        try {
            using (Icon ic = Icon.FromHandle(hIcon))
            using (Bitmap bmp = ic.ToBitmap())
            using (MemoryStream ms = new MemoryStream()) {
                bmp.Save(ms, ImageFormat.Png);
                return Convert.ToBase64String(ms.ToArray());
            }
        } catch { return ""; }
    }
}
'@ -IgnoreWarnings 2>$null

$skip = 'TextInputHost','SearchHost','ShellExperienceHost','StartMenuExperienceHost','LockApp','LogonUI','ScreenClippingHost','Video.UI','msedgewebview2'
$procMap = @{}
$sysSettingsPath = ''
foreach ($p in (Get-Process -ErrorAction SilentlyContinue)) {
    $exe = ''
    try { if ($p.Path) { $exe = $p.Path } } catch {}
    $procMap[[long]$p.Id] = @{ name = $p.ProcessName; exe = $exe }
    if ($p.ProcessName -eq 'SystemSettings' -and $exe) { $sysSettingsPath = $exe }
}

$items = @()
foreach ($pair in [IconExtractor]::ListWindows()) {
    $procId = $pair[0]; $hwl = $pair[1]
    $info = $procMap[$procId]
    if (-not $info) { continue }
    $pname = $info.name
    if ($pname -in $skip) { continue }
    $n = $pname.ToLower()
    if ($n -like '*electron*' -or $n -like '*liquidnotch*') { continue }
    $t = [IconExtractor]::GetTitle($hwl)
    if ([string]::IsNullOrEmpty($t)) { continue }
    $exe = if ($info.exe) { $info.exe } else { $pname }
    if ($n -eq 'applicationframehost' -and $t.ToLower().Contains('settings') -and $sysSettingsPath) {
        $exe = $sysSettingsPath
    }
    $tB64 = [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($t))
    $eB64 = [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($exe))
    $items += [PSCustomObject]@{ pid=$procId; hwnd=$hwl; title=$tB64; exe=$eB64; rawExe=$exe }
}
if (-not ($items | Where-Object { $_.rawExe -like '*explorer*' })) {
    $expProc = Get-Process -Name explorer -ErrorAction SilentlyContinue | Select-Object -First 1
    $expPid = if ($expProc) { [long]$expProc.Id } else { [long]0 }
    $expPath = if ($expProc -and $expProc.Path) { $expProc.Path } else { 'C:\\Windows\\explorer.exe' }
    $cab = [IconExtractor]::FindWindow('CabinetWClass', $null)
    if ($cab -ne [IntPtr]::Zero -and [IconExtractor]::IsWindowVisible($cab)) {
        $st = [IconExtractor]::GetTitle($cab.ToInt64())
        if (-not $st) { $st = 'File Explorer' }
        $tB64 = [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($st))
        $eB64 = [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($expPath))
        $items += [PSCustomObject]@{ pid=$expPid; hwnd=$cab.ToInt64(); title=$tB64; exe=$eB64; rawExe=$expPath }
    } else {
        try {
            $sh = New-Object -ComObject Shell.Application
            $wins = @($sh.Windows())
            foreach ($sw in $wins) {
                $shw = [long]$sw.HWND
                if ($shw -le 0) { continue }
                $st = [string]$sw.LocationName
                if (-not $st) { $st = 'File Explorer' }
                $tB64 = [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($st))
                $eB64 = [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($expPath))
                $items += [PSCustomObject]@{ pid=$expPid; hwnd=$shw; title=$tB64; exe=$eB64; rawExe=$expPath }
                break
            }
        } catch {}
    }
}
$seen = @{}; $deduped = @()
foreach ($it in $items) {
    $k = if ($it.rawExe) { $it.rawExe.ToLower() } else { 'h' + $it.hwnd }
    if ($seen[$k]) { continue }
    $seen[$k] = 1
    $iconB64 = [IconExtractor]::GetIconBase64($it.hwnd)
    if (-not $iconB64 -and $it.rawExe -like '*\\WindowsApps\\*') {
        try {
            $dir = Split-Path $it.rawExe -Parent
            $logo = Get-ChildItem -Path $dir -Recurse -Filter '*Square44x44Logo*.png' -ErrorAction SilentlyContinue | Select-Object -First 1
            if (-not $logo) { $logo = Get-ChildItem -Path $dir -Recurse -Filter '*AppList*.png' -ErrorAction SilentlyContinue | Select-Object -First 1 }
            if ($logo) { $iconB64 = [Convert]::ToBase64String([System.IO.File]::ReadAllBytes($logo.FullName)) }
        } catch {}
    }
    $deduped += [PSCustomObject]@{ pid=$it.pid; hwnd=$it.hwnd; title=$it.title; exe=$it.exe; icon=$iconB64 }
}
if ($deduped.Count -eq 0) { Write-Output '[]'; exit }
ConvertTo-Json -InputObject @($deduped) -Compress -Depth 2
`
    const out = await runPS(script, 12_000)
    const trimmed = (out ?? '').trim()
    if (!trimmed || trimmed === '[]') return []
    let raw: any[]
    try { const p = JSON.parse(trimmed); raw = Array.isArray(p) ? p : [p] }
    catch (err) {
      console.error('[getRunningApps] JSON parse error:', err, trimmed.slice(0, 200))
      return []
    }
    const decoded = raw
      .map(a => ({
        pid: Number(a.pid ?? 0),
        hwnd: Number(a.hwnd ?? 0),
        title: a.title ? Buffer.from(String(a.title), 'base64').toString('utf8') : '',
        exe: a.exe ? Buffer.from(String(a.exe), 'base64').toString('utf8') : '',
        winIcon: a.icon ? String(a.icon) : '',
      }))
      .filter(a => a.pid > 0 && a.hwnd > 0)

    // Merge UWP apps regardless of process order:
    // ApplicationFrameHost owns the visible clickable HWND,
    // while the inner UWP process (e.g. SystemSettings.exe) owns the real icon.
    const isFrameHost = (exe: string) => exe.toLowerCase().includes('applicationframehost')
    const merged: typeof decoded = []
    const consumedIndices = new Set<number>()

    // Pass 1: resolve every ApplicationFrameHost window
    for (let i = 0; i < decoded.length; i++) {
      const item = decoded[i]
      if (!isFrameHost(item.exe) || !item.title) continue
      const tLow = item.title.trim().toLowerCase()
      const matchIdx = decoded.findIndex((other, j) => {
        if (j === i || consumedIndices.has(j) || isFrameHost(other.exe)) return false
        const oTitle = other.title.trim().toLowerCase()
        const oExe = other.exe.toLowerCase()
        if (oTitle === tLow) return true
        if (oTitle && (oTitle.includes(tLow) || tLow.includes(oTitle))) return true
        if (tLow.includes('settings') && oExe.includes('systemsettings')) return true
        return false
      })
      if (matchIdx !== -1) {
        consumedIndices.add(matchIdx)
        merged.push({
          pid: item.pid,
          hwnd: item.hwnd,             // visible ApplicationFrameWindow HWND
          title: item.title,
          exe: decoded[matchIdx].exe, // real app exe for icon
          winIcon: decoded[matchIdx].winIcon || item.winIcon
        })
      } else {
        merged.push(item)
      }
      consumedIndices.add(i)
    }

    // Pass 2: push all remaining non-consumed apps
    for (let i = 0; i < decoded.length; i++) {
      if (!consumedIndices.has(i)) merged.push(decoded[i])
    }

    const apps = await Promise.all(merged.map(async (a): Promise<AppInfo> => ({
      pid: a.pid,
      hwnd: a.hwnd,
      title: a.title,
      exe: a.exe,
      icon: a.winIcon || await getElectronIcon(a.exe)
    })))
    console.log('[getRunningApps] count:', apps.length, apps.map(a => a.exe.split('\\').pop() || a.title))
    return apps
  },

  getAppIcon(_hwnd: number): string {
    return tryAddon()?.getAppIcon?.(_hwnd) ?? ''
  },

  // ── Bring window to foreground ────────────────────────────────────────────
  // Uses SwitchToThisWindow which works for both Win32 AND UWP (e.g. Windows Settings)
  focusWindow(hwnd: number): Promise<void> {
    const hNum = Math.trunc(hwnd)
    const script = `
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public class WinUtil {
    [DllImport("user32.dll")] public static extern uint  GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll")] public static extern bool  IsIconic(IntPtr h);
    [DllImport("user32.dll")] public static extern bool  IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] public static extern bool  ShowWindow(IntPtr h, int cmd);
    [DllImport("user32.dll")] public static extern void  SwitchToThisWindow(IntPtr h, bool altTab);
    [DllImport("user32.dll")] public static extern bool  SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] public static extern bool  BringWindowToTop(IntPtr h);
    [DllImport("user32.dll")] public static extern bool  AllowSetForegroundWindow(uint pid);
    [DllImport("user32.dll")] public static extern bool  IsWindow(IntPtr h);
    [DllImport("user32.dll")] public static extern void  keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
}
'@ -IgnoreWarnings 2>$null
$h=[IntPtr][long]'${hNum}'
if(-not [WinUtil]::IsWindow($h)){exit}
# Simulate Alt keypress — this resets Windows foreground lock (works for all app types)
[WinUtil]::keybd_event(0x12,0,0,[UIntPtr]::Zero)
[WinUtil]::keybd_event(0x12,0,2,[UIntPtr]::Zero)
Start-Sleep -Milliseconds 50
# Restore if minimised
if([WinUtil]::IsIconic($h)){[WinUtil]::ShowWindow($h,9)|Out-Null;Start-Sleep -Milliseconds 150}
# SwitchToThisWindow — works on UWP apps (Settings, Store, Calculator, etc.)
[WinUtil]::SwitchToThisWindow($h,$true)
Start-Sleep -Milliseconds 80
# Belt-and-suspenders
$pid=[uint32]0
[WinUtil]::GetWindowThreadProcessId($h,[ref]$pid)|Out-Null
[WinUtil]::AllowSetForegroundWindow($pid)|Out-Null
[WinUtil]::BringWindowToTop($h)|Out-Null
[WinUtil]::SetForegroundWindow($h)|Out-Null
if($pid -gt 0){
    try{ $wsh=New-Object -ComObject WScript.Shell; $wsh.AppActivate([int]$pid)|Out-Null }catch{}
}
`
    const tmp = join(tmpdir(), `liquidnotch_focus_${Date.now()}.ps1`)
    writeFileSync(tmp, `\uFEFF${script}`, 'utf8')
    return new Promise<void>(resolve => {
      const child = spawn('powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', tmp],
        { windowsHide: true }
      )
      child.on('close', () => { try { unlinkSync(tmp) } catch { }; resolve() })
      child.on('error', () => { try { unlinkSync(tmp) } catch { }; resolve() })
      setTimeout(() => { try { child.kill() } catch { }; resolve() }, 5000)
    })
  },

  // ── SMTC via WinRT extension methods (confirmed working in PS 5.1) ───────────
  async getCurrentMedia(): Promise<MediaInfo | null> {
    const sep = '~~SEP~~'
    const script = `
Add-Type -AssemblyName System.Runtime.WindowsRuntime 2>$null
[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType=WindowsRuntime] | Out-Null
[Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType=WindowsRuntime] | Out-Null
$asTaskM = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and
    $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq ('IAsyncOperation' + [char]96 + '1')
})[0]
function WinRTAwait($op, $T) {
    $t = $asTaskM.MakeGenericMethod($T).Invoke($null, @($op))
    $t.Wait(8000) | Out-Null; return $t.Result
}
function Read-Thumb($props) {
    try {
        if (-not $props.Thumbnail) { return '' }
        $st = WinRTAwait ($props.Thumbnail.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
        if (-not $st) { return '' }
        $ns = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($st.GetInputStreamAt(0))
        $ms = New-Object System.IO.MemoryStream
        $ns.CopyTo($ms)
        $b64 = if ($ms.Length -gt 0) { [Convert]::ToBase64String($ms.ToArray()) } else { '' }
        $ms.Dispose(); $ns.Dispose(); $st.Dispose()
        return $b64
    } catch { return '' }
}
try {
    $mgr = WinRTAwait ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
    $sessions = @($mgr.GetSessions())
    $curr = $mgr.GetCurrentSession()
    if ($curr) { $sessions = @($curr) + @($sessions | Where-Object { $_.SourceAppUserModelId -ne $curr.SourceAppUserModelId }) }

    $best = $null
    $bestSession = $null
    $bestProps = $null
    foreach ($s in $sessions) {
        if (-not $s) { continue }
        try {
            $pb = $s.GetPlaybackInfo()
            $isPlay = $pb.PlaybackStatus -eq [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionPlaybackStatus]::Playing
            $props = WinRTAwait ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
            $t = if ($props.Title) { $props.Title.Trim() } else { '' }
            if (-not $t) { continue }
            $a = if ($props.Artist) { $props.Artist.Trim() } else { '' }
            $al = if ($props.AlbumTitle) { $props.AlbumTitle.Trim() } else { '' }
            if ($isPlay) {
                $best = @{ t = $t; a = $a; al = $al; p = $true }
                $bestSession = $s
                $bestProps = $props
                break
            }
            if (-not $best) {
                $best = @{ t = $t; a = $a; al = $al; p = $false }
                $bestSession = $s
                $bestProps = $props
            }
        } catch {}
    }

    $dur = 0; $pos = 0; $art = ''
    if ($best -and $bestSession) {
        try {
            $tl = $bestSession.GetTimelineProperties()
            if ($tl) {
                $dur = [Math]::Max(0, [int]$tl.EndTime.TotalSeconds)
                $rawPos = $tl.Position.TotalSeconds
                if ($best.p -and $tl.LastUpdatedTime.Year -gt 2000 -and $dur -gt 0) {
                    $elapsed = ([DateTimeOffset]::Now - $tl.LastUpdatedTime).TotalSeconds
                    if ($elapsed -gt 0 -and $elapsed -lt 3600) {
                        $rawPos = [Math]::Min($dur, $rawPos + $elapsed)
                    }
                }
                $pos = [Math]::Max(0, [int]$rawPos)
            }
        } catch {}
        if ($bestProps) { $art = Read-Thumb $bestProps }
    }

    # Fallback: if no SMTC session is actively playing, check Feishin window title
    if (-not $best -or -not $best.p) {
        $fp = Get-Process -Name 'Feishin' -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -and $_.MainWindowTitle.Trim() -ne 'Feishin' } | Select-Object -First 1
        if ($fp) {
            $wt = $fp.MainWindowTitle.Trim() -replace '^[▶⏸⏹♫♪\s]+', ''
            $wt = $wt -replace '^\(\d+\s*/\s*\d+\)\s*', ''
            $wt = $wt -replace '\s*[-–—]\s*Feishin\s*$', ''
            if ($wt -and $wt -ne 'Feishin') {
                $parts = $wt -split '\s+[-–—]\s+', 2
                $ft = $parts[0].Trim()
                $fa = if ($parts.Count -gt 1) { $parts[1].Trim() } else { '' }
                $best = @{ t = $ft; a = $fa; al = ''; p = $true }
                $dur = 0; $pos = 0; $art = ''
            }
        }
    }

    if (-not $best) { Write-Output 'NULL'; exit }
    Write-Output ($best.t + '~~SEP~~' + $best.a + '~~SEP~~' + $best.al + '~~SEP~~' + $best.p + '~~SEP~~' + $dur + '~~SEP~~' + $pos + '~~SEP~~' + $art)
} catch { Write-Output 'NULL' }
`
    const out = await runPS(script, 12_000)
    if (!out || out === 'NULL') return null
    const parts = out.split(sep)
    let title = (parts[0]?.trim() ?? '')
      .replace(/^[▶⏸⏹♫♪\s]+/, '')
      .replace(/^\(\d+\s*\/\s*\d+\)\s*/, '')
      .replace(/\s*[-–—]\s*Feishin\s*$/i, '')
      .trim()
    if (!title) return null
    let artist = (parts[1]?.trim() ?? '')
      .replace(/\s*[-–—]\s*Feishin\s*$/i, '')
      .trim()
    if (!artist) {
      const m = title.match(/^(.+?)\s+[-–—]\s+(.+)$/)
      if (m) {
        title = m[1].trim()
        artist = m[2].trim()
      }
    }
    const album = parts[2]?.trim() ?? ''
    const isPlaying = parts[3]?.trim() === 'True'
    const duration = parseInt(parts[4] ?? '0', 10) || 0
    const position = parseInt(parts[5] ?? '0', 10) || 0
    let albumArt: string | null = parts[6]?.replace(/\s+/g, '') || null

    if (albumArt) {
      const key = `${title}::${artist}`.toLowerCase()
      if (_albumArtCache.size > 60) _albumArtCache.clear()
      _albumArtCache.set(key, { art: albumArt, ts: Date.now() })
    } else {
      albumArt = await fetchAlbumArtFallback(title, artist, album)
    }

    return {
      title,
      artist,
      album,
      albumArt,
      isPlaying,
      duration,
      position
    }
  },

  // ── Media key dispatch via keybd_event ────────────────────────────────────
  mediaPlay(): void { _sendKey(0xB3) },
  mediaPause(): void { _sendKey(0xB3) },
  mediaNext(): void { _sendKey(0xB0) },
  mediaPrev(): void { _sendKey(0xB1) },

  // ── Volume via Core Audio (winmm fallback) ────────────────────────────────
  getVolume(): number {
    const out = runPSSync(`
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices;
public class WinVol { [DllImport("winmm.dll")] public static extern int waveOutGetVolume(IntPtr h, out uint v); public static int Get(){uint v=0;waveOutGetVolume(IntPtr.Zero,out v);return(int)Math.Round((v&0xFFFF)*100.0/65535.0);} }
'@ -IgnoreWarnings 2>$null
[WinVol]::Get()
`)
    const n = parseInt(out, 10)
    return isNaN(n) ? 50 : Math.min(100, Math.max(0, n))
  },

  setVolume(level: number): void {
    const pct = Math.min(100, Math.max(0, Math.round(level)))
    runPSSync(`
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices;
public class WinVol2 { [DllImport("winmm.dll")] public static extern int waveOutSetVolume(IntPtr h, uint v); public static void Set(int p){uint v=(uint)(p*65535/100);waveOutSetVolume(IntPtr.Zero,v|(v<<16));} }
'@ -IgnoreWarnings 2>$null
[WinVol2]::Set(${pct})
`)
  },

  // ── Brightness via WMI ────────────────────────────────────────────────────
  getBrightness(): number {
    const out = runPSSync(`
try {
  $b=(Get-WmiObject -Namespace root/WMI -Class WmiMonitorBrightness -ErrorAction Stop|Select-Object -First 1).CurrentBrightness
  Write-Output $b
} catch { Write-Output 80 }
`)
    const n = parseInt(out, 10)
    return isNaN(n) ? 80 : Math.min(100, Math.max(0, n))
  },

  setBrightness(level: number): void {
    const pct = Math.min(100, Math.max(0, Math.round(level)))
    runPSSync(`
try {
  $m=Get-WmiObject -Namespace root/WMI -Class WmiMonitorBrightnessMethods -ErrorAction Stop|Select-Object -First 1
  $m.WmiSetBrightness(1,${pct})|Out-Null
} catch {}
`)
  },

  // ── Power mode via powercfg ───────────────────────────────────────────────
  getPowerMode(): string {
    const out = runPSSync(`
try {
  $line = powercfg /getactivescheme 2>$null
  if ($line -match '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})') {
    switch($Matches[1].ToLower()) {
      '8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c'{'performance';break}
      'a1841308-3541-4fab-bc81-f71556f20b4a'{'saver';break}
      'e9a42b02-d5df-448d-aa00-03f14749eb61'{'best';break}
      default{'balanced'}
    }
  } else { Write-Output 'balanced' }
} catch { Write-Output 'balanced' }
`)
    return out.trim() || 'balanced'
  },

  setPowerMode(mode: string): void {
    const guid: Record<string, string> = {
      best: 'e9a42b02-d5df-448d-aa00-03f14749eb61',
      performance: '8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c',
      balanced: '381b4222-f694-41f0-9685-ff5bb260df2e',
      saver: 'a1841308-3541-4fab-bc81-f71556f20b4a',
    }
    const g = guid[mode] ?? guid['balanced']
    runPSSync(`powercfg /setactive ${g}`)
  },

  // ── Battery via WMI ───────────────────────────────────────────────────────
  getBattery(): BatteryInfo {
    const out = runPSSync(`
$b=Get-WmiObject Win32_Battery -ErrorAction SilentlyContinue|Select-Object -First 1
$pct=if($b){$b.EstimatedChargeRemaining}else{100}
$charging=if($b){$b.BatteryStatus -eq 2}else{$true}
Write-Output "$pct|$charging"
`)
    const [p, c] = out.split('|')
    return {
      percentage: Math.min(100, Math.max(0, parseInt(p ?? '100', 10) || 100)),
      isCharging: c?.trim() === 'True',
      timeRemaining: -1
    }
  },

  // ── Wi-Fi via netsh ───────────────────────────────────────────────────────
  getWifiStatus(): WifiInfo {
    const out = runPSSync(`
$raw=netsh wlan show interfaces 2>$null
$ssid=($raw|Select-String '^\\s+SSID\\s*:\\s*(.+)$'|Select-Object -First 1)
$connected=($raw|Select-String 'State\\s*:\\s*connected'|Measure-Object).Count -gt 0
$ssidVal=if($ssid){$ssid.Matches[0].Groups[1].Value.Trim()}else{''}
Write-Output "$ssidVal|$connected"
`)
    const [ssid, conn] = out.split('|')
    return {
      connected: conn?.trim() === 'True',
      ssid: ssid?.trim() ?? '',
      signalStrength: 75,
      enabled: true
    }
  },
  setWifiEnabled(_: boolean): void { },

  // ── Bluetooth stub ────────────────────────────────────────────────────────
  getBluetoothStatus(): BtInfo { return { enabled: false, devices: [] } },
  setBluetoothEnabled(_: boolean): void { },

  // ── Real Windows Recycle Bin icon ─────────────────────────────────────────
  async getRecycleBinIcon(): Promise<string> {
    const script = `
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;

public class StockIcon {
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    public struct SHSTOCKICONINFO {
        public uint cbSize;
        public IntPtr hIcon;
        public int iSysImageIndex;
        public int iIcon;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)]
        public string szPath;
    }
    [DllImport("shell32.dll")] public static extern int SHGetStockIconInfo(uint siid, uint uFlags, ref SHSTOCKICONINFO psii);
    [DllImport("user32.dll")] public static extern bool DestroyIcon(IntPtr hIcon);

    public static string GetBinIconBase64(uint siid) {
        var info = new SHSTOCKICONINFO();
        info.cbSize = (uint)Marshal.SizeOf(typeof(SHSTOCKICONINFO));
        int hr = SHGetStockIconInfo(siid, 0x00000100, ref info);
        if (hr != 0 || info.hIcon == IntPtr.Zero) return "";
        try {
            using (Icon ic = Icon.FromHandle(info.hIcon))
            using (Bitmap bmp = ic.ToBitmap())
            using (MemoryStream ms = new MemoryStream()) {
                bmp.Save(ms, ImageFormat.Png);
                return Convert.ToBase64String(ms.ToArray());
            }
        } finally {
            DestroyIcon(info.hIcon);
        }
    }
}
'@ -IgnoreWarnings 2>$null
$siid = 31
try {
    $sh = New-Object -ComObject Shell.Application
    if ($sh.Namespace(0x0A).Items().Count -gt 0) { $siid = 32 }
} catch {}
Write-Output ([StockIcon]::GetBinIconBase64($siid))
`
    return await runPS(script, 8_000)
  },

  // ── Installed apps for Launchpad (cached) ─────────────────────────────────
  async getInstalledApps(): Promise<InstalledApp[]> {
    if (_installedAppsCache && _installedAppsCache.length > 0) {
      return _installedAppsCache
    }
    const script = `
$ErrorActionPreference = 'SilentlyContinue'
# Map Start Menu .lnk names -> target exe paths
$lnkMap = @{}
$wsh = New-Object -ComObject WScript.Shell
$smDirs = @(
    "$env:ProgramData\\Microsoft\\Windows\\Start Menu\\Programs",
    "$env:APPDATA\\Microsoft\\Windows\\Start Menu\\Programs"
)
foreach ($d in $smDirs) {
    if (-not (Test-Path $d)) { continue }
    Get-ChildItem -Path $d -Filter '*.lnk' -Recurse -ErrorAction SilentlyContinue | ForEach-Object {
        try {
            $sc = $wsh.CreateShortcut($_.FullName)
            $tp = $sc.TargetPath
            if ($tp -and $tp -like '*.exe' -and (Test-Path $tp)) {
                $base = [System.IO.Path]::GetFileNameWithoutExtension($_.Name).ToLower()
                if (-not $lnkMap.ContainsKey($base)) { $lnkMap[$base] = $tp }
            }
        } catch {}
    }
}

# Map UWP PackageFamilyName -> InstallLocation
$appxMap = @{}
Get-AppxPackage -ErrorAction SilentlyContinue | ForEach-Object {
    if ($_.PackageFamilyName -and $_.InstallLocation) {
        $appxMap[$_.PackageFamilyName] = $_.InstallLocation
    }
}

# KnownFolder GUIDs used by Get-StartApps
$kf = @{
    '{6D809377-6AF0-444B-8957-A3773F02200E}' = $env:ProgramFiles
    '{7C5A40EF-A0FB-4BFC-874A-C0F2E0B9FA8E}' = \${env:ProgramFiles(x86)}
    '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}' = "$env:SystemRoot\\System32"
    '{F38BF404-1D43-42F2-9305-67DE0B28FC23}' = $env:SystemRoot
}

$seen = @{}
$list = @()
foreach ($sa in (Get-StartApps | Sort-Object Name)) {
    $name = [string]$sa.Name
    $id   = [string]$sa.AppID
    if (-not $name -or -not $id) { continue }
    $nLow = $name.ToLower()
    if ($nLow -like '*uninstall*' -or $nLow -like '*help*' -or $id -like '*.chm' -or $id -like '*.url' -or $id -like 'http*') { continue }
    if ($seen[$nLow]) { continue }
    $seen[$nLow] = $true

    $exePath = ''
    foreach ($guid in $kf.Keys) {
        if ($id.StartsWith($guid, [System.StringComparison]::OrdinalIgnoreCase)) {
            $candidate = $kf[$guid] + $id.Substring($guid.Length)
            if (Test-Path $candidate) { $exePath = $candidate }
            break
        }
    }
    if (-not $exePath -and $id -like '*.exe' -and (Test-Path $id)) { $exePath = $id }
    if (-not $exePath -and $lnkMap.ContainsKey($nLow)) { $exePath = $lnkMap[$nLow] }

    $iconB64 = ''
    if (-not $exePath -and $id -like '*!*') {
        $fam = $id.Split('!')[0]
        if ($appxMap.ContainsKey($fam)) {
            $loc = $appxMap[$fam]
            $logo = Get-ChildItem -Path $loc -Recurse -Filter '*Square44x44Logo*.png' -ErrorAction SilentlyContinue | Where-Object { $_.Name -notlike '*contrast*' } | Select-Object -First 1
            if (-not $logo) { $logo = Get-ChildItem -Path $loc -Recurse -Filter '*AppList*.png' -ErrorAction SilentlyContinue | Select-Object -First 1 }
            if (-not $logo) { $logo = Get-ChildItem -Path $loc -Recurse -Filter '*Logo*.png' -ErrorAction SilentlyContinue | Select-Object -First 1 }
            if ($logo) {
                try { $iconB64 = [Convert]::ToBase64String([System.IO.File]::ReadAllBytes($logo.FullName)) } catch {}
            }
        }
    }

    $list += [PSCustomObject]@{
        name  = [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($name))
        appId = [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($id))
        exe   = [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($exePath))
        icon  = $iconB64
    }
}
if ($list.Count -eq 0) { Write-Output '[]'; exit }
ConvertTo-Json -InputObject @($list) -Compress -Depth 2
`
    const out = await runPS(script, 20_000)
    const trimmed = (out ?? '').trim()
    if (!trimmed || trimmed === '[]') return []
    let raw: any[]
    try { const p = JSON.parse(trimmed); raw = Array.isArray(p) ? p : [p] }
    catch { return [] }

    const apps = await Promise.all(raw.map(async (a): Promise<InstalledApp> => {
      const name  = a.name  ? Buffer.from(String(a.name),  'base64').toString('utf8') : ''
      const appId = a.appId ? Buffer.from(String(a.appId), 'base64').toString('utf8') : ''
      const exePath = a.exe ? Buffer.from(String(a.exe),   'base64').toString('utf8') : ''
      const exeBase = exePath
        ? (exePath.split(/[\\/]/).pop() ?? '').replace(/\.exe$/i, '').toLowerCase()
        : name.toLowerCase().replace(/[^a-z0-9]/g, '')
      const icon  = a.icon  ? String(a.icon) : (exePath ? await getElectronIcon(exePath) : '')
      return { name, appId, exe: exeBase, icon }
    }))

    _installedAppsCache = apps.filter(a => a.name && a.appId)
    return _installedAppsCache
  },

  launchInstalledApp(appId: string): void {
    const child = spawn('explorer.exe', [`shell:AppsFolder\\${appId}`], {
      detached: true,
      stdio: 'ignore'
    })
    child.unref()
  },

  /**
   * Watches the active foreground window via a single persistent PowerShell process.
   * Calls onChange(true) when on Desktop (or LiquidNotch itself), onChange(false) when inside an app.
   */
  watchForegroundDesktop(onChange: (onDesktop: boolean) => void): () => void {
    const selfPid = process.pid
    const script = `
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;
public class FgWatch {
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr hWnd, StringBuilder sb, int max);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
}
'@ -IgnoreWarnings 2>$null
$sb = New-Object System.Text.StringBuilder 128
$last = ''
while ($true) {
    $h = [FgWatch]::GetForegroundWindow()
    $state = 'D'
    if ($h -ne [IntPtr]::Zero) {
        [uint32]$wpid = 0
        [FgWatch]::GetWindowThreadProcessId($h, [ref]$wpid) | Out-Null
        if ($wpid -ne ${selfPid}) {
            $sb.Clear() | Out-Null
            [FgWatch]::GetClassName($h, $sb, 128) | Out-Null
            $cls = $sb.ToString()
            if ($cls -ne 'Progman' -and $cls -ne 'WorkerW' -and $cls -ne 'Shell_TrayWnd' -and $cls -ne 'Shell_SecondaryTrayWnd') {
                $state = 'A'
            }
        }
    }
    if ($state -ne $last) {
        $last = $state
        [Console]::Out.WriteLine($state)
        [Console]::Out.Flush()
    }
    Start-Sleep -Milliseconds 180
}
`
    const tmp = join(tmpdir(), `liquidnotch_fg_${Date.now()}.ps1`)
    writeFileSync(tmp, `\uFEFF${script}`, 'utf8')
    const child = spawn('powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', tmp],
      { windowsHide: true }
    )
    let buf = ''
    child.stdout?.on('data', (d: Buffer) => {
      buf += d.toString('utf8')
      const lines = buf.split(/\r?\n/)
      buf = lines.pop() ?? ''
      for (const line of lines) {
        const t = line.trim()
        if (t === 'D') onChange(true)
        else if (t === 'A') onChange(false)
      }
    })
    return () => {
      try { child.kill() } catch { }
      try { unlinkSync(tmp) } catch { }
    }
  },
}

// ── Send a virtual media key (fire-and-forget) ────────────────────────────────
function _sendKey(vk: number): void {
  const script = `
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices;
public class MediaKey { [DllImport("user32.dll")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo); }
'@ -IgnoreWarnings 2>$null
[MediaKey]::keybd_event(${vk},0,0,[UIntPtr]::Zero)
Start-Sleep -Milliseconds 50
[MediaKey]::keybd_event(${vk},0,2,[UIntPtr]::Zero)
`
  const tmp = join(tmpdir(), `liquidnotch_key_${Date.now()}.ps1`)
  writeFileSync(tmp, `\uFEFF${script}`, 'utf8')
  const child = spawn('powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', tmp],
    { windowsHide: true, detached: true }
  )
  child.on('close', () => { try { unlinkSync(tmp) } catch { } })
}
