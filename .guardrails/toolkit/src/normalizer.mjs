const SHELL_TOOLS = new Set([
  'run_command',
  'bash',
  'sh',
  'powershell',
  'pwsh',
  'cmd',
  'exec',
  'terminal',
  'cursor_shell'
]);

const WRITE_TOOLS = new Set([
  'write_file',
  'edit_file',
  'multi_edit',
  'replace_file_content',
  'multi_replace_file_content',
  'write_to_file',
  'create_file',
  'delete_file',
  'edit',
  'write'
]);

const READ_TOOLS = new Set([
  'read_file',
  'view_file',
  'list_dir',
  'find_by_name',
  'grep_search',
  'read',
  'glob',
  'grep'
]);

const PATH_KEYS = ['Path', 'path', 'file_path', 'filePath', 'TargetFile', 'TargetPath', 'file', 'DirectoryPath', 'SearchPath'];
const COMMAND_KEYS = ['CommandLine', 'command', 'cmd', 'script'];
const CONTENT_KEYS = ['Content', 'content', 'Replacement', 'ReplacementContent', 'CodeContent', 'new_string'];

function extractPaths(args) {
  const paths = [];
  for (const key of PATH_KEYS) {
    if (typeof args[key] === 'string' && args[key].length > 0) {
      paths.push(args[key]);
    }
  }
  if (Array.isArray(args.paths)) {
    for (const p of args.paths) {
      if (typeof p === 'string' && p.length > 0) paths.push(p);
    }
  }
  return paths;
}

function extractContents(args) {
  const texts = [];
  for (const key of CONTENT_KEYS) {
    if (typeof args[key] === 'string' && args[key].length > 0) {
      texts.push(args[key]);
    }
  }
  if (Array.isArray(args.ReplacementChunks)) {
    for (const chunk of args.ReplacementChunks) {
      if (chunk && typeof chunk.ReplacementContent === 'string') {
        texts.push(chunk.ReplacementContent);
      }
    }
  }
  return texts;
}

/**
 * Normalizes Antigravity (`toolCall`) or generic (`tool_name`/`tool_input`) hook payloads.
 * Never resolves projectRoot from the guardrails toolkit directory.
 * @param {unknown} payload
 */
export function normalizePayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, error: 'Payload must be a JSON object' };
  }

  let format = null;
  let toolName = null;
  let args = null;
  let conversationId = null;

  if (payload.toolCall && typeof payload.toolCall === 'object') {
    format = 'antigravity';
    toolName = payload.toolCall.name;
    args = payload.toolCall.args ?? {};
    conversationId = payload.conversationId ?? null;
  } else if (typeof payload.tool_name === 'string') {
    format = 'generic';
    toolName = payload.tool_name;
    args = payload.tool_input ?? {};
    conversationId = payload.session_id ?? payload.conversationId ?? null;
  } else if (typeof payload.command === 'string') {
    format = 'cursor';
    toolName = 'cursor_shell';
    args = { command: payload.command };
    conversationId = payload.conversation_id ?? null;
  } else {
    return { ok: false, error: 'Unrecognised hook payload shape' };
  }

  if (typeof toolName !== 'string' || toolName.trim().length === 0) {
    return { ok: false, error: 'Missing tool name in payload' };
  }
  if (!args || typeof args !== 'object' || Array.isArray(args)) {
    return { ok: false, error: 'Tool args must be an object' };
  }

  const normalizedTool = toolName.trim().toLowerCase();
  const projectRoot =
    Array.isArray(payload.workspacePaths) && typeof payload.workspacePaths[0] === 'string' && payload.workspacePaths[0].trim()
      ? payload.workspacePaths[0].trim()
      : typeof payload.cwd === 'string' && payload.cwd.trim()
        ? payload.cwd.trim()
        : null;

  const cwd = typeof payload.cwd === 'string' && payload.cwd.trim() ? payload.cwd.trim() : projectRoot;

  let category = 'unknown';
  if (SHELL_TOOLS.has(normalizedTool)) category = 'shell';
  else if (WRITE_TOOLS.has(normalizedTool)) category = 'write';
  else if (READ_TOOLS.has(normalizedTool)) category = 'read';

  let command = '';
  if (category === 'shell') {
    for (const key of COMMAND_KEYS) {
      if (typeof args[key] === 'string') {
        command = args[key];
        break;
      }
    }
  }

  const paths = extractPaths(args);
  const contents = extractContents(args);
  const unknownArgsShape =
    (category === 'write' && paths.length === 0) ||
    (category === 'shell' && command.trim().length === 0);

  return {
    ok: true,
    format,
    toolName: normalizedTool,
    rawToolName: toolName,
    category,
    command,
    paths,
    contents,
    rawArgs: args,
    unknownArgsShape,
    projectRoot,
    cwd,
    conversationId
  };
}
