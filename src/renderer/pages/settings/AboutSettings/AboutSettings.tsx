import { ArrowDownToLine, ArrowUpRight, CheckCircle2, Github, Loader2, RefreshCw, type LucideIcon } from 'lucide-react'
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
import { formatLiteUpdateSize, useLiteUpdater } from '@renderer/hooks/useLiteUpdater'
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
  const { state: updateState, checkForUpdates, installUpdate, cancelUpdate } = useLiteUpdater()

  useEffect(() => {
    void (async () => {
      const appInfo = await ipcApi.request('app.get_info')
      setVersion(appInfo.version)
    })()
  }, [])

  const onOpenWebsite = (url: string) => {
    void openExternalWebsite(url)
  }

  const displayVersion = version || updateState.currentVersion
  const sizeLabel = formatLiteUpdateSize(updateState.downloadSize)
  const modeLabel = updateState.updateMode === 'asar' ? '增量热更新' : '整包更新'
  const isChecking = updateState.status === 'checking'
  const isBusy =
    updateState.status === 'downloading' ||
    updateState.status === 'verifying' ||
    updateState.status === 'installing'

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
                {displayVersion && (
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`${t('settings.about.releases.title')} · v${displayVersion}`}
                    onClick={() => onOpenWebsite('https://github.com/Doraemon148/cherry-studio/releases')}
                    className="min-h-8 px-1">
                    <Badge className="rounded-md bg-muted px-1.5 text-[11px] font-medium text-muted-foreground tabular-nums">
                      v{displayVersion}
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
          软件更新（GitHub）
        </SettingTitle>
        <SettingDivider className={settingsFlatDividerClassName} />
        <div className="flex flex-col gap-3 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-foreground">
                {updateState.status === 'up_to_date' && (
                  <>
                    <CheckCircle2 className="size-4 text-emerald-500" />
                    <span>当前已是最新版本</span>
                  </>
                )}
                {updateState.status === 'available' && (
                  <>
                    <ArrowDownToLine className="size-4 text-primary" />
                    <span>发现新版本 v{updateState.latestVersion}</span>
                    <Badge className="rounded bg-primary/12 px-1.5 text-[11px] font-medium text-primary">
                      {modeLabel}
                      {sizeLabel ? ` · ${sizeLabel}` : ''}
                    </Badge>
                  </>
                )}
                {isBusy && (
                  <>
                    <Loader2 className="size-4 animate-spin text-primary" />
                    <span>
                      {updateState.status === 'verifying'
                        ? '正在校验 SHA-256 并解压热更新包…'
                        : updateState.status === 'installing'
                          ? '正在替换并自动重启应用…'
                          : `正在下载 v${updateState.latestVersion ?? ''} (${updateState.progressPercent}%)`}
                    </span>
                  </>
                )}
                {(updateState.status === 'idle' || isChecking) && (
                  <span>{isChecking ? '正在检查 GitHub 最新版本…' : '支持直接从你的 GitHub Releases 增量热更新'}</span>
                )}
                {updateState.status === 'error' && (
                  <span className="text-destructive">检查或更新失败</span>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {updateState.status === 'error' && updateState.error
                  ? updateState.error
                  : '仓库：Doraemon148/cherry-studio · 界面/逻辑改动自动走轻量热更新，内核变更自动走整包更新'}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {updateState.status === 'downloading' ? (
                <Button type="button" size="sm" variant="outline" onClick={() => void cancelUpdate()}>
                  取消下载
                </Button>
              ) : updateState.status === 'available' ? (
                <>
                  <Button type="button" size="sm" onClick={() => void installUpdate()}>
                    <ArrowDownToLine className="mr-1.5 size-3.5" />
                    立即更新并重启
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isChecking}
                    onClick={() => void checkForUpdates()}>
                    重新检查
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isChecking || isBusy}
                  onClick={() => void checkForUpdates()}>
                  {isChecking ? (
                    <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="mr-1.5 size-3.5" />
                  )}
                  检查更新
                </Button>
              )}
            </div>
          </div>

          {isBusy && (
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-150"
                style={{ width: `${Math.max(4, updateState.progressPercent)}%` }}
              />
            </div>
          )}
        </div>
      </SettingGroup>

      <SettingGroup theme={theme} variant="plain" className={settingsFlatGroupClassName}>
        <SettingTitle role="heading" aria-level={2}>
          GitHub
        </SettingTitle>
        <SettingDivider className={settingsFlatDividerClassName} />
        <AboutLinkRow
          icon={Github}
          title="Cherry Studio Lite (Releases)"
          onAction={() => onOpenWebsite(updateState.releaseUrl ?? 'https://github.com/Doraemon148/cherry-studio/releases')}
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
