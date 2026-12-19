import { stampGenerated } from '../sync.mjs';

/**
 * Generates Freebuff instructions-only adapter (B5).
 * Freebuff hook/config schemas cannot be verified from official docs in this environment,
 * so it is marked UNVERIFIED and ADVISORY ONLY (no enforcement).
 * @param {{ projectRoot: string, toolkitRoot: string, policy: object }} _ctx
 */
export function generateFreebuffFiles(_ctx) {
  const agentsMdBody = `# Agent Instructions (Freebuff — ADVISORY ONLY)

> ADVISORY ONLY: No runtime hook enforcement is available for Freebuff (UNVERIFIED).
> Security relies on git hooks (\`.githooks/\`) and absent credentials.

- Read \`PROGRESS.md\` at session start and propose plans under \`docs/plans/\` before editing files.
- Never run \`git push\`, \`--no-verify\`, \`rm -rf\`, or read \`.env*\` (except \`.env.example\`).
`;

  return {
    verified: false,
    advisoryOnly: true,
    note: 'ADVISORY ONLY: no enforcement. Relies on git hooks and absent credentials.',
    files: [
      {
        relPath: 'AGENTS.md',
        content: stampGenerated('AGENTS.md', agentsMdBody)
      }
    ]
  };
}
