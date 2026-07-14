import type { AgentEvent } from '../../../../../core/src/provider.js';

/**
 * Map an OpenCode Event type string to a Pixel Agents AgentEvent.
 * Returns null for events we should ignore.
 *
 * MVP scope:
 *   session.created     → sessionStart
 *   session.deleted     → sessionEnd
 *   session.status/idle → turnEnd (NOT sessionEnd)
 *   session.error       → turnEnd (error context, NOT sessionEnd)
 *   tool.execute.before → toolStart
 *   tool.execute.after  → toolEnd
 *   permission.updated  → permissionRequest
 *   other               → null (ignored)
 */
export function routeOpenCodeEvent(
  eventName: string,
  properties: Record<string, unknown>,
): AgentEvent | null {
  switch (eventName) {
    case 'session.created': {
      const info = properties.info as { title?: string; parentID?: string } | undefined;
      return {
        kind: 'sessionStart',
        source: info?.parentID ? 'fork' : 'new',
        cwd: (properties.info as { directory?: string } | undefined)?.directory ?? undefined,
      };
    }

    case 'session.deleted':
      return { kind: 'sessionEnd', reason: 'exit' };

    case 'session.status': {
      const status = properties.status as { type: string } | undefined;
      if (status?.type === 'idle') {
        return { kind: 'turnEnd', awaitingInput: false };
      }
      return null;
    }

    case 'session.idle':
      return { kind: 'turnEnd', awaitingInput: true };

    case 'session.error':
      return { kind: 'turnEnd', awaitingInput: true };

    case 'tool.execute.before': {
      const toolName = typeof properties.tool === 'string' ? properties.tool : 'unknown';
      return {
        kind: 'toolStart',
        toolId: `oc-${Date.now()}`,
        toolName,
        input: properties.args ?? {},
      };
    }

    case 'tool.execute.after':
      return { kind: 'toolEnd', toolId: 'current' };

    case 'permission.updated':
      return { kind: 'permissionRequest' };

    default:
      return null;
  }
}

/**
 * Parse a raw hook payload (from HTTP POST) into an AgentEvent.
 * The payload comes from the opencode-plugin-bridge which wraps
 * the native OpenCode Event in a HookEvent-compatible format.
 */
export function parseOpenCodePayload(
  raw: Record<string, unknown>,
): { sessionId: string; event: AgentEvent } | null {
  const eventName = raw.hook_event_name;
  const sessionId = raw.session_id;
  if (typeof eventName !== 'string' || typeof sessionId !== 'string') return null;

  const properties = (raw.properties as Record<string, unknown>) ?? {};
  const event = routeOpenCodeEvent(eventName, properties);
  if (!event) return null;

  return { sessionId, event };
}
