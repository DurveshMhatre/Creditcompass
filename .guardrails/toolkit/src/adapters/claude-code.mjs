import path from 'node:path';
import { stampGenerated } from '../sync.mjs';
import { compileRulesForAgent, loadRuleSources } from '../rules-compiler.mjs';

/**
 * Generates Claude Code hooks and pointer file:
 * - .claude/settings.json (PreToolUse matcher "*" -> bin/hook.mjs --agent claude-code; exit 2 blocks)
 * - CLAUDE.md pointer
 * @param {{ projectRoot: string, toolkitRoot: string, policy: object, ruleSources?: object }} ctx
 */
export function generateClaudeCodeFiles(ctx) {
  const hookPath = path.join(ctx.toolkitRoot, 'bin', 'hook.mjs');
  const command = `node "${hookPath}" --agent claude-code`;

  const settingsObj = {
    hooks: {
      PreToolUse: [
        {
          matcher: '*',
          hooks: [
            {
              type: 'command',
              command
            }
          ]
        }
      ]
    }
  };

  const sources = ctx.ruleSources ?? loadRuleSources(ctx.toolkitRoot);
  const compiledRules = compileRulesForAgent('claude-code', sources).map((f) => ({
    relPath: f.relPath,
    content: stampGenerated(f.relPath, f.content)
  }));

  return [
    {
      relPath: '.claude/settings.json',
      content: stampGenerated('.claude/settings.json', JSON.stringify(settingsObj, null, 2))
    },
    ...compiledRules
  ];
}
