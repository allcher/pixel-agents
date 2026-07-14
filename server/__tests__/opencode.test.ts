import { describe, expect, it } from 'vitest';

import { opencodeProvider } from '../src/providers/hook/opencode/opencodeProvider.js';

describe('opencodeProvider', () => {
  describe('identity', () => {
    it('has kind "hook"', () => {
      expect(opencodeProvider.kind).toBe('hook');
    });
    it('has id "opencode"', () => {
      expect(opencodeProvider.id).toBe('opencode');
    });
    it('has a displayName', () => {
      expect(opencodeProvider.displayName).toBe('OpenCode');
    });
    it('has protocolVersion 1', () => {
      expect(opencodeProvider.protocolVersion).toBe(1);
    });
    it('has reading tools for read/search/fetch', () => {
      for (const tool of ['Read', 'Grep', 'Glob', 'read', 'grep', 'glob', 'webfetch']) {
        expect(opencodeProvider.readingTools.has(tool)).toBe(true);
      }
      expect(opencodeProvider.readingTools.has('edit')).toBe(false);
    });
    it('has no subagentToolNames (MVP)', () => {
      expect(opencodeProvider.subagentToolNames.size).toBe(0);
    });
    it('has no team provider (MVP)', () => {
      expect(opencodeProvider.team).toBeUndefined();
    });
  });

  describe('normalizeHookEvent', () => {
    it('returns null when hook_event_name is missing', () => {
      expect(opencodeProvider.normalizeHookEvent({ session_id: 'x' })).toBeNull();
    });
    it('returns null when session_id is missing', () => {
      expect(
        opencodeProvider.normalizeHookEvent({ hook_event_name: 'session.created' }),
      ).toBeNull();
    });
    it('returns null for unknown event names', () => {
      expect(
        opencodeProvider.normalizeHookEvent({
          hook_event_name: 'something.strange',
          session_id: 'sess-1',
        }),
      ).toBeNull();
    });

    it('normalizes session.created to sessionStart', () => {
      const result = opencodeProvider.normalizeHookEvent({
        hook_event_name: 'session.created',
        session_id: 'sess-1',
        properties: { info: { id: 'sess-1', title: 'Test', directory: '/workspace' } },
      });
      expect(result?.sessionId).toBe('sess-1');
      expect(result?.event.kind).toBe('sessionStart');
    });

    it('session.created set source=fork when parentID present', () => {
      const result = opencodeProvider.normalizeHookEvent({
        hook_event_name: 'session.created',
        session_id: 'sess-2',
        properties: {
          info: { id: 'sess-2', title: 'Forked', parentID: 'sess-1', directory: '/w' },
        },
      });
      if (result?.event.kind === 'sessionStart') {
        expect(result.event.source).toBe('fork');
      } else {
        expect.fail('expected sessionStart');
      }
    });

    it('normalizes session.deleted to sessionEnd', () => {
      const result = opencodeProvider.normalizeHookEvent({
        hook_event_name: 'session.deleted',
        session_id: 'sess-1',
        properties: { info: { id: 'sess-1', title: 'Test' } },
      });
      expect(result?.event.kind).toBe('sessionEnd');
      if (result?.event.kind === 'sessionEnd') {
        expect(result.event.reason).toBe('exit');
      }
    });

    it('normalizes session.status idle to turnEnd', () => {
      const result = opencodeProvider.normalizeHookEvent({
        hook_event_name: 'session.status',
        session_id: 'sess-1',
        properties: { sessionID: 'sess-1', status: { type: 'idle' } },
      });
      expect(result?.event.kind).toBe('turnEnd');
      if (result?.event.kind === 'turnEnd') {
        expect(result.event.awaitingInput).toBe(false);
      }
    });

    it('ignores session.status busy', () => {
      const result = opencodeProvider.normalizeHookEvent({
        hook_event_name: 'session.status',
        session_id: 'sess-1',
        properties: { sessionID: 'sess-1', status: { type: 'busy' } },
      });
      expect(result).toBeNull();
    });

    it('normalizes session.idle to turnEnd with awaitingInput', () => {
      const result = opencodeProvider.normalizeHookEvent({
        hook_event_name: 'session.idle',
        session_id: 'sess-1',
        properties: { sessionID: 'sess-1' },
      });
      expect(result?.event.kind).toBe('turnEnd');
      if (result?.event.kind === 'turnEnd') {
        expect(result.event.awaitingInput).toBe(true);
      }
    });

    it('normalizes session.error to turnEnd (NOT sessionEnd)', () => {
      const result = opencodeProvider.normalizeHookEvent({
        hook_event_name: 'session.error',
        session_id: 'sess-1',
        properties: { sessionID: 'sess-1', error: { name: 'APIError', message: 'rate limit' } },
      });
      expect(result?.event.kind).toBe('turnEnd');
    });

    it('normalizes tool.execute.before to toolStart', () => {
      const result = opencodeProvider.normalizeHookEvent({
        hook_event_name: 'tool.execute.before',
        session_id: 'sess-1',
        properties: {
          sessionID: 'sess-1',
          callID: 'call-1',
          tool: 'Read',
          args: { file_path: '/foo.ts' },
        },
      });
      expect(result?.sessionId).toBe('sess-1');
      expect(result?.event.kind).toBe('toolStart');
      if (result?.event.kind === 'toolStart') {
        expect(result.event.toolName).toBe('Read');
        expect(result.event.input).toEqual({ file_path: '/foo.ts' });
      }
    });

    it('normalizes tool.execute.after to toolEnd', () => {
      const result = opencodeProvider.normalizeHookEvent({
        hook_event_name: 'tool.execute.after',
        session_id: 'sess-1',
        properties: { sessionID: 'sess-1', callID: 'call-1', tool: 'Read', args: {} },
      });
      expect(result?.event.kind).toBe('toolEnd');
    });

    it('normalizes permission.updated to permissionRequest', () => {
      const result = opencodeProvider.normalizeHookEvent({
        hook_event_name: 'permission.updated',
        session_id: 'sess-1',
        properties: { id: 'perm-1', type: 'bash', sessionID: 'sess-1', title: 'Run command' },
      });
      expect(result?.event.kind).toBe('permissionRequest');
    });

    it('ignores irrelevant event types (command.executed, file.edited, etc.)', () => {
      for (const ev of ['command.executed', 'file.edited', 'todo.updated', 'message.updated']) {
        expect(
          opencodeProvider.normalizeHookEvent({
            hook_event_name: ev,
            session_id: 'sess-1',
            properties: {},
          }),
        ).toBeNull();
      }
    });
  });

  describe('formatToolStatus', () => {
    it('formats Read with file_path', () => {
      expect(opencodeProvider.formatToolStatus('Read', { file_path: '/a/b.ts' })).toBe(
        'Reading b.ts',
      );
    });
    it('formats lowercase read with file', () => {
      expect(opencodeProvider.formatToolStatus('read', { file: '/a/b.ts' })).toBe('Reading b.ts');
    });
    it('formats Edit with file_path', () => {
      expect(opencodeProvider.formatToolStatus('Edit', { file_path: '/a/b.ts' })).toBe(
        'Editing b.ts',
      );
    });
    it('formats Write with file_path', () => {
      expect(opencodeProvider.formatToolStatus('Write', { file_path: '/a/b.ts' })).toBe(
        'Writing b.ts',
      );
    });
    it('formats Bash with command', () => {
      const status = opencodeProvider.formatToolStatus('Bash', { command: 'npm test' });
      expect(status).toBe('Running: npm test');
    });
    it('formats shell with cmd', () => {
      const status = opencodeProvider.formatToolStatus('shell', { cmd: 'ls -la' });
      expect(status).toBe('Running: ls -la');
    });
    it('formats Grep', () => {
      expect(opencodeProvider.formatToolStatus('Grep', {})).toBe('Searching code');
    });
    it('formats Glob', () => {
      expect(opencodeProvider.formatToolStatus('Glob', {})).toBe('Searching files');
    });
    it('formats WebFetch', () => {
      expect(opencodeProvider.formatToolStatus('WebFetch', {})).toBe('Fetching web content');
    });
    it('formats WebSearch', () => {
      expect(opencodeProvider.formatToolStatus('WebSearch', {})).toBe('Searching the web');
    });
    it('formats Task with description', () => {
      expect(opencodeProvider.formatToolStatus('Task', { description: 'Refactor' })).toBe(
        'Subtask: Refactor',
      );
    });
    it('falls back to "Using X" for unknown tools', () => {
      expect(opencodeProvider.formatToolStatus('FancyTool', {})).toBe('Using FancyTool');
    });
    it('handles providerId/toolCategory names by falling back to category', () => {
      expect(opencodeProvider.formatToolStatus('pixel_agents/read', { file_path: '/x.ts' })).toBe(
        'Reading x.ts',
      );
    });
    it('handles undefined input', () => {
      expect(opencodeProvider.formatToolStatus('Read', undefined)).toBe('Reading ');
    });
  });
});
