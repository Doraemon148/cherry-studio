import { CodeStyleProvider } from '@renderer/components/CodeStyleProvider'
import { CommandContextKeyProvider, CommandProvider } from '@renderer/components/command'
import { ErrorBoundary } from '@renderer/components/ErrorBoundary'
import { FileEditSessionProvider } from '@renderer/components/FileEditSessionProvider'
import { TabsProvider } from '@renderer/components/layout/TabsProvider'
import { PopupHost } from '@renderer/components/PopupHost'
import { ThemeProvider } from '@renderer/components/ThemeProvider'
import ToastHost from '@renderer/components/ToastHost'
import { WindowFatalFallback } from '@renderer/components/WindowFatalFallback'
import { useAutoReadPreferenceSync } from '@renderer/hooks/useAutoReadPreferenceSync'
import { useWindowRuntime } from '@renderer/hooks/useWindowRuntime'
import { SubWindowAppShell } from '@renderer/windows/subWindow/SubWindowAppShell'
import { WindowFileEditRecovery } from '@renderer/windows/WindowFileEditRecovery'

function SubWindowRuntime(): null {
  useWindowRuntime()
  useAutoReadPreferenceSync()
  return null
}

function SubWindowApp(): React.ReactElement {
  return (
    <ErrorBoundary fallbackComponent={WindowFatalFallback}>
      <ThemeProvider>
        <CodeStyleProvider>
          <FileEditSessionProvider>
            <CommandContextKeyProvider>
              <CommandProvider>
                <TabsProvider initialDefaultTab={null} includePinnedTabs={false}>
                  <SubWindowAppShell />
                  <SubWindowRuntime />
                  <PopupHost />
                  <ToastHost />
                  <WindowFileEditRecovery />
                </TabsProvider>
              </CommandProvider>
            </CommandContextKeyProvider>
          </FileEditSessionProvider>
        </CodeStyleProvider>
      </ThemeProvider>
    </ErrorBoundary>
  )
}

export default SubWindowApp
