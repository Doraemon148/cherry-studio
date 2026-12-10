import { createFileRoute, redirect } from '@tanstack/react-router'
import * as z from 'zod'

const mcpSettingsSearchSchema = z.object({
  autoEnable: z.literal('true').optional()
})

export const Route = createFileRoute('/settings/mcp/settings/$serverId')({
  validateSearch: (search) => mcpSettingsSearchSchema.parse(search),
  beforeLoad: () => {
    throw redirect({ to: '/settings/provider', replace: true })
  },
  component: () => null
})
