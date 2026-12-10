// TODO: remove this module — painting cancellation should move to the backend
// (the main-process generation service should own the AbortController per
// painting id and expose IPC to cancel). Renderer-side bookkeeping makes
// in-flight work die on window reload and can't survive process restart.
const abortControllers = new Map<string, AbortController>()
const listeners = new Set<() => void>()
let runningIdsSnapshot: ReadonlySet<string> = new Set()

function publishRunningSnapshot(): void {
  runningIdsSnapshot = new Set(abortControllers.keys())
  for (const listener of listeners) {
    listener()
  }
}

export function subscribePaintingGenerations(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getRunningPaintingIdsSnapshot(): ReadonlySet<string> {
  return runningIdsSnapshot
}

export function isPaintingGenerationRunning(paintingId: string | undefined): boolean {
  return Boolean(paintingId && abortControllers.has(paintingId))
}

export function registerPaintingAbortController(paintingId: string, controller: AbortController): void {
  abortControllers.get(paintingId)?.abort()
  abortControllers.set(paintingId, controller)
  publishRunningSnapshot()
}

export function getPaintingAbortController(paintingId: string): AbortController | null {
  return abortControllers.get(paintingId) ?? null
}

export function clearPaintingAbortController(paintingId: string, controller?: AbortController): void {
  if (!controller || abortControllers.get(paintingId) === controller) {
    if (abortControllers.delete(paintingId)) {
      publishRunningSnapshot()
    }
  }
}

export function abortPaintingGeneration(paintingId: string): void {
  abortControllers.get(paintingId)?.abort()
}
