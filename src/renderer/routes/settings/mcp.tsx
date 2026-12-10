import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/settings/mcp')({
  beforeLoad: () => {
    throw redirect({ to: '/settings/provider', replace: true })
  },
  component: Outlet
})
