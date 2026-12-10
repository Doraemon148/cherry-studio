import { LOCAL_EMBEDDING_PROVIDER_ID } from '@shared/data/presets/localEmbedding'
import type { Provider } from '@shared/data/types/provider'
import { isCherryAIProvider } from '@shared/utils/provider'

export function isProviderSettingsListVisibleProvider(provider: Provider): boolean {
  // Hide CherryHQ commercial/OAuth managed providers (CherryAI & CherryIN) and internal local-embedding.
  if (provider.id === 'cherryin' && !provider.isEnabled) {
    return false
  }
  return !isCherryAIProvider(provider) && provider.id !== LOCAL_EMBEDDING_PROVIDER_ID
}
