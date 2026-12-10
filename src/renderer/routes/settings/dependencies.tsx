import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/settings/dependencies')({
  beforeLoad: () => {
    throw redirect({ to: '/settings/provider', replace: true })
  },
  component: () => null
})
