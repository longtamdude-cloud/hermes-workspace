import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import YAML from 'yaml'
import type { GatewayCapabilities } from './gateway-capabilities'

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
  provider?: string
  cost_status?: string
  proof?: string
  dashboard_available?: boolean
  gateway_health?: boolean
  chat_ready?: boolean
}

type TraceInput = {
  sessionId: string
  messageId?: string | null
  routeType?: string
  routeReason?: string
  capabilities?: GatewayCapabilities
}

function normalizeSessionId(value: string): string {
  const trimmed = value.trim()
  return trimmed || 'main'
}

const CONFIG_PATH = path.join(
  process.env.HERMES_HOME ?? process.env.CLAUDE_HOME ?? path.join(os.homedir(), '.hermes'),
  'config.yaml',
)

type ActiveRouteConfig = {
  selectedBrain: string
  provider: string
  source: 'config_active_model' | 'not_configured'
}

function readString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function inferProviderFromModel(modelId: string): string {
  if (!modelId) return ''
  if (modelId.includes('/')) return modelId.split('/')[0] || ''
  if (modelId.toLowerCase().includes('grok')) return 'xai'
  if (modelId.toLowerCase().includes('qwen')) return 'qwen'
  if (modelId.toLowerCase().includes('claude')) return 'anthropic'
  if (modelId.toLowerCase().includes('gpt')) return 'openai'
  if (modelId.toLowerCase().includes('kimi')) return 'kimi'
  return ''
}

function readActiveRouteConfig(): ActiveRouteConfig {
  try {
    const raw = fs.readFileSync(CONFIG_PATH, 'utf-8')
    const config = (YAML.parse(raw) as Record<string, unknown>) || {}
    const modelField = config.model
    let selectedBrain = ''
    let provider = readString(config.provider)

    if (typeof modelField === 'string') {
      selectedBrain = modelField.trim()
    } else if (modelField && typeof modelField === 'object') {
      const modelObj = modelField as Record<string, unknown>
      selectedBrain =
        readString(modelObj.default) ||
        readString(modelObj.id) ||
        readString(modelObj.model) ||
        ''
      provider = readString(modelObj.provider) || provider
    }

    if (!provider) provider = inferProviderFromModel(selectedBrain)
    if (selectedBrain) {
      return {
        selectedBrain,
        provider: provider || 'unknown',
        source: 'config_active_model',
      }
    }
  } catch {
    // Missing or unreadable config is allowed; route trace falls back to live capability evidence.
  }

  return {
    selectedBrain: '',
    provider: '',
    source: 'not_configured',
  }
}

export function buildGatewayRouteTrace(input: TraceInput): BrainRouteTrace {
  const caps = input.capabilities
  const config = readActiveRouteConfig()
  const chatReady = Boolean(caps?.chatCompletions)
  const gatewayHealthy = Boolean(caps?.health)
  const dashboardAvailable = Boolean(caps?.dashboard.available)
  const liveGateway = chatReady || gatewayHealthy

  if (liveGateway || config.selectedBrain) {
    const selectedBrain = config.selectedBrain || 'hermes-agent'
    const provider =
      config.provider ||
      inferProviderFromModel(selectedBrain) ||
      (selectedBrain === 'hermes-agent' ? 'hermes-agent' : 'unknown')
    const proofSource =
      config.source === 'config_active_model'
        ? 'config_active_model+gateway_capabilities'
        : 'gateway_capabilities'

    return {
      gateway: 'hermes-agent',
      selected_brain: selectedBrain,
      provider,
      route_type: input.routeType || 'gateway',
      skill_bundle: input.routeType === 'portable' ? 'portable_chat' : 'gateway_chat',
      risk: liveGateway ? 'LOW' : 'UNKNOWN',
      route_reason:
        input.routeReason ||
        'Backend exposes the active Hermes gateway route from config/capability probes. This identifies the live gateway/model wrapper; downstream provider-level metadata is shown only when Hermes Agent exposes it.',
      confidence: liveGateway && config.selectedBrain ? 0.82 : liveGateway ? 0.7 : 0.45,
      source: proofSource,
      status: 'LIVE',
      worker_lane: 'codex_worker_if_routed',
      message_id: input.messageId || null,
      session_id: normalizeSessionId(input.sessionId),
      timestamp: new Date().toISOString(),
      cost_status: 'COST_SOURCE_UNVERIFIED',
      proof: 'backend_config_and_gateway_probe',
      dashboard_available: dashboardAvailable,
      gateway_health: gatewayHealthy,
      chat_ready: chatReady,
    }
  }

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
    cost_status: 'UNKNOWN',
    proof: 'not_exposed',
    dashboard_available: dashboardAvailable,
    gateway_health: gatewayHealthy,
    chat_ready: chatReady,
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
