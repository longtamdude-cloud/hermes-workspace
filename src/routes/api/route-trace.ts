import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { isAuthenticated } from '../../server/auth-middleware'
import { buildGatewayRouteTrace } from '../../server/brain-route-trace'
import { ensureGatewayProbed, getChatMode } from '../../server/gateway-capabilities'

export const Route = createFileRoute('/api/route-trace')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!isAuthenticated(request)) {
          return json({ error: 'Unauthorized' }, { status: 401 })
        }

        const url = new URL(request.url)
        const sessionId = url.searchParams.get('session_id') || 'main'
        const messageId = url.searchParams.get('message_id')
        const capabilities = await ensureGatewayProbed()

        return Response.json(
          buildGatewayRouteTrace({
            sessionId,
            messageId,
            routeType: getChatMode(),
            capabilities,
          }),
        )
      },
    },
  },
})
