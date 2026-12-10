import { omit } from 'es-toolkit'
import { useCallback } from 'react'

import { ModelSelector, type ModelSelectorProps } from '@renderer/components/ModelSelector'
import { isManagedCherryAiProviderId } from '@shared/data/presets/cherryai'
import type { Model } from '@shared/data/types/model'

import type { CherryCloudOfferFilter } from './useCherryCloudModelSelectorData'

type WithoutComposition<T> = T extends unknown ? Omit<T, 'composition'> : never
export type CherryCloudModelSelectorProps = WithoutComposition<ModelSelectorProps> & {
  offerFilter?: CherryCloudOfferFilter
  showSubscriptionOffers?: boolean
  /** The picked model serves only utility tasks, which may use the built-in CherryAI model signed out. */
  forUtilityTask?: boolean
}

/** Lite edition: pure model selector without Cherry Cloud subscription, login, or trial promotions. */
export function CherryCloudModelSelector(props: CherryCloudModelSelectorProps) {
  const { filter } = props
  const selectorProps = omit(props, ['offerFilter', 'showSubscriptionOffers', 'forUtilityTask'])

  const modelFilter = useCallback(
    (model: Model) => !isManagedCherryAiProviderId(model.providerId) && (!filter || filter(model)),
    [filter]
  )

  return <ModelSelector {...(selectorProps as ModelSelectorProps)} filter={modelFilter} />
}
