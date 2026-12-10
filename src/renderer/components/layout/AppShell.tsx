import { useCallback, useEffect, useMemo, useRef } from 'react'

import { isMarkdownFilePreview, useOpenFilePreviewTab } from '@renderer/components/FilePreview'
import { useCommandHandler, useCommandRuntime } from '@renderer/hooks/command'
import { useTabs } from '@renderer/hooks/tab'
import { useLeadingWindowControlsOverlay } from '@renderer/hooks/useLeadingWindowControlsOverlay'
import useMacTransparentWindow from '@renderer/hooks/useMacTransparentWindow'
import { useNativeFullscreen } from '@renderer/hooks/useNativeFullscreen'
import { useNumberShortcutHints } from '@renderer/hooks/useNumberShortcutHints'
import { ipcApi } from '@renderer/ipc'
import { TAB_NUMBER_COMMANDS } from '@renderer/utils/numberShortcuts'
import { isMac } from '@renderer/utils/platform'
import { getDefaultRouteTitle, isPageTitledRoute } from '@renderer/utils/routeTitle'
import { cn } from '@renderer/utils/style'
import { isSettingsPath } from '@shared/data/types/settingsPath'
import { AbsoluteFilePathSchema } from '@shared/types/file'

import { NotificationCenterProvider } from '../NotificationCenter'
import { ResourceViewSourceProvider } from '../ResourceViewSourceProvider'
import { AppShellTabBar } from './AppShellTabBar'
import { TabRouter } from './TabRouter'

export const AppShell = () => (
  <NotificationCenterProvider>
    <AppShellContent />
  </NotificationCenterProvider>
)

