import path from 'node:path';
import { stampGenerated } from '../sync.mjs';
import { compileRulesForAgent, loadRuleSources } from '../rules-compiler.mjs';

/**
 * Generates OpenCode plugin and opencode.jsonc (B4) using verified OpenCode 1.18.30 syntax:
 * - .opencode/plugins/guardrails.js (tool.execute.before -> spawns bin/hook.mjs --agent opencode, throws Error to block)
 * - opencode.jsonc (ordered "permissions" array of { action, resource, effect })
 * @param {{ projectRoot: string, toolkitRoot: string, policy: object }} ctx
 */
export function generateOpenCodeFiles(ctx) {
  const hookPath = path.join(ctx.toolkitRoot, 'bin', 'hook.mjs').replaceAll('\\', '\\\\');

  const pluginBody = `import { spawnSync } from 'node:child_process';

const HOOK_PATH = "${hookPath}";
const TIMEOUT_MS = 2000;

export const GuardPlugin = async () => ({
  "tool.execute.before": async (input, output) => {
    const payload = JSON.stringify({
      tool_name: input?.tool ?? "unknown",
      tool_input: output?.args ?? {},
      cwd: process.cwd()
    });

    const res = spawnSync(process.execPath, [HOOK_PATH, "--agent", "opencode"], {
      input: payload,
      encoding: "utf8",
      timeout: TIMEOUT_MS,
      windowsHide: true
    });

    if (res.error || res.status !== 0) {
      const msg = res.error ? res.error.message : (res.stderr || "exit " + res.status);
      throw new Error("Guardrails fail-closed: " + msg);
    }

    let parsed;
    try {
      parsed = JSON.parse((res.stdout || "").trim());
    } catch {
      throw new Error("Guardrails fail-closed: invalid JSON from guard engine.");
    }

    if (!parsed || parsed.decision !== "allow") {
      throw new Error(parsed?.reason || "Blocked by agent-guardrails policy.");
    }
  }
});
`;

  const permissions = [
    { action: 'external_directory', resource: '*', effect: 'deny' },
    { action: 'shell', resource: '*', effect: 'ask' },
    { action: 'shell', resource: 'git status*', effect: 'allow' },
    { action: 'shell', resource: 'git diff*', effect: 'allow' },
    { action: 'shell', resource: 'git log*', effect: 'allow' },
    { action: 'shell', resource: 'pnpm test*', effect: 'allow' },
    { action: 'shell', resource: 'npm test*', effect: 'allow' },
    { action: 'shell', resource: 'git push*', effect: 'deny' },
    { action: 'shell', resource: 'git commit *--no-verify*', effect: 'deny' },
    { action: 'shell', resource: 'git commit * -n *', effect: 'deny' },
    { action: 'shell', resource: 'sudo *', effect: 'deny' },
    { action: 'shell', resource: 'rm -rf *', effect: 'deny' },
    { action: 'read', resource: '*', effect: 'allow' },
    { action: 'read', resource: '**/.env', effect: 'deny' },
    { action: 'read', resource: '**/.env.*', effect: 'deny' },
    { action: 'read', resource: '**/.env.example', effect: 'allow' },
    { action: 'read', resource: '**/*.pem', effect: 'deny' },
    { action: 'read', resource: '**/*.key', effect: 'deny' },
    { action: 'edit', resource: '.guardrails/**', effect: 'deny' },
    { action: 'edit', resource: '.githooks/**', effect: 'deny' },
    { action: 'edit', resource: '.github/workflows/**', effect: 'deny' }
  ];

  const configObj = {
    $schema: 'https://opencode.ai/config.json',
    permissions
  };

  const sources = ctx.ruleSources ?? loadRuleSources(ctx.toolkitRoot);
  const compiledRules = compileRulesForAgent('opencode', sources).map((f) => ({
    relPath: f.relPath,
    content: stampGenerated(f.relPath, f.content)
  }));

  return [
    {
      relPath: '.opencode/plugins/guardrails.js',
      content: stampGenerated('.opencode/plugins/guardrails.js', pluginBody)
    },
    {
      relPath: 'opencode.jsonc',
      content: stampGenerated('opencode.jsonc', JSON.stringify(configObj, null, 2) + '\n')
    },
    ...compiledRules
  ];
}
