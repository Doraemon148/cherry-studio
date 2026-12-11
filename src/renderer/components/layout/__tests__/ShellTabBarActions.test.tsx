// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { LiteUpdaterState } from '@shared/ipc/schemas/app'

const { mocks, liteUpdateState } = vi.hoisted(() => ({
  mocks: {
    openSettingsTab: vi.fn(),
    openTab: vi.fn(),
    checkForUpdates: vi.fn(),
    installUpdate: vi.fn(),
    cancelUpdate: vi.fn()
  },
  liteUpdateState: (() => {
    const current: LiteUpdaterState = {
      status: 'idle',
      currentVersion: '2.2.7-lite.a2d9d9a',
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
    return { current }
  })()
}))

vi.unmock('@cherrystudio/ui')

vi.mock('@renderer/hooks/tab', () => ({
  useTabs: () => ({ openTab: mocks.openTab })
}))

vi.mock('@renderer/hooks/useLiteUpdater', () => ({
  formatLiteUpdateSize: (bytes: number | null) => (bytes ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : null),
  useLiteUpdater: () => ({
    state: liteUpdateState.current,
    checkForUpdates: mocks.checkForUpdates,
    installUpdate: mocks.installUpdate,
    cancelUpdate: mocks.cancelUpdate
  })
}))

vi.mock('@renderer/services/mainWindowNavigation', () => ({
  openSettingsTab: mocks.openSettingsTab
}))

vi.mock('@renderer/components/command', () => ({
  CommandTooltip: ({ children }: { children: React.ReactNode }) => children
}))

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) =>
      ({
        'title.files': 'Files',
        'settings.title': 'Settings'
      })[key] ?? key
  })
}))

vi.mock('../../WindowControls', () => ({
  WindowControls: () => null
}))

import { ShellTabBarActions } from '../ShellTabBarActions'

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  liteUpdateState.current = {
    status: 'idle',
    currentVersion: '2.2.7-lite.a2d9d9a',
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
})

describe('ShellTabBarActions (Lite)', () => {
  it('renders Files and Settings shortcuts and hides the update pill when up to date', async () => {
    const user = userEvent.setup()
    render(<ShellTabBarActions />)

    expect(screen.queryByText('发现更新')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Files' }))
    expect(mocks.openTab).toHaveBeenCalledWith('/app/files', { title: 'Files' })

    await user.click(screen.getByRole('button', { name: 'Settings' }))
    expect(mocks.openSettingsTab).toHaveBeenCalledTimes(1)
  })

  it('shows the update pill and triggers 1-click hot-update install when a newer GitHub Lite release is available', async () => {
    const user = userEvent.setup()
    liteUpdateState.current = {
      ...liteUpdateState.current,
      status: 'available',
      latestVersion: '2.2.7-lite.new1234',
      updateMode: 'asar',
      downloadSize: 38 * 1024 * 1024
    }

    render(<ShellTabBarActions />)

    const pill = screen.getByRole('button', { name: /发现新版本 2\.2\.7-lite\.new1234/ })
    expect(pill).toHaveTextContent('发现更新')

    await user.click(pill)
    expect(screen.getByText(/增量热更新/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '立即更新并重启' }))
    expect(mocks.installUpdate).toHaveBeenCalledTimes(1)
  })
})
