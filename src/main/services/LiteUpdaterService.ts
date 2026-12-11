import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { pipeline } from 'node:stream/promises'
import { createGunzip } from 'node:zlib'

import { app, net } from 'electron'

import { application } from '@application'
import { loggerService } from '@logger'
import { WindowType } from '@main/core/window/types'
import type { LiteUpdaterState } from '@shared/ipc/schemas/app'

const logger = loggerService.withContext('LiteUpdaterService')

export const LITE_GITHUB_REPO = 'Doraemon148/cherry-studio'
export const LITE_RELEASES_PAGE_URL = `https://github.com/${LITE_GITHUB_REPO}/releases`
const LITE_MANIFEST_URL = `https://github.com/${LITE_GITHUB_REPO}/releases/latest/download/lite-update.json`
const LITE_GITHUB_API_LATEST_URL = `https://api.github.com/repos/${LITE_GITHUB_REPO}/releases/latest`

const CHECK_TIMEOUT_MS = 15_000
const STARTUP_CHECK_DELAY_MS = 8_000
const PROGRESS_BROADCAST_INTERVAL_MS = 150

export type LiteUpdateArch = 'arm64' | 'x64'
export type LiteUpdateMode = 'asar' | 'dmg'

export interface LiteUpdateAsset {
  url: string
  sha256?: string
  size?: number
}

