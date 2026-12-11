import { ArrowDownToLine, FolderOpen, Loader2, Settings } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button, Popover, PopoverContent, PopoverTrigger, Tooltip } from '@cherrystudio/ui'
import { CommandTooltip } from '@renderer/components/command'
import { useTabs } from '@renderer/hooks/tab'
import { formatLiteUpdateSize, useLiteUpdater } from '@renderer/hooks/useLiteUpdater'
import { openSettingsTab } from '@renderer/services/mainWindowNavigation'

import { WindowControls } from '../WindowControls'

export function AppUpdateButton(props?: { placement?: 'top' | 'right' | 'bottom' | 'left' }) {
  void props
  return null
}

function LiteUpdateHeaderAction() {
  const { state, installUpdate, cancelUpdate } = useLiteUpdater()
  const [open, setOpen] = useState(false)

  const isBusy = state.status === 'downloading' || state.status === 'verifying' || state.status === 'installing'
  if (state.status !== 'available' && !isBusy) {
    return null
  }

  const sizeLabel = formatLiteUpdateSize(state.downloadSize)
  const modeLabel = state.updateMode === 'asar' ? '增量热更新' : '整包更新'
  const pillText =
    state.status === 'downloading'
      ? `更新 ${state.progressPercent}%`
      : state.status === 'verifying'
        ? '校验中'
        : state.status === 'installing'
          ? '重启更新中'
          : '发现更新'

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={`发现新版本 ${state.latestVersion ?? ''}`}
          className="h-7 gap-1 rounded-full bg-primary/12 px-2.5 text-xs font-medium text-primary hover:bg-primary/20">
          {isBusy ? (
            <Loader2 size={13} className="animate-spin" />
          ) : (
            <ArrowDownToLine size={13} strokeWidth={2} />
          )}
          <span>{pillText}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" side="bottom" className="w-72 p-3">
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-foreground">Cherry Studio Lite</span>
            {state.latestVersion && (
              <span className="rounded bg-primary/12 px-1.5 py-0.5 text-[11px] font-medium text-primary">
                v{state.latestVersion}
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {modeLabel}
            {sizeLabel ? ` · 约 ${sizeLabel}` : ''}
            {state.updateMode === 'asar' ? '（仅更新核心代码，几秒完成）' : '（包含底层更新）'}
          </p>

          {isBusy && (
            <div className="flex flex-col gap-1">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-150"
                  style={{ width: `${Math.max(4, state.progressPercent)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>
                  {state.status === 'verifying'
                    ? '正在校验 SHA-256…'
                    : state.status === 'installing'
                      ? '正在替换并自动重启…'
                      : `正在下载 ${state.progressPercent}%`}
                </span>
                {state.status === 'downloading' && (
                  <button
                    type="button"
                    className="text-muted-foreground underline hover:text-foreground"
                    onClick={() => void cancelUpdate()}>
                    取消
                  </button>
                )}
              </div>
            </div>
          )}

          {!isBusy && (
            <div className="flex items-center gap-2 pt-0.5">
              <Button
                type="button"
                size="sm"
                className="flex-1"
                onClick={() => void installUpdate()}>
                立即更新并重启
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setOpen(false)
                  openSettingsTab('/settings/about')
                }}>
                详情
              </Button>
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}

export function ShellTabBarActions() {
  const { t } = useTranslation()
  const { openTab } = useTabs()

  return (
    <div className="flex h-full shrink-0 items-stretch">
      <div className="flex items-center gap-1 pr-2 [-webkit-app-region:no-drag]">
        <LiteUpdateHeaderAction />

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
