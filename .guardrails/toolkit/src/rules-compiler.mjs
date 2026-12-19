import fs from 'node:fs';
import path from 'node:path';

const MAX_RULE_BYTES = 24_000;

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) {
    return { meta: {}, body: raw.trim() };
  }
  const meta = {};
  for (const line of match[1].split(/\r?\n/)) {
    const colon = line.indexOf(':');
    if (colon === -1) continue;
    const key = line.slice(0, colon).trim();
    const val = line.slice(colon + 1).trim();
    if (key === 'globs') {
      try {
        meta.globs = JSON.parse(val);
      } catch {
        meta.globs = [val];
      }
    } else {
      meta[key] = val.replace(/^["']|["']$/g, '');
    }
  }
  return { meta, body: match[2].trim() };
}

function readMdDir(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .map((name) => {
      const raw = fs.readFileSync(path.join(dir, name), 'utf8');
      const parsed = parseFrontmatter(raw);
      return {
        name,
        description: parsed.meta.description ?? '',
        globs: Array.isArray(parsed.meta.globs) ? parsed.meta.globs : [],
        body: parsed.body
      };
    });
}

/**
 * Loads rules/always/*.md and rules/scoped/*.md from sourceRoot.
 * @param {string} sourceRoot
 */
export function loadRuleSources(sourceRoot) {
  const always = readMdDir(path.join(sourceRoot, 'rules', 'always'));
  const scoped = readMdDir(path.join(sourceRoot, 'rules', 'scoped'));
  return { always, scoped };
}

function assertByteCap(relPath, content, cap = MAX_RULE_BYTES) {
  const bytes = Buffer.byteLength(content, 'utf8');
  if (bytes > cap) {
    throw new Error(`Compiled rule "${relPath}" (${bytes} bytes) exceeds ${cap} byte cap.`);
  }
}

/**
 * Compiles rules for a given agent id from loaded rule sources.
 * @param {string} agentId
 * @param {{ always: Array, scoped: Array }} sources
 * @returns {Array<{ relPath: string, content: string }>}
 */
export function compileRulesForAgent(agentId, sources) {
  const alwaysBody = sources.always.map((r) => r.body).join('\n\n');
  const scopedSection = sources.scoped
    .map((r) => `## Scoped (${r.globs.join(', ')})\n\n${r.body}`)
    .join('\n\n');

  const combinedAgentsMd = `${alwaysBody}\n\n${scopedSection}\n`;

  if (agentId === 'antigravity') {
    const agyGuardrails = `${alwaysBody}\n`;
    assertByteCap('.agents/rules/guardrails.md', agyGuardrails);
    const files = [
      { relPath: '.agents/rules/guardrails.md', content: agyGuardrails }
    ];
    for (const sc of sources.scoped) {
      const relPath = `.agents/rules/${sc.name}`;
      const content = `<!-- Scoped globs: ${sc.globs.join(', ')} -->\n${sc.body}\n`;
      assertByteCap(relPath, content);
      files.push({ relPath, content });
    }
    assertByteCap('AGENTS.md', combinedAgentsMd);
    files.push({ relPath: 'AGENTS.md', content: combinedAgentsMd });
    return files;
  }

  if (agentId === 'opencode' || agentId === 'codex') {
    assertByteCap('AGENTS.md', combinedAgentsMd);
    return [{ relPath: 'AGENTS.md', content: combinedAgentsMd }];
  }

  if (agentId === 'cursor') {
    const files = [];
    for (const al of sources.always) {
      const relPath = `.cursor/rules/${al.name.replace(/\.md$/, '.mdc')}`;
      const content = `---\ndescription: ${al.name}\nalwaysApply: true\n---\n\n${al.body}\n`;
      assertByteCap(relPath, content);
      files.push({ relPath, content });
    }
    for (const sc of sources.scoped) {
      const relPath = `.cursor/rules/${sc.name.replace(/\.md$/, '.mdc')}`;
      const content = `---\ndescription: ${sc.description || sc.name}\nglobs: ${JSON.stringify(sc.globs)}\nalwaysApply: false\n---\n\n${sc.body}\n`;
      assertByteCap(relPath, content);
      files.push({ relPath, content });
    }
    return files;
  }

  if (agentId === 'claude-code') {
    const pointer = `# Claude Code Instructions\n\nRead and follow \`AGENTS.md\` in the repository root. Hooks are enforced via \`.claude/settings.json\`.\n`;
    assertByteCap('CLAUDE.md', pointer);
    return [{ relPath: 'CLAUDE.md', content: pointer }];
  }

  if (agentId === 'gemini-cli') {
    const pointer = `# Gemini CLI Instructions\n\nRead and follow \`AGENTS.md\` in the repository root.\n`;
    assertByteCap('GEMINI.md', pointer);
    return [{ relPath: 'GEMINI.md', content: pointer }];
  }

  if (agentId === 'copilot') {
    assertByteCap('.github/copilot-instructions.md', combinedAgentsMd);
    return [{ relPath: '.github/copilot-instructions.md', content: combinedAgentsMd }];
  }

  if (agentId === 'cline') {
    assertByteCap('.clinerules/01-guardrails.md', combinedAgentsMd);
    return [{ relPath: '.clinerules/01-guardrails.md', content: combinedAgentsMd }];
  }

  if (agentId === 'kiro') {
    assertByteCap('.kiro/steering/guardrails.md', combinedAgentsMd);
    return [{ relPath: '.kiro/steering/guardrails.md', content: combinedAgentsMd }];
  }

  if (agentId === 'windsurf') {
    assertByteCap('.windsurf/rules/guardrails.md', combinedAgentsMd);
    return [{ relPath: '.windsurf/rules/guardrails.md', content: combinedAgentsMd }];
  }

  if (agentId === 'qoder') {
    assertByteCap('.qoder/rules/guardrails.md', combinedAgentsMd);
    return [{ relPath: '.qoder/rules/guardrails.md', content: combinedAgentsMd }];
  }

  assertByteCap('AGENTS.md', combinedAgentsMd);
  return [{ relPath: 'AGENTS.md', content: combinedAgentsMd }];
}