export interface LiteUpdateManifest {
  version: string
  tag: string
  buildTime: number
  electronVersion?: string
  releaseUrl: string
  notes?: string
  asar?: Partial<Record<LiteUpdateArch, LiteUpdateAsset>>
  dmg?: Partial<Record<LiteUpdateArch, LiteUpdateAsset>>
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseAsset(value: unknown): LiteUpdateAsset | undefined {
  if (!isRecord(value)) return undefined
  if (typeof value.url !== 'string' || !value.url.startsWith('https://')) return undefined
  const sha256 =
    typeof value.sha256 === 'string' && /^[a-f0-9]{64}$/i.test(value.sha256.trim())
      ? value.sha256.trim().toLowerCase()
      : undefined
  const size =
    typeof value.size === 'number' && Number.isFinite(value.size) && value.size >= 0
      ? Math.trunc(value.size)
      : undefined
  return { url: value.url, ...(sha256 ? { sha256 } : {}), ...(size !== undefined ? { size } : {}) }
}

function parseArchAssetMap(value: unknown): Partial<Record<LiteUpdateArch, LiteUpdateAsset>> | undefined {
  if (!isRecord(value)) return undefined
  const arm64 = parseAsset(value.arm64)
  const x64 = parseAsset(value.x64)
  if (!arm64 && !x64) return undefined
  return {
    ...(arm64 ? { arm64 } : {}),
    ...(x64 ? { x64 } : {})
  }
}

export function parseLiteUpdateManifest(raw: unknown): LiteUpdateManifest | null {
  if (!isRecord(raw)) return null
  if (typeof raw.version !== 'string' || !raw.version.trim()) return null
  const version = raw.version.trim().replace(/^v/i, '')
  const tag = typeof raw.tag === 'string' && raw.tag.trim() ? raw.tag.trim() : `v${version}`
  const buildTime =
    typeof raw.buildTime === 'number' && Number.isFinite(raw.buildTime) && raw.buildTime > 0
      ? Math.trunc(raw.buildTime)
      : 0
  const electronVersion =
    typeof raw.electronVersion === 'string' && raw.electronVersion.trim() ? raw.electronVersion.trim() : undefined
  const releaseUrl =
    typeof raw.releaseUrl === 'string' && raw.releaseUrl.startsWith('https://')
      ? raw.releaseUrl
      : `${LITE_RELEASES_PAGE_URL}/tag/${tag}`
  const notes = typeof raw.notes === 'string' && raw.notes.trim() ? raw.notes.trim() : undefined
  const asar = parseArchAssetMap(raw.asar)
  const dmg = parseArchAssetMap(raw.dmg)
  if (!asar && !dmg) return null
  return {
    version,
    tag,
    buildTime,
    ...(electronVersion ? { electronVersion } : {}),
    releaseUrl,
    ...(notes ? { notes } : {}),
    ...(asar ? { asar } : {}),
    ...(dmg ? { dmg } : {})
  }
}

export function parseGitHubReleaseFallback(raw: unknown): LiteUpdateManifest | null {
  if (!isRecord(raw)) return null
  if (typeof raw.tag_name !== 'string' || !raw.tag_name.trim()) return null
  const tag = raw.tag_name.trim()
  const version = tag.replace(/^v/i, '')
  const releaseUrl =
    typeof raw.html_url === 'string' && raw.html_url.startsWith('https://')
      ? raw.html_url
      : `${LITE_RELEASES_PAGE_URL}/tag/${tag}`
  const publishedMs = typeof raw.published_at === 'string' ? Date.parse(raw.published_at) : Number.NaN
  const buildTime = Number.isFinite(publishedMs) && publishedMs > 0 ? Math.floor(publishedMs / 1000) : 0
  const notes = typeof raw.body === 'string' && raw.body.trim() ? raw.body.trim() : undefined
  const assets = Array.isArray(raw.assets) ? raw.assets : []

  const dmg: Partial<Record<LiteUpdateArch, LiteUpdateAsset>> = {}
  const asar: Partial<Record<LiteUpdateArch, LiteUpdateAsset>> = {}
  for (const item of assets) {
    if (!isRecord(item)) continue
    const name = typeof item.name === 'string' ? item.name : ''
    const url = typeof item.browser_download_url === 'string' ? item.browser_download_url : ''
    if (!url.startsWith('https://')) continue
    const size = typeof item.size === 'number' && Number.isFinite(item.size) ? Math.trunc(item.size) : undefined
    const rawDigest = typeof item.digest === 'string' ? item.digest : ''
    const sha256Match = rawDigest.match(/^sha256:([a-f0-9]{64})$/i)
    const asset: LiteUpdateAsset = {
      url,
      ...(sha256Match ? { sha256: sha256Match[1].toLowerCase() } : {}),
      ...(size !== undefined ? { size } : {})
    }
    if (name.endsWith('-mac-arm64.dmg')) dmg.arm64 = asset
    else if (name.endsWith('-mac-x64.dmg')) dmg.x64 = asset
    else if (name.endsWith('-mac-arm64.asar.gz')) asar.arm64 = asset
    else if (name.endsWith('-mac-x64.asar.gz')) asar.x64 = asset
  }

  if (Object.keys(dmg).length === 0 && Object.keys(asar).length === 0) return null
  return {
    version,
    tag,
    buildTime,
    releaseUrl,
    ...(notes ? { notes } : {}),
    ...(Object.keys(asar).length > 0 ? { asar } : {}),
    ...(Object.keys(dmg).length > 0 ? { dmg } : {})
  }
}

export function isNewerLiteRelease(
  currentVersion: string,
  currentBuildTime: number,
  manifest: Pick<LiteUpdateManifest, 'version' | 'buildTime'>
): boolean {
  const normalizedCurrent = currentVersion.trim().replace(/^v/i, '')
  const normalizedTarget = manifest.version.trim().replace(/^v/i, '')
  if (!normalizedTarget || normalizedTarget === normalizedCurrent) return false
  if (currentBuildTime > 0 && manifest.buildTime > 0 && manifest.buildTime <= currentBuildTime) {
    return false
  }
  return true
}

export function selectLiteUpdateAsset(
  manifest: LiteUpdateManifest,
  arch: LiteUpdateArch,
  currentElectronVersion: string
): { mode: LiteUpdateMode; asset: LiteUpdateAsset } | null {
  const asarAsset = manifest.asar?.[arch]
  if (asarAsset && manifest.electronVersion && manifest.electronVersion === currentElectronVersion) {
    return { mode: 'asar', asset: asarAsset }
  }
  const dmgAsset = manifest.dmg?.[arch]
  if (dmgAsset) {
    return { mode: 'dmg', asset: dmgAsset }
  }
  return null
}

export function resolveMacAppBundlePath(execPath: string): string | null {
  const resolved = path.resolve(execPath, '..', '..', '..')
  if (!resolved.endsWith('.app')) return null
  if (resolved.startsWith('/Volumes/')) return null
  if (resolved.includes('/AppTranslocation/')) return null
  return resolved
}

export function buildMacApplyUpdateScript(mode: LiteUpdateMode): string {
  const header = `#!/bin/sh
set -eu

exec >> "$LOG_FILE" 2>&1
echo "[$(date '+%Y-%m-%d %H:%M:%S')] Starting Cherry Studio Lite update (mode=${mode})"
echo "Target bundle: $APP_BUNDLE (waiting for PID $APP_PID)"

WAIT_COUNT=0
while kill -0 "$APP_PID" 2>/dev/null; do
  sleep 0.2
  WAIT_COUNT=$((WAIT_COUNT + 1))
  if [ "$WAIT_COUNT" -ge 150 ]; then
    echo "Timed out waiting for app exit; aborting update"
    rm -rf "$WORK_DIR"
    exit 1
  fi
done
sleep 0.4
`

  if (mode === 'asar') {
    return `${header}
ASAR_DST="$APP_BUNDLE/Contents/Resources/app.asar"
ASAR_BAK="$APP_BUNDLE/Contents/Resources/app.asar.bak.$$"

if [ ! -f "$NEW_ASAR" ] || [ ! -f "$ASAR_DST" ]; then
  echo "Missing ASAR source or destination; aborting"
  rm -rf "$WORK_DIR"
  exit 1
fi

cp -f "$ASAR_DST" "$ASAR_BAK"
if mv -f "$NEW_ASAR" "$ASAR_DST"; then
  xattr -cr "$APP_BUNDLE" 2>/dev/null || true
  if /usr/bin/codesign --force --deep --sign - "$APP_BUNDLE"; then
    rm -f "$ASAR_BAK"
    echo "Hot-update ASAR applied and ad-hoc signed successfully"
  else
    echo "codesign failed; rolling back previous app.asar"
    mv -f "$ASAR_BAK" "$ASAR_DST"
    /usr/bin/codesign --force --deep --sign - "$APP_BUNDLE" || true
  fi
else
  echo "Failed to replace app.asar; restoring backup"
  mv -f "$ASAR_BAK" "$ASAR_DST" 2>/dev/null || true
fi

open -n "$APP_BUNDLE" || open "$APP_BUNDLE"
rm -rf "$WORK_DIR"
`
  }

  return `${header}
MOUNT_DIR="$WORK_DIR/mnt"
STAGE_APP="$WORK_DIR/staged.app"
BACKUP_APP="\${APP_BUNDLE}.bak.$$"
mkdir -p "$MOUNT_DIR"

cleanup_mount() {
  hdiutil detach "$MOUNT_DIR" -force 2>/dev/null || true
}
trap cleanup_mount EXIT

if ! hdiutil attach -nobrowse -readonly -mountpoint "$MOUNT_DIR" "$DMG_PATH"; then
  echo "Failed to mount DMG $DMG_PATH"
  rm -rf "$WORK_DIR"
  exit 1
fi

SRC_APP=$(find "$MOUNT_DIR" -maxdepth 1 -name "*.app" | head -n 1)
if [ -z "$SRC_APP" ]; then
  echo "No .app bundle found inside DMG"
  rm -rf "$WORK_DIR"
  exit 1
fi

ditto "$SRC_APP" "$STAGE_APP"
xattr -cr "$STAGE_APP" 2>/dev/null || true

mv "$APP_BUNDLE" "$BACKUP_APP"
if mv "$STAGE_APP" "$APP_BUNDLE"; then
  rm -rf "$BACKUP_APP"
  echo "Full DMG app bundle replaced successfully"
else
  echo "Failed to move staged app into place; rolling back"
  mv "$BACKUP_APP" "$APP_BUNDLE" 2>/dev/null || true
fi

cleanup_mount
trap - EXIT
open -n "$APP_BUNDLE" || open "$APP_BUNDLE"
rm -rf "$WORK_DIR"
`
}

function readCurrentLiteBuildTime(): number {
  try {
    const pkgPath = path.join(app.getAppPath(), 'package.json')
    const raw = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { liteBuildTime?: unknown }
    const parsed = Number(raw.liteBuildTime)
    return Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : 0
  } catch {
    return 0
  }
}

async function verifyAsarHeader(filePath: string): Promise<boolean> {
  const handle = await fsp.open(filePath, 'r')
  try {
    const buf = Buffer.alloc(16)
    const { bytesRead } = await handle.read(buf, 0, 16, 0)
    if (bytesRead < 16) return false
    // Electron ASAR pickle header always begins with uint32LE(4)
    return buf.readUInt32LE(0) === 4 && buf.readUInt32LE(4) > 0
  } finally {
    await handle.close()
  }
}

function getCurrentArch(): LiteUpdateArch {
  return process.arch === 'arm64' ? 'arm64' : 'x64'
}

export class LiteUpdaterService {
  private state: LiteUpdaterState = {
    status: 'idle',
    currentVersion: '0.0.0',
    latestVersion: null,
    releaseUrl: null,
    releaseNotes: null,
    updateMode: null,
    downloadSize: null,
    downloadedBytes: 0,
    progressPercent: 0,
    error: null,
    checkedAt: null
  }

