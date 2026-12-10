import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/app/api-gateway')({
  beforeLoad: () => {
    throw redirect({ to: '/app/paintings', replace: true })
  },
  component: () => null
})
