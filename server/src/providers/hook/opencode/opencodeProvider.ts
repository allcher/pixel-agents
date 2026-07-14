import * as path from 'path';

import type { HookProvider } from '../../../../../core/src/provider.js';
import {
  BASH_COMMAND_DISPLAY_MAX_LENGTH,
  TASK_DESCRIPTION_DISPLAY_MAX_LENGTH,
} from '../../../constants.js';
import { OPENCODE_TERMINAL_NAME_PREFIX } from './opencodeConstants.js';
import { parseOpenCodePayload } from './opencodeEventRouter.js';

/**
 * Format an OpenCode tool name + input into a human-readable status string
 * for the Pixel Agents office display.
 *
 * OpenCode tools are identified by `providerId/toolCategory` first.
 * Falls back to string-based matching for unknown providers.
 */
export function formatToolStatus(toolName: string, input?: unknown): string {
  const inp = (input ?? {}) as Record<string, unknown>;
  const base = (p: unknown) => (typeof p === 'string' ? path.basename(p) : '');

  // Prefer providerId/toolCategory routing
  const toolLower = toolName.toLowerCase();

  // File read tools
  if (toolLower === 'read' || toolLower === 'readfile') {
    const fp = inp.file_path ?? inp.path ?? inp.file;
    return `Reading ${base(fp)}`;
  }

  // File edit/write tools
  if (toolLower === 'edit' || toolLower === 'editfile') {
    const fp = inp.file_path ?? inp.path ?? inp.file;
    return `Editing ${base(fp)}`;
  }
  if (toolLower === 'write' || toolLower === 'writefile') {
    const fp = inp.file_path ?? inp.path ?? inp.file;
    return `Writing ${base(fp)}`;
  }

  // Bash / shell command
  if (toolLower === 'bash' || toolLower === 'shell' || toolLower === 'command') {
    const cmd = (inp.command as string) || (inp.cmd as string) || '';
    const truncated =
      cmd.length > BASH_COMMAND_DISPLAY_MAX_LENGTH
        ? cmd.slice(0, BASH_COMMAND_DISPLAY_MAX_LENGTH) + '\u2026'
        : cmd;
    return truncated ? `Running: ${truncated}` : 'Running command';
  }

  // Search tools
  if (toolLower === 'grep' || toolLower === 'search') return 'Searching code';
  if (toolLower === 'glob' || toolLower === 'findfile') return 'Searching files';

  // Web tools
  if (toolLower === 'webfetch' || toolLower === 'fetch') return 'Fetching web content';
  if (toolLower === 'websearch') return 'Searching the web';

  // Task / subtask tools
  if (toolLower === 'task' || toolLower === 'subtask' || toolLower === 'agent') {
    const desc = typeof inp.description === 'string' ? inp.description : '';
    return desc
      ? `Subtask: ${desc.length > TASK_DESCRIPTION_DISPLAY_MAX_LENGTH ? desc.slice(0, TASK_DESCRIPTION_DISPLAY_MAX_LENGTH) + '\u2026' : desc}`
      : 'Running subtask';
  }

  // Fallback: try to extract a meaningful label from providerId prefixed names
  // e.g. "pixel_agents/read" -> "Reading"
  if (toolName.includes('/')) {
    const cat = toolName.split('/').pop() ?? toolName;
    return formatToolStatus(cat, input);
  }

  return `Using ${toolName}`;
}

// ── normalizeHookEvent ──

function normalizeHookEvent(
  raw: Record<string, unknown>,
): { sessionId: string; event: import('../../../../../core/src/provider.js').AgentEvent } | null {
  return parseOpenCodePayload(raw);
}

// ── Installer stubs (MVP: no CLI-side installation) ──

function installHooks(_serverUrl: string, _authToken: string): Promise<void> {
  return Promise.resolve();
}

function uninstallHooks(): Promise<void> {
  return Promise.resolve();
}

function areHooksInstalled(): Promise<boolean> {
  return Promise.resolve(false);
}

// ── The provider ──

export const opencodeProvider: HookProvider = {
  kind: 'hook',
  id: 'opencode',
  displayName: 'OpenCode',
  protocolVersion: 1,

  normalizeHookEvent,

  installHooks,
  uninstallHooks,
  areHooksInstalled,

  formatToolStatus,

  // For MVP: Task/Agent aren't OpenCode-native tools, so no permission exempt
  permissionExemptTools: new Set<string>(),
  subagentToolNames: new Set<string>(),
  readingTools: new Set([
    'Read',
    'ReadFile',
    'Grep',
    'Glob',
    'FindFile',
    'WebFetch',
    'Fetch',
    'WebSearch',
    'read',
    'readfile',
    'grep',
    'glob',
    'findfile',
    'webfetch',
    'fetch',
    'websearch',
  ]),
  terminalNamePrefix: OPENCODE_TERMINAL_NAME_PREFIX,
};