const AppShellContent = () => {
  const isMacTransparentWindow = useMacTransparentWindow()
  const openFilePreviewTab = useOpenFilePreviewTab()

  useEffect(() => {
    const handleWindowDragOver = (event: DragEvent): void => {
      if (!event.defaultPrevented && event.dataTransfer?.types.includes('Files')) event.preventDefault()
    }
    const handleWindowDrop = (event: DragEvent): void => {
      const transfer = event.dataTransfer
      if (event.defaultPrevented || !transfer || transfer.files.length !== 1) return
      if (
        Array.from(transfer.items ?? []).some((item) => item.kind === 'file' && item.webkitGetAsEntry?.()?.isDirectory)
      )
        return
      const path = AbsoluteFilePathSchema.safeParse(window.api.file.getPathForFile(transfer.files[0]))
      if (!path.success || !isMarkdownFilePreview(path.data)) return
      event.preventDefault()
      openFilePreviewTab(path.data)
    }
    window.addEventListener('dragover', handleWindowDragOver)
    window.addEventListener('drop', handleWindowDrop)
    return () => {
      window.removeEventListener('dragover', handleWindowDragOver)
      window.removeEventListener('drop', handleWindowDrop)
    }
  }, [openFilePreviewTab])
  const tabsApi = useTabs()
  const {
    tabs,
    activeTabId,
    setActiveTab,
    closeTab,
    closeTabs,
    updateTab,
    reorderTabs,
    pinTab,
    unpinTab,
    detachTab,
    openTab
  } = tabsApi
  const activeTab = useMemo(() => tabs.find((tab) => tab.id === activeTabId), [activeTabId, tabs])
  const canCycleTabs = tabs.length > 1 && !!activeTab
  const canCloseTab = !!activeTab
  const isSettingsTabActive = isSettingsPath(activeTab?.url)
  const previousWorkspaceTabIdRef = useRef<string | undefined>(undefined)
  if (activeTab && !isSettingsTabActive) {
    previousWorkspaceTabIdRef.current = activeTab.id
  } else if (isSettingsTabActive && !previousWorkspaceTabIdRef.current) {
    previousWorkspaceTabIdRef.current = tabs.reduce<(typeof tabs)[number] | undefined>((latest, tab) => {
      if (isSettingsPath(tab.url)) return latest
      return !latest || (tab.lastAccessTime ?? 0) > (latest.lastAccessTime ?? 0) ? tab : latest
    }, undefined)?.id
  }
  const tabBarTabs = useMemo(
    () => (isSettingsTabActive && activeTab ? [activeTab] : tabs),
    [activeTab, isSettingsTabActive, tabs]
  )
  const isFullscreen = useNativeFullscreen()
  const hasLeadingWindowControls = useLeadingWindowControlsOverlay()
  const handleCloseTab = useCallback(
    (id: string) => {
      const tab = tabs.find((candidate) => candidate.id === id)
      if (isSettingsPath(tab?.url)) {
        closeTabs([id], previousWorkspaceTabIdRef.current)
        return
      }
      closeTab(id)
    },
    [closeTab, closeTabs, tabs]
  )

  const handleDetachTab = useCallback(
    (id: string) => {
      const tab = tabs.find((candidate) => candidate.id === id)
      detachTab(id, isSettingsPath(tab?.url) ? previousWorkspaceTabIdRef.current : undefined)
    },
    [detachTab, tabs]
  )

  const cycleTab = useCallback(
    (direction: 'next' | 'prev') => {
      if (tabs.length <= 1) return
      const currentIndex = tabs.findIndex((t) => t.id === activeTabId)
      if (currentIndex === -1) return

      const offset = direction === 'next' ? 1 : -1
      const nextIndex = (currentIndex + offset + tabs.length) % tabs.length
      setActiveTab(tabs[nextIndex].id)
    },
    [tabs, activeTabId, setActiveTab]
  )

  const handleCloseActiveTab = useCallback(() => {
    if (!activeTabId) return
    if (isMac && tabs.length === 1) {
      void ipcApi.request('window.close')
      return
    }
    handleCloseTab(activeTabId)
  }, [activeTabId, handleCloseTab, tabs.length])

  const commandRuntime = useCommandRuntime()
  const tabCommandHints = useNumberShortcutHints(TAB_NUMBER_COMMANDS)
  const orderedTabs = useMemo(
    () => [...tabs.filter((tab) => tab.isPinned), ...tabs.filter((tab) => !tab.isPinned)],
    [tabs]
  )
  const tabShortcutHints = new Map(
    orderedTabs
      .slice(0, TAB_NUMBER_COMMANDS.length)
      .map((tab, index) => [tab.id, tabCommandHints.get(TAB_NUMBER_COMMANDS[index])])
  )
  useEffect(() => {
    const disposers = TAB_NUMBER_COMMANDS.map((command, index) => {
      const tab = orderedTabs[index]
      return commandRuntime.registerHandler(
        command,
        () => {
          if (tab) setActiveTab(tab.id)
        },
        { enabled: !!tab, allowInKeyboardLayer: true }
      )
    })
    return () => disposers.forEach((dispose) => dispose())
  }, [commandRuntime, setActiveTab, orderedTabs])

  useCommandHandler('tab.close', handleCloseActiveTab, { enabled: canCloseTab, allowInKeyboardLayer: true })
  useCommandHandler('tab.next', () => cycleTab('next'), { enabled: canCycleTabs, allowInKeyboardLayer: true })
  useCommandHandler('tab.prev', () => cycleTab('prev'), { enabled: canCycleTabs, allowInKeyboardLayer: true })

  const handleUrlChange = (tabId: string, url: string) => {
    const isPageTitled = isPageTitledRoute(url)
    const patch = isPageTitled
      ? { url, lastAccessTime: Date.now() }
      : {
          url,
          title: getDefaultRouteTitle(url),
          icon: undefined,
          lastAccessTime: Date.now(),
          metadata: undefined
        }
    updateTab(tabId, patch)
  }

  const tabBar = (
    <AppShellTabBar
      tabs={tabBarTabs}
      shortcutHints={tabShortcutHints}
      activeTabId={activeTabId}
      isFullscreen={isFullscreen}
      isFocusedTab={isSettingsTabActive}
      setActiveTab={setActiveTab}
      closeTab={handleCloseTab}
      closeTabs={closeTabs}
      reorderTabs={reorderTabs}
      pinTab={pinTab}
      unpinTab={unpinTab}
      detachTab={handleDetachTab}
      openTab={openTab}
    />
  )

  const contentArea = (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col px-1.5 pb-1.5">
      <main
        data-ui="app.content"
        className="relative min-h-0 flex-1 overflow-hidden rounded-[12px] border-[0.5px] border-border bg-background">
        <ResourceViewSourceProvider>
          {tabs
            .filter((t) => t.type === 'route' && !t.isDormant)
            .map((tab) => (
              <TabRouter
                key={tab.id}
                tab={tab}
                isActive={tab.id === activeTabId}
                onUrlChange={(url) => handleUrlChange(tab.id, url)}
              />
            ))}
        </ResourceViewSourceProvider>
      </main>
    </div>
  )

  useEffect(() => {
    document.documentElement.style.setProperty('--notification-left', '6px')
    document.documentElement.style.setProperty('--sidebar-width', '0px')
  }, [])

  const contentColumn = (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      {tabBar}
      {contentArea}
    </div>
  )

  return (
    <div
      data-ui="app.shell"
      className={cn(
        'relative flex h-screen w-screen flex-row overflow-hidden text-foreground',
        isMacTransparentWindow ? 'bg-transparent' : 'bg-sidebar'
      )}>
      {(isMac || hasLeadingWindowControls) && !isFullscreen && (
        <div
          aria-hidden="true"
          data-testid="macos-traffic-light-drag-region"
          className="pointer-events-none absolute top-0 left-0 h-11 w-[env(titlebar-area-x)] [-webkit-app-region:drag]"
        />
      )}
      {contentColumn}
    </div>
  )
}
