import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/settings/quick-assistant')({
  beforeLoad: () => {
    throw redirect({ to: '/settings/provider', replace: true })
  },
  component: () => null
})
