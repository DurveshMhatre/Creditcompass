import path from 'node:path';
import { stampGenerated } from '../sync.mjs';
import { compileRulesForAgent, loadRuleSources } from '../rules-compiler.mjs';

/**
 * Generates Antigravity workspace hooks and compiled rules (B3 + WP2):
 * - .agents/hooks.json (PreToolUse matcher "*" -> bin/hook.mjs --agent antigravity)
 * - .agents/rules/*.md and AGENTS.md compiled from rules/
 * @param {{ projectRoot: string, toolkitRoot: string, policy: object, ruleSources?: object }} ctx
 */
export function generateAntigravityFiles(ctx) {
  const hookPath = path.join(ctx.toolkitRoot, 'bin', 'hook.mjs');
  const command = `node "${hookPath}" --agent antigravity`;

  const hooksObj = {
    'guardrails-pretool': {
      enabled: true,
      PreToolUse: [
        {
          matcher: '*',
          hooks: [
            {
              type: 'command',
              command,
              timeout: 10
            }
          ]
        }
      ]
    }
  };

  const sources = ctx.ruleSources ?? loadRuleSources(ctx.toolkitRoot);
  const compiledRules = compileRulesForAgent('antigravity', sources).map((f) => ({
    relPath: f.relPath,
    content: stampGenerated(f.relPath, f.content)
  }));

  return [
    {
      relPath: '.agents/hooks.json',
      content: stampGenerated('.agents/hooks.json', JSON.stringify(hooksObj, null, 2))
    },
    ...compiledRules
  ];
}
