import { FolderOpen, Settings } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button, Tooltip } from '@cherrystudio/ui'
import { CommandTooltip } from '@renderer/components/command'
import { useTabs } from '@renderer/hooks/tab'
import { openSettingsTab } from '@renderer/services/mainWindowNavigation'

import { WindowControls } from '../WindowControls'

export function AppUpdateButton(props?: { placement?: 'top' | 'right' | 'bottom' | 'left' }) {
  void props
  return null
}

export function ShellTabBarActions() {
  const { t } = useTranslation()
  const { openTab } = useTabs()

  return (
    <div className="flex h-full shrink-0 items-stretch">
      <div className="flex items-center gap-1 pr-2 [-webkit-app-region:no-drag]">
        <Tooltip content={t('title.files')} placement="bottom" delay={600}>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t('title.files')}
            onClick={() => openTab('/app/files', { title: t('title.files') })}
            className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground">
            <FolderOpen size={16} strokeWidth={1.8} />
          </Button>
        </Tooltip>

        <CommandTooltip command="app.settings.open" label={t('settings.title')} placement="bottom" delay={800}>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t('settings.title')}
            onClick={() => openSettingsTab()}
            className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground">
            <Settings size={16} strokeWidth={1.8} />
          </Button>
        </CommandTooltip>
      </div>

      <WindowControls />
    </div>
  )
}
