export type BrainRouteTraceStatus = 'LIVE' | 'ROUTE_NOT_EXPOSED'

export type BrainRouteTrace = {
  gateway: string
  selected_brain: string
  route_type: string
  skill_bundle: string
  risk: string
  route_reason: string
  confidence: number | null
  source: string
  status: BrainRouteTraceStatus
  worker_lane: string | null
  message_id: string | null
  session_id: string
  timestamp: string
  model_bypassed?: boolean
}

type TraceInput = {
  sessionId: string
  messageId?: string | null
  routeType?: string
  routeReason?: string
}

function normalizeSessionId(value: string): string {
  const trimmed = value.trim()
  return trimmed || 'main'
}

export function buildGatewayRouteTrace(input: TraceInput): BrainRouteTrace {
  return {
    gateway: 'hermes-agent',
    selected_brain: 'unknown',
    route_type: input.routeType || 'gateway',
    skill_bundle: 'unknown',
    risk: 'UNKNOWN',
    route_reason:
      input.routeReason ||
      'Hermes gateway accepted the request, but downstream brain route metadata is not exposed by the current API.',
    confidence: null,
    source: 'not_exposed',
    status: 'ROUTE_NOT_EXPOSED',
    worker_lane: 'codex_worker_if_routed',
    message_id: input.messageId || null,
    session_id: normalizeSessionId(input.sessionId),
    timestamp: new Date().toISOString(),
  }
}

export function buildDeterministicClockRouteTrace(input: TraceInput): BrainRouteTrace {
  return {
    gateway: 'hermes-agent',
    selected_brain: 'deterministic_clock',
    route_type: 'deterministic',
    skill_bundle: 'datetime_truth_guard',
    risk: 'GREEN',
    route_reason:
      'Date/time questions bypass model reasoning and use the Asia/Bangkok deterministic clock.',
    confidence: 1,
    source: 'deterministic_clock',
    status: 'LIVE',
    worker_lane: null,
    message_id: input.messageId || null,
    session_id: normalizeSessionId(input.sessionId),
    timestamp: new Date().toISOString(),
    model_bypassed: true,
  }
}
