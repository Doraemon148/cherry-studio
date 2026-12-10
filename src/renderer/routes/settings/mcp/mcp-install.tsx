import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/settings/mcp/mcp-install')({
  beforeLoad: () => {
    throw redirect({ to: '/settings/provider', replace: true })
  },
  component: () => null
})
