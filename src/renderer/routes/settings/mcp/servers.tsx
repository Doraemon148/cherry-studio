import { createFileRoute, redirect } from '@tanstack/react-router'
import * as z from 'zod'

const mcpServersSearchSchema = z.object({
  protocolInstallRequestId: z.uuid().optional()
})

export const Route = createFileRoute('/settings/mcp/servers')({
  validateSearch: (search) => mcpServersSearchSchema.parse(search),
  beforeLoad: () => {
    throw redirect({ to: '/settings/provider', replace: true })
  },
  component: () => null
})
