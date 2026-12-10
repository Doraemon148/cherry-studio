import { createFileRoute, redirect } from '@tanstack/react-router'

import { parseChatRouteSearch } from '@renderer/pages/home/routeSearch'

export const Route = createFileRoute('/app/chat')({
  validateSearch: (search) => parseChatRouteSearch(search),
  beforeLoad: () => {
    throw redirect({ to: '/app/paintings', replace: true })
  },
  component: () => null
})