  private cachedManifest: LiteUpdateManifest | null = null
  private activeAbortController: AbortController | null = null
  private activeWorkDir: string | null = null
  private startupTimer: ReturnType<typeof setTimeout> | null = null
  private checkInFlight: Promise<LiteUpdaterState> | null = null
  private installInFlight: Promise<LiteUpdaterState> | null = null

  public getState(): LiteUpdaterState {
    const currentVersion = this.getCurrentVersionSafe()
    if (this.state.currentVersion !== currentVersion) {
      this.state = { ...this.state, currentVersion }
    }
    return { ...this.state }
  }

  public scheduleStartupCheck(): void {
    if (this.startupTimer || !app.isPackaged || process.platform !== 'darwin') return
    this.startupTimer = setTimeout(() => {
      this.startupTimer = null
      void this.checkForUpdates({ silent: true })
    }, STARTUP_CHECK_DELAY_MS)
  }

  public async checkForUpdates(options?: { silent?: boolean }): Promise<LiteUpdaterState> {
    if (this.installInFlight) return this.getState()
    if (this.checkInFlight) return this.checkInFlight

    const run = this.performCheck(options?.silent ?? false).finally(() => {
      this.checkInFlight = null
    })
    this.checkInFlight = run
    return run
  }

  public async downloadAndInstall(): Promise<LiteUpdaterState> {
    if (this.installInFlight) return this.installInFlight

    const run = this.performDownloadAndInstall().finally(() => {
      this.installInFlight = null
    })
    this.installInFlight = run
    return run
  }

