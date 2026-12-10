import { createFileRoute, redirect } from '@tanstack/react-router'

import { parseKnowledgeRouteSearch } from '@renderer/pages/knowledge/routeSearch'

export const Route = createFileRoute('/app/knowledge')({
  validateSearch: (search) => parseKnowledgeRouteSearch(search),
  beforeLoad: () => {
    throw redirect({ to: '/app/paintings', replace: true })
  },
  component: () => null
})
