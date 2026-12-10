import { useEffect, useLayoutEffect, useMemo } from 'react'

import { loggerService } from '@logger'
import { CodeStyleProvider } from '@renderer/components/CodeStyleProvider'
import { CommandContextKeyProvider, CommandProvider } from '@renderer/components/command'
import { ErrorBoundary } from '@renderer/components/ErrorBoundary'
import { FileEditSessionProvider } from '@renderer/components/FileEditSessionProvider'
import { AppShell } from '@renderer/components/layout/AppShell'
import { TabsProvider } from '@renderer/components/layout/TabsProvider'
import { MandatoryGateProvider } from '@renderer/components/MandatoryGateProvider'
import { PopupHost } from '@renderer/components/PopupHost'
import { settingsMenu } from '@renderer/components/settingsMenu'
import { ThemeProvider } from '@renderer/components/ThemeProvider'
import ToastHost from '@renderer/components/ToastHost'
import { WindowFatalFallback } from '@renderer/components/WindowFatalFallback'
import { useMainWindowNavigation, useTabs } from '@renderer/hooks/tab'
import { useAutoReadPreferenceSync } from '@renderer/hooks/useAutoReadPreferenceSync'
import { useStorageMonitorNotification } from '@renderer/hooks/useStorageMonitorNotification'
import { useWindowRuntime } from '@renderer/hooks/useWindowRuntime'
import { ipcApi } from '@renderer/ipc'
import { parseAppRouteUrl } from '@renderer/utils/appRouteUrl'
import { getDefaultRouteTitle } from '@renderer/utils/routeTitle'
import { WindowFileEditRecovery } from '@renderer/windows/WindowFileEditRecovery'
import type { Tab } from '@shared/data/cache/cacheValueTypes'
import { DEFAULT_SETTINGS_PATH, isSettingsPath } from '@shared/data/types/settingsPath'

import { useAutoBackupEvents } from './hooks/useAutoBackupEvents'

const logger = loggerService.withContext('MainApp')

function MainContentReady(): null {
  useLayoutEffect(() => {
    const logo = document.getElementById('spinner')
    if (logo) {
      logo.remove()
      // oxlint-disable-next-line syntax/no-restricted-syntax -- Paired with the startup timer in index.html.
      console.timeEnd('init')
    }
    void ipcApi.request('window.main.report_startup_state', 'mounted')
    // Let Chromium paint the committed screen before revealing the native window.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => void ipcApi.request('window.main.report_startup_state', 'painted'))
    })
    return () => cancelAnimationFrame(frame)
  }, [])
  return null
}

function MainWindowFatalFallback(props: React.ComponentProps<typeof WindowFatalFallback>) {
  return (
    <>
      <WindowFatalFallback {...props} />
      <MainContentReady />
    </>
  )
}

function MainWindowRuntime(): null {
  useWindowRuntime()
  useAutoReadPreferenceSync()
  useMainWindowNavigation()
  useAutoBackupEvents()
  useStorageMonitorNotification()

  return null
}

const LITE_ALLOWED_TAB_PREFIXES = ['/app/paintings', '/app/files', '/app/file-preview', '/app/release-notes'] as const

function isLiteAllowedSettingsUrl(url: string): boolean {
  const pathname = parseAppRouteUrl(url)?.pathname ?? url
  if (pathname === '/settings' || pathname === '/settings/' || pathname === '/settings/search') {
    return true
  }
  return settingsMenu.some(({ route }) => pathname === route || pathname.startsWith(`${route}/`))
}

function isLiteAllowedTabUrl(url: string): boolean {
  if (isSettingsPath(url)) return isLiteAllowedSettingsUrl(url)
  const pathname = parseAppRouteUrl(url)?.pathname ?? url
  return LITE_ALLOWED_TAB_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
}

function LiteTabSanitizer(): null {
  const { tabs, closeTab, updateTab } = useTabs()

  useEffect(() => {
    for (const tab of tabs) {
      if (tab.type === 'webview') {
        closeTab(tab.id)
        continue
      }
      if (!isLiteAllowedTabUrl(tab.url)) {
        const nextUrl = isSettingsPath(tab.url) ? DEFAULT_SETTINGS_PATH : '/app/paintings'
        updateTab(tab.id, {
          url: nextUrl,
          title: getDefaultRouteTitle(nextUrl),
          icon: undefined,
          metadata: undefined
        })
      }
    }
  }, [closeTab, tabs, updateTab])

  return null
}

export function MainWindowContent(): React.ReactElement {
  const initialDefaultTab = useMemo<Tab>(
    () => ({
      id: 'home',
      type: 'route',
      url: '/app/paintings',
      title: '',
      lastAccessTime: Date.now(),
      isDormant: false
    }),
    []
  )

  return (
    <TabsProvider initialDefaultTab={initialDefaultTab}>
      <MandatoryGateProvider open={false}>
        <AppShell />
        <MainContentReady />
        <LiteTabSanitizer />
        <MainWindowRuntime />
        <PopupHost />
        <ToastHost />
        <WindowFileEditRecovery />
      </MandatoryGateProvider>
    </TabsProvider>
  )
}

function MainApp(): React.ReactElement {
  logger.info('MainApp initialized')

  return (
    // The boundary must stay the ANCESTOR of every provider so a provider throwing
    // during render (e.g. reading preferences) falls back instead of white-screening.
    <ErrorBoundary fallbackComponent={MainWindowFatalFallback}>
      <ThemeProvider>
        <CodeStyleProvider>
          <FileEditSessionProvider>
            <CommandContextKeyProvider>
              <CommandProvider>
                <MainWindowContent />
              </CommandProvider>
            </CommandContextKeyProvider>
          </FileEditSessionProvider>
        </CodeStyleProvider>
      </ThemeProvider>
    </ErrorBoundary>
  )
}

export default MainApp
