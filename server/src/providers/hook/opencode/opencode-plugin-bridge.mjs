/**
 * OpenCode → Pixel Agents plugin bridge.
 *
 * Load this file as an OpenCode plugin via opencode.json:
 *   { "plugins": ["./path/to/opencode-plugin-bridge.mjs"] }
 *
 * It listens for OpenCode session/tool/permission events and forwards them
 * to the Pixel Agents HTTP server at POST /api/hooks/opencode.
 *
 * Server discovery: reads ~/.pixel-agents/server.json for port + token.
 * Falls back to PIXEL_AGENTS_PORT / PIXEL_AGENTS_TOKEN env vars.
 */

import { existsSync, readFileSync } from 'fs';
import { request as httpRequest } from 'http';
import { homedir } from 'os';
import { dirname, join } from 'path';

const SERVER_JSON_PATH = join(homedir(), '.pixel-agents', 'server.json');

// Silently skip if server.json not found — Pixel Agents may not be running.
let _serverUrl = '';
let _authToken = '';

function initServerConfig() {
  if (_serverUrl) return true;

  if (process.env.PIXEL_AGENTS_PORT && process.env.PIXEL_AGENTS_TOKEN) {
    _serverUrl = `http://127.0.0.1:${process.env.PIXEL_AGENTS_PORT}`;
    _authToken = process.env.PIXEL_AGENTS_TOKEN;
    return true;
  }

  try {
    if (existsSync(SERVER_JSON_PATH)) {
      const cfg = JSON.parse(readFileSync(SERVER_JSON_PATH, 'utf-8'));
      _serverUrl = `http://127.0.0.1:${cfg.port}`;
      _authToken = cfg.token || '';
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

function postEvent(eventName, sessionId, properties) {
  if (!initServerConfig()) return;

  const body = JSON.stringify({
    hook_event_name: eventName,
    session_id: sessionId,
    properties,
  });

  try {
    const url = new URL('/api/hooks/opencode', _serverUrl);
    const req = httpRequest(
      url,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
          ...(_authToken ? { Authorization: `Bearer ${_authToken}` } : {}),
        },
        timeout: 2000,
      },
      (res) => {
        res.resume();
      },
    );
    req.on('error', () => {});
    req.on('timeout', () => {
      req.destroy();
    });
    req.end(body);
  } catch {
    // ignore
  }
}

/**
 * OpenCode plugin entry point.
 * Receives `ctx` with workspace + plugin config.
 * Returns event handlers.
 */
export default function opencodePixelAgentsPlugin(ctx) {
  return {
    event: async ({ event, directory }) => {
      const e = event;
      let sessionId = '';
      if (e.properties && typeof e.properties === 'object') {
        sessionId =
          e.properties.sessionID || (e.properties.info && e.properties.info.id) || directory || '';
      }
      postEvent(e.type, sessionId, e.properties || {});
    },

    'tool.execute.before': async (input, output) => {
      postEvent('tool.execute.before', input.sessionID, {
        sessionID: input.sessionID,
        callID: input.callID,
        tool: input.tool,
        args: output.args || {},
      });
    },

    'tool.execute.after': async (input, output) => {
      postEvent('tool.execute.after', input.sessionID, {
        sessionID: input.sessionID,
        callID: input.callID,
        tool: input.tool,
        args: input.args,
        title: output.title,
        output: output.output,
        metadata: output.metadata,
      });
    },
  };
}