  public cancel(): LiteUpdaterState {
    if (this.activeAbortController) {
      this.activeAbortController.abort()
      this.activeAbortController = null
    }
    if (this.activeWorkDir) {
      void fsp.rm(this.activeWorkDir, { recursive: true, force: true }).catch(() => {})
      this.activeWorkDir = null
    }
    const nextStatus = this.cachedManifest && this.state.latestVersion ? 'available' : 'idle'
    return this.updateState({
      status: nextStatus,
      downloadedBytes: 0,
      progressPercent: 0,
      error: null
    })
  }

  private getCurrentVersionSafe(): string {
    try {
      return app.getVersion()
    } catch {
      return this.state.currentVersion
    }
  }

  private updateState(patch: Partial<LiteUpdaterState>): LiteUpdaterState {
    this.state = {
      ...this.state,
      currentVersion: this.getCurrentVersionSafe(),
      ...patch
    }
    const snapshot = { ...this.state }
    try {
      application.get('IpcApiService').broadcastToType(WindowType.Main, 'app.lite_updater.state', snapshot)
    } catch {
      // Main window / IPC service may not be mounted during early boot or unit tests
    }
    return snapshot
  }

  private async fetchLatestManifest(signal: AbortSignal): Promise<LiteUpdateManifest> {
    const manifestUrl = `${LITE_MANIFEST_URL}?t=${Date.now()}`
    try {
      const response = await net.fetch(manifestUrl, {
        signal,
        headers: {
          'Cache-Control': 'no-cache',
          'User-Agent': `Cherry-Studio-Lite/${this.getCurrentVersionSafe()}`
        }
      })
      if (response.ok) {
        const parsed = parseLiteUpdateManifest(await response.json())
        if (parsed) return parsed
      }
    } catch (error) {
      if (signal.aborted) throw error
      logger.debug('Direct lite-update.json fetch fell back to GitHub API', {
        error: error instanceof Error ? error.message : String(error)
      })
    }

    const apiResponse = await net.fetch(LITE_GITHUB_API_LATEST_URL, {
      signal,
      headers: {
        Accept: 'application/vnd.github+json',
        'Cache-Control': 'no-cache',
        'User-Agent': `Cherry-Studio-Lite/${this.getCurrentVersionSafe()}`
      }
    })
    if (!apiResponse.ok) {
      throw new Error(`GitHub Release 检查失败（HTTP ${apiResponse.status}）`)
    }
    const fallback = parseGitHubReleaseFallback(await apiResponse.json())
    if (!fallback) {
      throw new Error('未在最新 GitHub Release 中找到可用的 macOS 安装包')
    }
    return fallback
  }

  private async performCheck(silent: boolean): Promise<LiteUpdaterState> {
    const controller = new AbortController()
    this.activeAbortController = controller
    const timeout = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS)

    if (!silent) {
      this.updateState({
        status: 'checking',
        error: null,
        downloadedBytes: 0,
        progressPercent: 0
      })
    }

