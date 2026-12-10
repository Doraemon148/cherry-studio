import { ArrowUpRight, Github, type LucideIcon } from 'lucide-react'
import type { FC } from 'react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Badge, Button } from '@cherrystudio/ui'
import AppLogo from '@renderer/assets/images/logo.png'
import LogoAvatar from '@renderer/components/icons/LogoAvatar'
import {
  SettingDivider,
  SettingGroup,
  SettingRow,
  SettingsContentColumn,
  SettingsPageHeader,
  SettingTitle
} from '@renderer/components/SettingsPrimitives'
import { useTheme } from '@renderer/hooks/useTheme'
import { ipcApi } from '@renderer/ipc'
import { openExternalWebsite } from '@renderer/services/website'
import { cn } from '@renderer/utils/style'

import { settingsFlatDividerClassName, settingsFlatGroupClassName } from '../settingsStyles'

const APP_LOGO_SIZE = 64

const AboutSettings: FC = () => {
  const [version, setVersion] = useState('')
  const { t } = useTranslation()
  const { theme } = useTheme()

  useEffect(() => {
    void (async () => {
      const appInfo = await ipcApi.request('app.get_info')
      setVersion(appInfo.version)
    })()
  }, [])

  const onOpenWebsite = (url: string) => {
    void openExternalWebsite(url)
  }

  return (
    <SettingsContentColumn theme={theme}>
      <SettingsPageHeader title={t('settings.about.label')} className="sr-only" />
      <SettingGroup theme={theme} variant="plain" className={cn(settingsFlatGroupClassName, 'mt-0 py-2')}>
        <SettingRow className="gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              aria-label={t('settings.about.repository')}
              onClick={() => onOpenWebsite('https://github.com/Doraemon148/cherry-studio')}
              className="relative size-auto shrink-0 rounded-full p-0">
              <LogoAvatar logo={AppLogo} size={APP_LOGO_SIZE} shape="circle" alt="" />
            </Button>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2">
                <span className="text-lg leading-6 font-semibold text-foreground">Cherry Studio Lite</span>
                {version && (
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`${t('settings.about.releases.title')} · v${version}`}
                    onClick={() => onOpenWebsite('https://github.com/Doraemon148/cherry-studio/releases')}
                    className="min-h-8 px-1">
                    <Badge className="rounded-md bg-muted px-1.5 text-[11px] font-medium text-muted-foreground tabular-nums">
                      v{version}
                    </Badge>
                  </Button>
                )}
              </div>
              <p className="text-sm text-muted-foreground">{t('settings.about.description')}</p>
            </div>
          </div>
        </SettingRow>
      </SettingGroup>

      <SettingGroup theme={theme} variant="plain" className={settingsFlatGroupClassName}>
        <SettingTitle role="heading" aria-level={2}>
          GitHub
        </SettingTitle>
        <SettingDivider className={settingsFlatDividerClassName} />
        <AboutLinkRow
          icon={Github}
          title="Cherry Studio Lite (Releases)"
          onAction={() => onOpenWebsite('https://github.com/Doraemon148/cherry-studio/releases')}
        />
        <AboutLinkRow
          icon={Github}
          title={t('settings.about.repository.title')}
          onAction={() => onOpenWebsite('https://github.com/CherryHQ/cherry-studio')}
        />
      </SettingGroup>
    </SettingsContentColumn>
  )
}

function AboutLinkRow({
  icon: Icon,
  onAction,
  title
}: {
  icon: LucideIcon
  onAction: () => void | Promise<void>
  title: string
}) {
  return (
    <>
      <Button
        variant="ghost"
        className="min-h-8 w-full cursor-pointer justify-between gap-3 px-0 text-start whitespace-normal hover:bg-transparent focus-visible:bg-transparent focus-visible:ring-1 focus-visible:ring-ring/50 focus-visible:ring-inset"
        onClick={() => void onAction()}>
        <span className="flex min-w-0 items-center gap-2.5 text-[13.5px] leading-5">
          <Icon aria-hidden="true" className="lucide-custom size-4 text-muted-foreground" />
          {title}
        </span>
        <ArrowUpRight aria-hidden="true" className="lucide-custom size-4 text-muted-foreground" />
      </Button>
      <SettingDivider className={settingsFlatDividerClassName} />
    </>
  )
}

export default AboutSettings
