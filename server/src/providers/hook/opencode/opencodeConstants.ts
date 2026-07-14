export const OPENCODE_TERMINAL_NAME_PREFIX = 'OpenCode';

export const OPENCODE_HOOK_EVENTS = [
  'session.created',
  'session.updated',
  'session.deleted',
  'session.status',
  'session.idle',
  'session.error',
  'session.diff',
  'tool.execute.before',
  'tool.execute.after',
  'permission.updated',
  'permission.replied',
  'command.executed',
  'file.edited',
  'todo.updated',
  'message.updated',
  'message.removed',
  'message.part.updated',
  'message.part.removed',
] as const;

export const BASH_COMMAND_DISPLAY_MAX_LENGTH = 80;
export const TASK_DESCRIPTION_DISPLAY_MAX_LENGTH = 60;
