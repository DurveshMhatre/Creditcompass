import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { loadPolicy } from './policy.mjs';
import { generateAntigravityFiles } from './adapters/antigravity.mjs';
import { generateOpenCodeFiles } from './adapters/opencode.mjs';
import { generateClaudeCodeFiles } from './adapters/claude-code.mjs';
import { generateCursorFiles } from './adapters/cursor.mjs';
import { generateFreebuffFiles } from './adapters/freebuff.mjs';
import { generateGenericGitFiles } from './adapters/generic-git.mjs';
import { generateRulesOnlyFiles } from './adapters/rules-only.mjs';
import { loadRuleSources } from './rules-compiler.mjs';

export const GENERATED_BANNER = 'GENERATED - edit rules/ then run guard sync';

export function hashContent(content) {
  return crypto.createHash('sha256').update(content, 'utf8').digest('hex').slice(0, 16);
}

/**
 * Stamps a generated file with the GENERATED banner and content sha256 hash.
 * For .json files, sets a top-level `_generated` property.
 * For .js / .jsonc, prepends a `//` comment line.
 * For .md / .sh, prepends a `#` or HTML comment line.
 */
export function stampGenerated(relPath, body) {
  const hash = hashContent(body);
  const ext = path.posix.extname(relPath).toLowerCase();

  if (ext === '.json') {
    const obj = JSON.parse(body);
    const stamped = { _generated: `${GENERATED_BANNER} | sha256:${hash}`, ...obj };
    return JSON.stringify(stamped, null, 2) + '\n';
  }
  if (ext === '.js' || ext === '.mjs' || ext === '.jsonc') {
    return `// ${GENERATED_BANNER} | sha256:${hash}\n${body}`;
  }
  if (ext === '.md' || ext === '.mdc') {
    if (body.startsWith('---\n') || body.startsWith('---\r\n')) {
      const endFm = body.indexOf('\n---', 3);
      if (endFm !== -1) {
        const afterFm = body.indexOf('\n', endFm + 4);
        const splitIdx = afterFm === -1 ? body.length : afterFm + 1;
        return `${body.slice(0, splitIdx)}<!-- ${GENERATED_BANNER} | sha256:${hash} -->\n${body.slice(splitIdx)}`;
      }
    }
    return `<!-- ${GENERATED_BANNER} | sha256:${hash} -->\n${body}`;
  }
  // .sh or extensionless git hooks
  if (body.startsWith('#!')) {
    const firstNl = body.indexOf('\n');
    const shebang = firstNl === -1 ? body : body.slice(0, firstNl + 1);
    const rest = firstNl === -1 ? '' : body.slice(firstNl + 1);
    return `${shebang}# ${GENERATED_BANNER} | sha256:${hash}\n${rest}`;
  }
  return `# ${GENERATED_BANNER} | sha256:${hash}\n${body}`;
}

/**
 * Generates or verifies adapter files for a project root.
 * @param {{ projectRoot: string, toolkitRoot: string, adapters?: string[], checkOnly?: boolean }} opts
 */
export function syncProject(opts) {
  const { projectRoot, toolkitRoot, checkOnly = false } = opts;
  const adapters = opts.adapters ?? [
    'antigravity',
    'opencode',
    'claude-code',
    'cursor',
    'codex',
    'gemini-cli',
    'copilot',
    'cline',
    'kiro',
    'windsurf',
    'qoder',
    'freebuff',
    'generic-git'
  ];

  const policyRes = loadPolicy(projectRoot);
  if (!policyRes.ok) {
    return { ok: false, error: policyRes.error, written: [], drifted: [] };
  }

  const rulesRoot = fs.existsSync(path.join(projectRoot, 'rules', 'always')) ? projectRoot : toolkitRoot;
  const ruleSources = loadRuleSources(rulesRoot);
  const ctx = { projectRoot, toolkitRoot, policy: policyRes.policy, ruleSources };
  const fileMap = new Map();

  if (adapters.includes('antigravity')) {
    for (const f of generateAntigravityFiles(ctx)) fileMap.set(f.relPath, f);
  }
  if (adapters.includes('opencode')) {
    for (const f of generateOpenCodeFiles(ctx)) fileMap.set(f.relPath, f);
  }
  if (adapters.includes('claude-code')) {
    for (const f of generateClaudeCodeFiles(ctx)) fileMap.set(f.relPath, f);
  }
  if (adapters.includes('cursor')) {
    for (const f of generateCursorFiles(ctx)) fileMap.set(f.relPath, f);
  }
  for (const roId of ['codex', 'gemini-cli', 'copilot', 'cline', 'kiro', 'windsurf', 'qoder']) {
    if (adapters.includes(roId)) {
      for (const f of generateRulesOnlyFiles(roId, ctx)) {
        if (!fileMap.has(f.relPath)) fileMap.set(f.relPath, f);
      }
    }
  }
  if (adapters.includes('freebuff')) {
    const fb = generateFreebuffFiles(ctx);
    for (const f of fb.files) {
      if (!fileMap.has(f.relPath)) fileMap.set(f.relPath, f);
    }
  }
  if (adapters.includes('generic-git')) {
    for (const f of generateGenericGitFiles(ctx)) fileMap.set(f.relPath, f);
  }

  const drifted = [];
  const written = [];

  for (const [relPath, fileSpec] of fileMap.entries()) {
    const absPath = path.join(projectRoot, relPath);
    const expected = fileSpec.content;

    if (checkOnly) {
      if (!fs.existsSync(absPath)) {
        drifted.push(`${relPath} (missing)`);
        continue;
      }
      const actual = fs.readFileSync(absPath, 'utf8');
      if (actual !== expected) {
        drifted.push(`${relPath} (drifted)`);
      }
    } else {
      fs.mkdirSync(path.dirname(absPath), { recursive: true });
      fs.writeFileSync(absPath, expected, 'utf8');
      if (fileSpec.executable) {
        try {
          fs.chmodSync(absPath, 0o755);
        } catch {
          // Windows may ignore POSIX chmod bits
        }
      }
      written.push(relPath);
    }
  }

  return {
    ok: checkOnly ? drifted.length === 0 : true,
    written,
    drifted
  };
}
