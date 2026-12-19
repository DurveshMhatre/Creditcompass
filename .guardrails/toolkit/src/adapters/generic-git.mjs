import path from 'node:path';
import { stampGenerated } from '../sync.mjs';

/**
 * Generates .githooks/{pre-commit, commit-msg, pre-push} as tiny sh launchers calling node (B6).
 * @param {{ projectRoot: string, toolkitRoot: string, policy: object }} ctx
 */
export function generateGenericGitFiles(ctx) {
  const runnerPath = path.join(ctx.toolkitRoot, 'src', 'git-hooks-runner.mjs').replaceAll('\\', '/');

  const preCommit = `#!/bin/sh
set -e
exec node "${runnerPath}" pre-commit "$@"
`;

  const commitMsg = `#!/bin/sh
set -e
exec node "${runnerPath}" commit-msg "$@"
`;

  const prePush = `#!/bin/sh
set -e
exec node "${runnerPath}" pre-push "$@"
`;

  return [
    {
      relPath: '.githooks/pre-commit',
      content: stampGenerated('.githooks/pre-commit', preCommit),
      executable: true
    },
    {
      relPath: '.githooks/commit-msg',
      content: stampGenerated('.githooks/commit-msg', commitMsg),
      executable: true
    },
    {
      relPath: '.githooks/pre-push',
      content: stampGenerated('.githooks/pre-push', prePush),
      executable: true
    }
  ];
}
