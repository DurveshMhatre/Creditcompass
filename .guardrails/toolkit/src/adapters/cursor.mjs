import path from 'node:path';
import { stampGenerated } from '../sync.mjs';
import { compileRulesForAgent, loadRuleSources } from '../rules-compiler.mjs';

/**
 * Generates Cursor hooks and .mdc rules:
 * - .cursor/hooks.json (beforeShellExecution -> bin/hook.mjs --agent cursor)
 * - .cursor/rules/*.mdc (with verified YAML frontmatter)
 * @param {{ projectRoot: string, toolkitRoot: string, policy: object, ruleSources?: object }} ctx
 */
export function generateCursorFiles(ctx) {
  const hookPath = path.join(ctx.toolkitRoot, 'bin', 'hook.mjs');
  const command = `node "${hookPath}" --agent cursor`;

  const hooksObj = {
    version: 1,
    hooks: {
      beforeShellExecution: [
        {
          command,
          timeout: 10
        }
      ]
    }
  };

  const sources = ctx.ruleSources ?? loadRuleSources(ctx.toolkitRoot);
  const compiledRules = compileRulesForAgent('cursor', sources).map((f) => ({
    relPath: f.relPath,
    content: stampGenerated(f.relPath, f.content)
  }));

  return [
    {
      relPath: '.cursor/hooks.json',
      content: stampGenerated('.cursor/hooks.json', JSON.stringify(hooksObj, null, 2))
    },
    ...compiledRules
  ];
}
