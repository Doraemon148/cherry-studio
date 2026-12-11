import { describe, expect, it } from 'vitest'

import {
  buildMacApplyUpdateScript,
  isNewerLiteRelease,
  type LiteUpdateManifest,
  parseGitHubReleaseFallback,
  parseLiteUpdateManifest,
  resolveMacAppBundlePath,
  selectLiteUpdateAsset
} from '../LiteUpdaterService'

describe('LiteUpdaterService pure helpers', () => {
  it('parses a valid lite-update.json manifest', () => {
    const manifest = parseLiteUpdateManifest({
      version: 'v2.2.7-lite.abc1234',
      tag: 'v2.2.7-lite.abc1234',
      buildTime: 1797000000,
      electronVersion: '45.2.2',
      releaseUrl: 'https://github.com/Doraemon148/cherry-studio/releases/tag/v2.2.7-lite.abc1234',
      notes: 'Hot update support',
      asar: {
        arm64: {
          url: 'https://github.com/Doraemon148/cherry-studio/releases/download/v2.2.7-lite.abc1234/Cherry-Studio-2.2.7-lite.abc1234-mac-arm64.asar.gz',
          sha256: 'a'.repeat(64),
          size: 38_000_000
        }
      },
      dmg: {
        arm64: {
          url: 'https://github.com/Doraemon148/cherry-studio/releases/download/v2.2.7-lite.abc1234/Cherry-Studio-2.2.7-lite.abc1234-mac-arm64.dmg',
          sha256: 'b'.repeat(64),
          size: 175_000_000
        }
      }
    })

    expect(manifest).not.toBeNull()
    expect(manifest?.version).toBe('2.2.7-lite.abc1234')
    expect(manifest?.electronVersion).toBe('45.2.2')
    expect(manifest?.asar?.arm64?.size).toBe(38_000_000)
    expect(manifest?.dmg?.arm64?.size).toBe(175_000_000)
  })

  it('rejects manifests with non-https URLs or no assets', () => {
    expect(
      parseLiteUpdateManifest({
        version: '2.2.7-lite.abc1234',
        asar: { arm64: { url: 'http://insecure.example/update.asar.gz' } }
      })
    ).toBeNull()
  })

  it('parses GitHub Releases API response as fallback when lite-update.json is absent', () => {
    const manifest = parseGitHubReleaseFallback({
      tag_name: 'v2.2.7-lite.a2d9d9a',
      html_url: 'https://github.com/Doraemon148/cherry-studio/releases/tag/v2.2.7-lite.a2d9d9a',
      published_at: '2026-12-11T07:48:08Z',
      body: 'Release notes',
      assets: [
        {
          name: 'Cherry-Studio-2.2.7-lite.a2d9d9a-mac-arm64.dmg',
          browser_download_url:
            'https://github.com/Doraemon148/cherry-studio/releases/download/v2.2.7-lite.a2d9d9a/Cherry-Studio-2.2.7-lite.a2d9d9a-mac-arm64.dmg',
          size: 175252577,
          digest: `sha256:${'c'.repeat(64)}`
        }
      ]
    })

    expect(manifest?.version).toBe('2.2.7-lite.a2d9d9a')
    expect(manifest?.dmg?.arm64?.sha256).toBe('c'.repeat(64))
    expect(manifest?.buildTime).toBeGreaterThan(0)
  })

  it('compares git-hash Lite versions monotonically using version + buildTime without downgrading', () => {
    // Same version is up to date
    expect(isNewerLiteRelease('2.2.7-lite.a2d9d9a', 1797000100, { version: '2.2.7-lite.a2d9d9a', buildTime: 1797000200 })).toBe(
      false
    )
    // Different hash + newer buildTime (even though '0011223' < 'a2d9d9a' alphabetically) -> update available!
    expect(isNewerLiteRelease('2.2.7-lite.a2d9d9a', 1797000100, { version: '2.2.7-lite.0011223', buildTime: 1797000500 })).toBe(
      true
    )
    // Older buildTime -> never prompt downgrade
    expect(isNewerLiteRelease('2.2.7-lite.a2d9d9a', 1797000500, { version: '2.2.7-lite.9d4c716', buildTime: 1797000100 })).toBe(
      false
    )
  })

  it('selects fast incremental asar hot-update when Electron version matches and falls back to dmg when it differs', () => {
    const manifest: LiteUpdateManifest = {
      version: '2.2.7-lite.new1234',
      tag: 'v2.2.7-lite.new1234',
      buildTime: 1797000900,
      electronVersion: '45.2.2',
      releaseUrl: 'https://github.com/Doraemon148/cherry-studio/releases/tag/v2.2.7-lite.new1234',
      asar: {
        arm64: { url: 'https://github.com/example/app-arm64.asar.gz', size: 35_000_000 }
      },
      dmg: {
        arm64: { url: 'https://github.com/example/app-arm64.dmg', size: 175_000_000 }
      }
    }

    expect(selectLiteUpdateAsset(manifest, 'arm64', '45.2.2')?.mode).toBe('asar')
    expect(selectLiteUpdateAsset(manifest, 'arm64', '46.0.0')?.mode).toBe('dmg')
    expect(selectLiteUpdateAsset(manifest, 'x64', '45.2.2')).toBeNull()
  })

  it('resolves valid macOS .app paths including spaces and rejects DMG mounts or AppTranslocation', () => {
    expect(resolveMacAppBundlePath('/Applications/Cherry Studio 2.app/Contents/MacOS/Cherry Studio')).toBe(
      '/Applications/Cherry Studio 2.app'
    )
    expect(resolveMacAppBundlePath('/Volumes/Cherry Studio/Cherry Studio.app/Contents/MacOS/Cherry Studio')).toBeNull()
    expect(
      resolveMacAppBundlePath(
        '/private/var/folders/xx/AppTranslocation/1234/d/Cherry Studio.app/Contents/MacOS/Cherry Studio'
      )
    ).toBeNull()
  })

  it('generates safe rollback-capable macOS apply scripts with ad-hoc codesign for asar hot-updates', () => {
    const asarScript = buildMacApplyUpdateScript('asar')
    expect(asarScript).toContain('/usr/bin/codesign --force --deep --sign - "$APP_BUNDLE"')
    expect(asarScript).toContain('xattr -cr "$APP_BUNDLE"')
    expect(asarScript).toContain('rolling back previous app.asar')
    expect(asarScript).toContain('open -n "$APP_BUNDLE"')

    const dmgScript = buildMacApplyUpdateScript('dmg')
    expect(dmgScript).toContain('hdiutil attach -nobrowse -readonly')
    expect(dmgScript).toContain('xattr -cr "$STAGE_APP"')
    expect(dmgScript).toContain('ditto "$SRC_APP" "$STAGE_APP"')
  })
})