    try {
      const manifest = await this.fetchLatestManifest(controller.signal)
      const currentVersion = this.getCurrentVersionSafe()
      const currentBuildTime = readCurrentLiteBuildTime()
      const checkedAt = new Date().toISOString()

      const hasNewer = isNewerLiteRelease(currentVersion, currentBuildTime, manifest)
      const selected = selectLiteUpdateAsset(manifest, getCurrentArch(), process.versions.electron ?? '')

      if (!hasNewer || !selected) {
        this.cachedManifest = null
        return this.updateState({
          status: 'up_to_date',
          latestVersion: manifest.version,
          releaseUrl: manifest.releaseUrl,
          releaseNotes: manifest.notes ?? null,
          updateMode: null,
          downloadSize: null,
          downloadedBytes: 0,
          progressPercent: 0,
          error: null,
          checkedAt
        })
      }

      this.cachedManifest = manifest
      logger.info('Cherry Studio Lite update available', {
        currentVersion,
        latestVersion: manifest.version,
        mode: selected.mode,
        size: selected.asset.size
      })

      return this.updateState({
        status: 'available',
        latestVersion: manifest.version,
        releaseUrl: manifest.releaseUrl,
        releaseNotes: manifest.notes ?? null,
        updateMode: selected.mode,
        downloadSize: selected.asset.size ?? null,
        downloadedBytes: 0,
        progressPercent: 0,
        error: null,
        checkedAt
      })
    } catch (error) {
      const message =
        controller.signal.aborted && !silent
          ? '检查更新超时，请检查网络连接或代理设置'
          : error instanceof Error
            ? error.message
            : String(error)
      logger.warn('Failed to check Cherry Studio Lite updates', { error: message, silent })
      if (silent) {
        return this.getState()
      }
      return this.updateState({
        status: 'error',
        error: message,
        checkedAt: new Date().toISOString()
      })
    } finally {
      clearTimeout(timeout)
      if (this.activeAbortController === controller) {
        this.activeAbortController = null
      }
    }
  }

