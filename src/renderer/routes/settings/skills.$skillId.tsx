import { createFileRoute, redirect } from '@tanstack/react-router'
import * as z from 'zod'

const skillDetailsSearchSchema = z.object({
  scope: z.enum(['all', 'system', 'builtin']).optional()
})

export const Route = createFileRoute('/settings/skills/$skillId')({
  validateSearch: (search: Record<string, unknown>) => {
    const parsed = skillDetailsSearchSchema.safeParse(search)
    return parsed.success ? parsed.data : { scope: 'all' as const }
  },
  beforeLoad: () => {
    throw redirect({ to: '/settings/provider', replace: true })
  },
  component: () => null
})
