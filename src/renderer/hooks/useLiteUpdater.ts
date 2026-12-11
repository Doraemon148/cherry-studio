import { useCallback, useEffect, useState } from 'react'

import { ipcApi } from '@renderer/ipc'
import type { LiteUpdaterState } from '@shared/ipc/schemas/app'

const INITIAL_STATE: LiteUpdaterState = {
  status: 'idle',
  currentVersion: '',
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

export function formatLiteUpdateSize(bytes: number | null): string | null {
  if (bytes === null || !Number.isFinite(bytes) || bytes <= 0) return null
  const mb = bytes / (1024 * 1024)
  return mb >= 100 ? `${mb.toFixed(0)} MB` : `${mb.toFixed(1)} MB`
}

export function useLiteUpdater() {
  const [state, setState] = useState<LiteUpdaterState>(INITIAL_STATE)

  useEffect(() => {
    let active = true
    void ipcApi
      .request('app.lite_updater.get_state')
      .then((snapshot) => {
        if (active && snapshot) setState(snapshot)
      })
      .catch(() => {})

    const unsubscribe = ipcApi.on('app.lite_updater.state', (next) => {
      if (active) setState(next)
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  const checkForUpdates = useCallback(async () => {
    const next = await ipcApi.request('app.lite_updater.check')
    setState(next)
    return next
  }, [])

  const installUpdate = useCallback(async () => {
    const next = await ipcApi.request('app.lite_updater.install')
    setState(next)
    return next
  }, [])

  const cancelUpdate = useCallback(async () => {
    const next = await ipcApi.request('app.lite_updater.cancel')
    setState(next)
    return next
  }, [])

  return {
    state,
    checkForUpdates,
    installUpdate,
    cancelUpdate
  }
}
