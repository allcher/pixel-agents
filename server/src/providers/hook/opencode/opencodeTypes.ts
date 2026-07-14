/**
 * OpenCode event type definitions.
 * Mirrors the subset of @opencode-ai/sdk Event types needed by Pixel Agents.
 */

export type OpenCodeSessionStatus =
  | { type: 'idle' }
  | { type: 'retry'; attempt: number; message: string; next: number }
  | { type: 'busy' };

export interface OpenCodeSession {
  id: string;
  projectID: string;
  directory: string;
  parentID?: string;
  title: string;
  version: string;
  time: { created: number; updated: number; compacting?: number };
}

export interface OpenCodePermission {
  id: string;
  type: string;
  pattern?: string | string[];
  sessionID: string;
  messageID: string;
  callID?: string;
  title: string;
  metadata: Record<string, unknown>;
  time: { created: number };
}

export type OpenCodeFileDiff = {
  file: string;
  before: string;
  after: string;
  additions: number;
  deletions: number;
};

export type OpenCodeSessionEvent =
  | { type: 'session.created'; properties: { info: OpenCodeSession } }
  | { type: 'session.updated'; properties: { info: OpenCodeSession } }
  | { type: 'session.deleted'; properties: { info: OpenCodeSession } }
  | { type: 'session.status'; properties: { sessionID: string; status: OpenCodeSessionStatus } }
  | { type: 'session.idle'; properties: { sessionID: string } }
  | { type: 'session.error'; properties: { sessionID?: string; error?: Record<string, unknown> } }
  | { type: 'session.diff'; properties: { sessionID: string; diff: OpenCodeFileDiff[] } };

export type OpenCodeToolEvent =
  | {
      type: 'tool.execute.before';
      properties: {
        sessionID: string;
        callID: string;
        tool: string;
        args: Record<string, unknown>;
      };
    }
  | {
      type: 'tool.execute.after';
      properties: {
        sessionID: string;
        callID: string;
        tool: string;
        args: Record<string, unknown>;
        title?: string;
        output?: string;
        metadata?: Record<string, unknown>;
      };
    };

export type OpenCodePermissionEvent =
  | { type: 'permission.updated'; properties: OpenCodePermission }
  | {
      type: 'permission.replied';
      properties: { sessionID: string; permissionID: string; response: string };
    };

export type OpenCodeGenericEvent =
  | {
      type: 'command.executed';
      properties: { name: string; sessionID: string; arguments: string; messageID: string };
    }
  | { type: 'file.edited'; properties: { file: string } }
  | { type: 'todo.updated'; properties: { sessionID: string; todos: unknown[] } }
  | { type: 'message.updated'; properties: { info: unknown } }
  | { type: 'message.removed'; properties: { sessionID: string; messageID: string } }
  | { type: 'message.part.updated'; properties: { part: unknown; delta?: string } }
  | {
      type: 'message.part.removed';
      properties: { sessionID: string; messageID: string; partID: string };
    };

export type OpenCodeEvent =
  | OpenCodeSessionEvent
  | OpenCodeToolEvent
  | OpenCodePermissionEvent
  | OpenCodeGenericEvent;

export interface OpenCodeHookPayload {
  hook_event_name: string;
  session_id: string;
  properties: Record<string, unknown>;
  oc_event: OpenCodeEvent;
}

export type OpenCodeProviderKind = 'opencode';