  private async performDownloadAndInstall(): Promise<LiteUpdaterState> {
    if (process.platform !== 'darwin') {
      return this.updateState({ status: 'error', error: '当前仅支持 macOS 应用内一键更新' })
    }
    if (!app.isPackaged) {
      return this.updateState({ status: 'error', error: '开发模式下无法执行应用内更新' })
    }

    const appBundle = resolveMacAppBundlePath(process.execPath)
    if (!appBundle || !fs.existsSync(path.join(appBundle, 'Contents', 'Resources', 'app.asar'))) {
      return this.updateState({
        status: 'error',
        error: '请先将应用拖入「应用程序（/Applications）」文件夹后再使用应用内更新'
      })
    }

    if (!this.cachedManifest) {
      const checked = await this.performCheck(false)
      if (checked.status !== 'available' || !this.cachedManifest) {
        return checked
      }
    }

    const manifest = this.cachedManifest
    const selected = selectLiteUpdateAsset(manifest, getCurrentArch(), process.versions.electron ?? '')
    if (!selected) {
      return this.updateState({ status: 'error', error: '未找到适配当前芯片架构的更新包' })
    }

    const writeCheckTarget =
      selected.mode === 'asar' ? path.join(appBundle, 'Contents', 'Resources') : path.dirname(appBundle)
    try {
      fs.accessSync(writeCheckTarget, fs.constants.W_OK)
    } catch {
      return this.updateState({
        status: 'error',
        error: `没有目录写入权限（${writeCheckTarget}），请点击上方链接手动下载安装包`
      })
    }

    const controller = new AbortController()
    this.activeAbortController = controller
    const workDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'cherry-lite-update-'))
    this.activeWorkDir = workDir

    try {
      this.updateState({
        status: 'downloading',
        updateMode: selected.mode,
        downloadSize: selected.asset.size ?? null,
        downloadedBytes: 0,
        progressPercent: 0,
        error: null
      })

      const downloadName = selected.mode === 'asar' ? 'update.asar.gz' : 'update.dmg'
      const downloadPath = path.join(workDir, downloadName)
      const { sha256 } = await this.downloadFileWithProgress(
        selected.asset.url,
        downloadPath,
        selected.asset.size ?? null,
        controller.signal
      )

      this.updateState({ status: 'verifying', progressPercent: 100 })

      if (selected.asset.sha256 && sha256 !== selected.asset.sha256) {
        throw new Error('更新包 SHA-256 校验不匹配，已中止安装以保护原程序')
      }

      let preparedPath = downloadPath
      if (selected.mode === 'asar') {
        const extractedAsar = path.join(workDir, 'app.asar')
        await pipeline(fs.createReadStream(downloadPath), createGunzip(), fs.createWriteStream(extractedAsar))
        const validHeader = await verifyAsarHeader(extractedAsar)
        if (!validHeader) {
          throw new Error('热更新包解压后格式异常，已中止安装')
        }
        preparedPath = extractedAsar
      }

      const scriptPath = path.join(workDir, 'apply-update.sh')
      await fsp.writeFile(scriptPath, buildMacApplyUpdateScript(selected.mode), { mode: 0o700 })

      const logFile = path.join(loggerService.getLogsDir(), 'lite-updater.log')
      const env: NodeJS.ProcessEnv = {
        ...process.env,
        APP_PID: String(process.pid),
        APP_BUNDLE: appBundle,
        WORK_DIR: workDir,
        LOG_FILE: logFile,
        ...(selected.mode === 'asar' ? { NEW_ASAR: preparedPath } : { DMG_PATH: preparedPath })
      }

      this.updateState({ status: 'installing', progressPercent: 100, error: null })
      logger.info('Spawning detached macOS Lite updater script', {
        mode: selected.mode,
        appBundle,
        targetVersion: manifest.version,
        logFile
      })

      // Keep workDir alive for the detached script to clean up after relaunch.
      this.activeWorkDir = null
      const child = spawn('/bin/sh', [scriptPath], {
        detached: true,
        stdio: 'ignore',
        env
      })
      child.unref()

      setTimeout(() => {
        application.quit('user')
      }, 350)

      return this.getState()
    } catch (error) {
      await fsp.rm(workDir, { recursive: true, force: true }).catch(() => {})
      if (this.activeWorkDir === workDir) {
        this.activeWorkDir = null
      }
      if (controller.signal.aborted) {
        return this.getState()
      }
      const message = error instanceof Error ? error.message : String(error)
      logger.error('Cherry Studio Lite update download/install failed', { error: message })
      return this.updateState({
        status: 'error',
        error: message
      })
    } finally {
      if (this.activeAbortController === controller) {
        this.activeAbortController = null
      }
    }
  }

  private async downloadFileWithProgress(
    url: string,
    destination: string,
    expectedSize: number | null,
    signal: AbortSignal
  ): Promise<{ bytes: number; sha256: string }> {
    const response = await net.fetch(url, {
      signal,
      headers: {
        'User-Agent': `Cherry-Studio-Lite/${this.getCurrentVersionSafe()}`
      }
    })
    if (!response.ok || !response.body) {
      throw new Error(`下载更新包失败（HTTP ${response.status}）`)
    }

    const headerLength = Number(response.headers.get('content-length'))
    const totalBytes =
      Number.isFinite(headerLength) && headerLength > 0 ? Math.trunc(headerLength) : (expectedSize ?? null)

    const hash = createHash('sha256')
    const out = fs.createWriteStream(destination)
    const reader = response.body.getReader()
    let downloadedBytes = 0
    let lastBroadcast = 0

    try {
      while (true) {
        if (signal.aborted) {
          throw new DOMException('Update download canceled', 'AbortError')
        }
        const { done, value } = await reader.read()
        if (done) break
        if (!value || value.byteLength === 0) continue

        hash.update(value)
        downloadedBytes += value.byteLength
        if (!out.write(value)) {
          await new Promise<void>((resolve, reject) => {
            out.once('drain', resolve)
            out.once('error', reject)
          })
        }

        const now = Date.now()
        if (now - lastBroadcast >= PROGRESS_BROADCAST_INTERVAL_MS) {
          lastBroadcast = now
          const progressPercent =
            totalBytes && totalBytes > 0 ? Math.min(99, Math.round((downloadedBytes / totalBytes) * 100)) : 0
          this.updateState({
            status: 'downloading',
            downloadSize: totalBytes,
            downloadedBytes,
            progressPercent
          })
        }
      }

      await new Promise<void>((resolve, reject) => {
        out.end(() => resolve())
        out.once('error', reject)
      })
    } catch (error) {
      out.destroy()
      throw error
    } finally {
      reader.releaseLock()
    }

    this.updateState({
      status: 'downloading',
      downloadSize: totalBytes ?? downloadedBytes,
      downloadedBytes,
      progressPercent: 100
    })

    return { bytes: downloadedBytes, sha256: hash.digest('hex') }
  }
}

export const liteUpdaterService = new LiteUpdaterService()
