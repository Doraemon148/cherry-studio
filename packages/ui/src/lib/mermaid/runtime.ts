import type { MermaidTheme } from './theme'

export interface RenderMermaidOptions {
  theme: MermaidTheme
  /** Unique within the document that will host the SVG. */
  diagramId?: string
}

/** Lite edition: omit 16 MB Merman WASM diagram runtime. */
export function loadMermaidRuntime(): Promise<never> {
  return Promise.reject(new Error('Mermaid WASM runtime is omitted in Cherry Studio Lite'))
}

export async function renderMermaidSvg(_source: string, options: RenderMermaidOptions): Promise<string> {
  void _source
  void options
  throw new Error('Mermaid WASM runtime is omitted in Cherry Studio Lite')
}
