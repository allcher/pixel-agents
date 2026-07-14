import { describe, expect, it } from 'vitest';

import {
  parseOpenCodePayload,
  routeOpenCodeEvent,
} from '../src/providers/hook/opencode/opencodeEventRouter.js';

describe('routeOpenCodeEvent', () => {
  it('routes session.created to sessionStart', () => {
    const result = routeOpenCodeEvent('session.created', {
      info: { id: 's1', title: 'T', directory: '/w' },
    });
    expect(result).not.toBeNull();
    if (result?.kind === 'sessionStart') {
      expect(result.source).toBe('new');
      expect(result.cwd).toBe('/w');
    } else {
      expect.fail('expected sessionStart');
    }
  });

  it('routes session.created with parentID to sessionStart source=fork', () => {
    const result = routeOpenCodeEvent('session.created', {
      info: { id: 's2', parentID: 's1', directory: '/w' },
    });
    if (result?.kind === 'sessionStart') {
      expect(result.source).toBe('fork');
    } else {
      expect.fail('expected sessionStart');
    }
  });

  it('routes session.deleted to sessionEnd', () => {
    const result = routeOpenCodeEvent('session.deleted', { info: { id: 's1' } });
    expect(result?.kind).toBe('sessionEnd');
    if (result?.kind === 'sessionEnd') {
      expect(result.reason).toBe('exit');
    }
  });

  it('routes session.status idle to turnEnd', () => {
    const result = routeOpenCodeEvent('session.status', {
      sessionID: 's1',
      status: { type: 'idle' },
    });
    expect(result?.kind).toBe('turnEnd');
    if (result?.kind === 'turnEnd') {
      expect(result.awaitingInput).toBe(false);
    }
  });

  it('ignores session.status busy', () => {
    const result = routeOpenCodeEvent('session.status', {
      sessionID: 's1',
      status: { type: 'busy' },
    });
    expect(result).toBeNull();
  });

  it('routes session.idle to turnEnd awaitingInput', () => {
    const result = routeOpenCodeEvent('session.idle', { sessionID: 's1' });
    expect(result?.kind).toBe('turnEnd');
    if (result?.kind === 'turnEnd') {
      expect(result.awaitingInput).toBe(true);
    }
  });

  it('routes session.error to turnEnd (NOT sessionEnd)', () => {
    const result = routeOpenCodeEvent('session.error', {
      sessionID: 's1',
      error: { name: 'APIError' },
    });
    expect(result?.kind).toBe('turnEnd');
  });

  it('routes tool.execute.before to toolStart', () => {
    const result = routeOpenCodeEvent('tool.execute.before', {
      sessionID: 's1',
      callID: 'c1',
      tool: 'Bash',
      args: { command: 'echo hi' },
    });
    expect(result?.kind).toBe('toolStart');
    if (result?.kind === 'toolStart') {
      expect(result.toolName).toBe('Bash');
      expect(result.input).toEqual({ command: 'echo hi' });
    }
  });

  it('routes tool.execute.after to toolEnd', () => {
    const result = routeOpenCodeEvent('tool.execute.after', {
      sessionID: 's1',
      callID: 'c1',
      tool: 'Bash',
      args: { command: 'echo hi' },
    });
    expect(result?.kind).toBe('toolEnd');
  });

  it('routes permission.updated to permissionRequest', () => {
    const result = routeOpenCodeEvent('permission.updated', {
      id: 'p1',
      type: 'edit',
      sessionID: 's1',
    });
    expect(result?.kind).toBe('permissionRequest');
  });

  it('returns null for unknown events', () => {
    expect(routeOpenCodeEvent('something.unknown', {})).toBeNull();
  });

  it('returns null for command.executed', () => {
    expect(routeOpenCodeEvent('command.executed', { name: 'test', sessionID: 's1' })).toBeNull();
  });

  it('returns null for file.edited', () => {
    expect(routeOpenCodeEvent('file.edited', { file: '/a.ts' })).toBeNull();
  });
});

describe('parseOpenCodePayload', () => {
  it('parses a valid OpenCode hook payload', () => {
    const result = parseOpenCodePayload({
      hook_event_name: 'session.created',
      session_id: 'sess-1',
      properties: { info: { id: 'sess-1', title: 'Test', directory: '/w' } },
    });
    expect(result?.sessionId).toBe('sess-1');
    expect(result?.event.kind).toBe('sessionStart');
  });

  it('returns null when hook_event_name is missing', () => {
    expect(parseOpenCodePayload({ session_id: 'sess-1' })).toBeNull();
  });

  it('returns null when session_id is missing', () => {
    expect(parseOpenCodePayload({ hook_event_name: 'session.created' })).toBeNull();
  });

  it('returns null for an unknown event', () => {
    expect(
      parseOpenCodePayload({
        hook_event_name: 'something.weird',
        session_id: 'sess-1',
        properties: {},
      }),
    ).toBeNull();
  });

  it('handles missing properties gracefully', () => {
    const result = parseOpenCodePayload({
      hook_event_name: 'session.deleted',
      session_id: 'sess-1',
    });
    expect(result?.event.kind).toBe('sessionEnd');
  });
});
