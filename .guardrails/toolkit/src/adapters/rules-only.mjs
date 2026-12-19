import { stampGenerated } from '../sync.mjs';
import { compileRulesForAgent, loadRuleSources } from '../rules-compiler.mjs';

/**
 * Generates compiled rules-only files for Tier C / rules-only agents
 * (codex, gemini-cli, copilot, cline, kiro, windsurf, qoder).
 * @param {string} agentId
 * @param {{ toolkitRoot: string, ruleSources?: object }} ctx
 */
export function generateRulesOnlyFiles(agentId, ctx) {
  const sources = ctx.ruleSources ?? loadRuleSources(ctx.toolkitRoot);
  return compileRulesForAgent(agentId, sources).map((f) => ({
    relPath: f.relPath,
    content: stampGenerated(f.relPath, f.content)
  }));
}
