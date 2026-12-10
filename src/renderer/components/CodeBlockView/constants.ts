import { type ComponentType, lazy, type RefObject } from 'react'

import type { BasicPreviewHandles, BasicPreviewProps } from '@renderer/components/Preview/types'

type SpecialViewProps = BasicPreviewProps & { ref?: RefObject<BasicPreviewHandles | null> }

export interface SpecialViewDefinition {
  component: ComponentType<SpecialViewProps>
  supportsImageActions: boolean
}

/**
 * 特殊视图组件映射表
 */
export const SPECIAL_VIEW_COMPONENTS = {
  svg: {
    component: lazy<ComponentType<SpecialViewProps>>(() => import('@renderer/components/Preview/SvgPreview')),
    supportsImageActions: true
  }
} satisfies Record<string, SpecialViewDefinition>

export const SPECIAL_VIEWS = Object.keys(SPECIAL_VIEW_COMPONENTS)

/**
 * 折叠状态下代码块的最大高度（px）
 */
export const MAX_COLLAPSED_CODE_HEIGHT = 350
