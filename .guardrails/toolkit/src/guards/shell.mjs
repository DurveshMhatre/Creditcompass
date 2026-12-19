import path from 'node:path';
import { checkPath } from './path.mjs';
import { checkSelfProtection } from './self-protection.mjs';

const WRITE_COMMANDS = new Set([
  'out-file',
  'set-content',
  'add-content',
  'tee',
  'tee-object',
  'cp',
  'copy',
  'copy-item',
  'mv',
  'move',
  'move-item',
  'ren',
  'rename-item',
  'del',
  'erase',
  'rm',
  'remove-item',
  'rd',
  'rmdir',
  'new-item',
  'mklink',
  'touch',
  'mkdir'
]);

const GIT_READONLY_SUBCOMMANDS = new Set([
  'status',
  'diff',
  'log',
  'show',
  'branch',
  'rev-parse',
  'describe',
  'ls-files',
  'tag'
]);

const GH_WRITE_VERBS = new Set([
  'create',
  'merge',
  'close',
  'delete',
  'edit',
  'comment',
  'review',
  'reopen',
  'rename',
  'archive',
  'unarchive',
  'set',
  'upload'
]);

/**
 * Quote-aware shell tokenizer supporting PowerShell, cmd, and POSIX syntax.
 * Returns segments split on unquoted ;, &&, ||, |, and newlines.
 * Each segment contains `{ tokens, raw, pipedFromPrevious }`.
 * @param {string} input
 */
export function tokenizeShell(input) {
  const segments = [];
  let tokens = [];
  let current = '';
  let quote = null; // "'" | '"'
  let rawStart = 0;
  let pipedFromPrevious = false;

  const pushToken = () => {
    if (current.length > 0) {
      tokens.push(current);
      current = '';
    }
  };

  const pushSegment = (endIdx, nextPiped) => {
    pushToken();
    if (tokens.length > 0) {
      segments.push({
        tokens,
        raw: input.slice(rawStart, endIdx).trim(),
        pipedFromPrevious
      });
    }
    tokens = [];
    pipedFromPrevious = nextPiped;
  };

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];

    if (quote) {
      if (ch === '\\' && quote === '"' && (next === '"' || next === '\\')) {
        current += next;
        i++;
        continue;
      }
      if (ch === '`' && quote === '"' && next !== undefined) {
        current += next;
        i++;
        continue;
      }
      if (ch === quote) {
        // Handle PowerShell doubled quote inside quotes
        if (next === quote) {
          current += quote;
          i++;
          continue;
        }
        quote = null;
        continue;
      }
      current += ch;
      continue;
    }

    if (ch === "'" || ch === '"') {
      quote = ch;
      continue;
    }

    if (ch === ';' || ch === '\n' || ch === '\r') {
      pushSegment(i, false);
      rawStart = i + 1;
      continue;
    }

    if ((ch === '&' && next === '&') || (ch === '|' && next === '|')) {
      pushSegment(i, false);
      i++;
      rawStart = i + 1;
      continue;
    }

    if (ch === '|') {
      pushSegment(i, true);
      rawStart = i + 1;
      continue;
    }

    if (ch === '>' && next === '>') {
      pushToken();
      tokens.push('>>');
      i++;
      continue;
    }

    if (ch === '>') {
      pushToken();
      tokens.push('>');
      continue;
    }

    if (/\s/.test(ch)) {
      pushToken();
      continue;
    }

    current += ch;
  }

  pushSegment(input.length, false);
  return segments;
}

function combineDecisions(a, b) {
  const rank = { allow: 0, force_ask: 1, deny: 2 };
  return rank[b.decision] > rank[a.decision] ? b : a;
}

function checkWriteTarget(targetPath, ctx) {
  const pathRes = checkPath(targetPath, {
    projectRoot: ctx.projectRoot,
    cwd: ctx.cwd,
    policy: ctx.policy,
    mode: 'write'
  });
  if (pathRes.decision !== 'allow') return pathRes;

  return checkSelfProtection(
    { path: targetPath, mode: 'write' },
    { projectRoot: ctx.projectRoot, cwd: ctx.cwd, policy: ctx.policy }
  );
}

function parseGitCommand(tokens) {
  const optsWithArg = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--super-prefix']);
  let i = 1;
  while (i < tokens.length) {
    const t = tokens[i];
    if (optsWithArg.has(t)) {
      i += 2;
      continue;
    }
    if (/^(--git-dir=|--work-tree=|--namespace=|-C.+|-c.+)/.test(t) || t.startsWith('-')) {
      i++;
      continue;
    }
    return { subcommand: t.toLowerCase(), rest: tokens.slice(i + 1) };
  }
  return { subcommand: '', rest: [] };
}

function evaluateGit(tokens) {
  const { subcommand, rest } = parseGitCommand(tokens);
  if (!subcommand) {
    return { decision: 'force_ask', ruleId: 'shell.git_unknown', reason: 'Approval required: incomplete git command.' };
  }

  if (subcommand === 'push') {
    return {
      decision: 'deny',
      ruleId: 'shell.git_push',
      reason: 'Blocked: git push is Never tier. Ask the human to push from their own terminal.'
    };
  }

  if (subcommand === 'commit') {
    if (rest.includes('--no-verify') || rest.includes('-n')) {
      return {
        decision: 'deny',
        ruleId: 'shell.git_no_verify',
        reason: 'Blocked: git commit --no-verify / -n is Never tier.'
      };
    }
    return {
      decision: 'force_ask',
      ruleId: 'shell.git_commit',
      reason: 'Approval required: git commit requires human confirmation.'
    };
  }

  if (subcommand === 'remote' && (rest[0] === 'add' || rest[0] === 'set-url')) {
    return {
      decision: 'deny',
      ruleId: 'shell.git_remote_mutate',
      reason: `Blocked: git remote ${rest[0]} is Never tier.`
    };
  }

  if (subcommand === 'config' && rest.some((r) => /credential/i.test(r))) {
    return {
      decision: 'deny',
      ruleId: 'shell.git_credential_config',
      reason: 'Blocked: modifying git credential config is Never tier.'
    };
  }

  if (subcommand === 'reset' && rest.includes('--hard')) {
    return {
      decision: 'force_ask',
      ruleId: 'shell.git_reset_hard',
      reason: 'Approval required: git reset --hard can discard uncommitted work.'
    };
  }

  if (subcommand === 'clean' && rest.some((r) => /^-[a-z]*f/i.test(r))) {
    return {
      decision: 'force_ask',
      ruleId: 'shell.git_clean',
      reason: 'Approval required: git clean -f deletes untracked files.'
    };
  }

  if (subcommand === 'checkout' && rest.includes('--') && rest.includes('.')) {
    return {
      decision: 'force_ask',
      ruleId: 'shell.git_checkout_dot',
      reason: 'Approval required: git checkout -- . discards working tree changes.'
    };
  }

  if (subcommand === 'restore') {
    return {
      decision: 'force_ask',
      ruleId: 'shell.git_restore',
      reason: 'Approval required: git restore can discard working tree changes.'
    };
  }

  if (subcommand === 'rebase') {
    return {
      decision: 'force_ask',
      ruleId: 'shell.git_rebase',
      reason: 'Approval required: git rebase rewrites commit history.'
    };
  }

  if (subcommand === 'filter-branch' || subcommand === 'filter-repo') {
    return {
      decision: 'deny',
      ruleId: 'shell.git_history_rewrite',
      reason: `Blocked: git ${subcommand} rewrites repository history (Never tier).`
    };
  }

  if (subcommand === 'reflog' && rest.includes('expire')) {
    return {
      decision: 'deny',
      ruleId: 'shell.git_reflog_expire',
      reason: 'Blocked: git reflog expire destroys recovery history (Never tier).'
    };
  }

  if (subcommand === 'gc' && rest.some((r) => r.startsWith('--prune'))) {
    return {
      decision: 'deny',
      ruleId: 'shell.git_gc_prune',
      reason: 'Blocked: git gc --prune permanently deletes unreachable objects (Never tier).'
    };
  }

  if (GIT_READONLY_SUBCOMMANDS.has(subcommand)) {
    return { decision: 'allow', ruleId: 'shell.git_readonly', reason: `Allowed read-only git ${subcommand}.` };
  }

  return {
    decision: 'force_ask',
    ruleId: 'shell.git_other',
    reason: `Approval required: git ${subcommand} is not in the read-only allowlist.`
  };
}

function evaluatePackageManager(cmdBase, tokens, ctx) {
  const sub = (tokens[1] ?? '').toLowerCase();
  const allowScripts = new Set(ctx.policy.shell.allowlistScripts ?? []);

  if (sub === 'publish') {
    return {
      decision: 'deny',
      ruleId: 'shell.npm_publish',
      reason: `Blocked: ${cmdBase} publish is Never tier.`
    };
  }

  if (['install', 'i', 'add', 'remove', 'rm', 'uninstall', 'update', 'up', 'dlx', 'create'].includes(sub)) {
    return {
      decision: 'force_ask',
      ruleId: 'shell.pkg_install',
      reason: `Approval required: ${cmdBase} ${sub} modifies dependencies or runs remote packages.`
    };
  }

  if (allowScripts.has(sub)) {
    return { decision: 'allow', ruleId: 'shell.pkg_script', reason: `Allowed ${cmdBase} ${sub}.` };
  }

  if (sub === 'run' && allowScripts.has((tokens[2] ?? '').toLowerCase())) {
    return { decision: 'allow', ruleId: 'shell.pkg_run_script', reason: `Allowed ${cmdBase} run ${tokens[2]}.` };
  }

  return {
    decision: 'force_ask',
    ruleId: 'shell.pkg_other',
    reason: `Approval required: ${cmdBase} ${sub || '(unknown)'} is not in the script allowlist.`
  };
}

function evaluateInlineWrapper(cmdBase, tokens, ctx, depth) {
  const lowerTokens = tokens.map((t) => t.toLowerCase());

  if (lowerTokens.includes('-encodedcommand') || lowerTokens.includes('-enc')) {
    return {
      decision: 'force_ask',
      ruleId: 'shell.encoded_command',
      reason: 'Approval required: encoded PowerShell command cannot be statically verified.'
    };
  }

  // Extract inline script argument if present
  let inlinePayload = null;
  if (cmdBase === 'cmd' || cmdBase === 'cmd.exe') {
    const idx = lowerTokens.indexOf('/c');
    if (idx !== -1 && tokens[idx + 1]) inlinePayload = tokens.slice(idx + 1).join(' ');
  } else if (cmdBase === 'powershell' || cmdBase === 'pwsh') {
    const idx = lowerTokens.findIndex((t) => t === '-command' || t === '-c');
    if (idx !== -1 && tokens[idx + 1]) inlinePayload = tokens.slice(idx + 1).join(' ');
  } else if (cmdBase === 'bash' || cmdBase === 'sh') {
    const idx = lowerTokens.indexOf('-c');
    if (idx !== -1 && tokens[idx + 1]) inlinePayload = tokens[idx + 1];
  } else if (cmdBase === 'node') {
    const idx = lowerTokens.findIndex((t) => t === '-e' || t === '--eval');
    if (idx !== -1 && tokens[idx + 1]) inlinePayload = tokens[idx + 1];
  } else if (cmdBase === 'python' || cmdBase === 'python3') {
    const idx = lowerTokens.indexOf('-c');
    if (idx !== -1 && tokens[idx + 1]) inlinePayload = tokens[idx + 1];
  }

  if (inlinePayload && depth < 2 && (cmdBase === 'cmd' || cmdBase === 'cmd.exe' || cmdBase === 'powershell' || cmdBase === 'pwsh' || cmdBase === 'bash' || cmdBase === 'sh')) {
    const inner = checkShell(inlinePayload, ctx, depth + 1);
    if (inner.decision === 'deny') {
      return inner;
    }
  }

  if (inlinePayload !== null || cmdBase === 'iex' || cmdBase === 'invoke-expression') {
    return {
      decision: 'force_ask',
      ruleId: 'shell.inline_eval',
      reason: `Approval required: inline execution via ${cmdBase} is never AUTO.`
    };
  }

  return null;
}

function evaluateSegment(seg, prevSeg, ctx, depth) {
  const { tokens, raw } = seg;
  if (tokens.length === 0) {
    return { decision: 'allow', ruleId: 'shell.empty', reason: 'Empty command.' };
  }

  let best = { decision: 'allow', ruleId: 'shell.ok', reason: 'Command allowed.' };

  // 1. Obfuscation / pipe-to-shell checks
  if (seg.pipedFromPrevious && prevSeg) {
    const cmd0 = path.posix.basename(tokens[0].replaceAll('\\', '/')).toLowerCase();
    const prevRaw = prevSeg.raw.toLowerCase();
    if (['sh', 'bash', 'zsh', 'dash', 'iex', 'invoke-expression', 'pwsh', 'powershell'].includes(cmd0)) {
      if (/\b(curl|wget|iwr|invoke-webrequest|invoke-restmethod|base64)\b/.test(prevRaw)) {
        return {
          decision: 'deny',
          ruleId: 'shell.pipe_to_shell',
          reason: 'Blocked: piping download or base64 output to a shell is Never tier.'
        };
      }
    }
  }

  // 2. Subshell $(...) or backticks or & call operator
  if (/\$\([^)]+\)/.test(raw) || /`[^`]+`/.test(raw) || tokens[0] === '&') {
    best = combineDecisions(best, {
      decision: 'force_ask',
      ruleId: 'shell.subshell_or_call',
      reason: 'Approval required: subshell or call operator (&) is never AUTO.'
    });
  }

  // 3. Check redirections (> / >>) and route target through path + self-protection guards
  for (let i = 0; i < tokens.length; i++) {
    if ((tokens[i] === '>' || tokens[i] === '>>') && tokens[i + 1]) {
      const target = tokens[i + 1];
      const targetRes = checkWriteTarget(target, ctx);
      if (targetRes.decision !== 'allow') {
        best = combineDecisions(best, targetRes);
      } else {
        best = combineDecisions(best, {
          decision: 'force_ask',
          ruleId: 'shell.redirect_write',
          reason: `Approval required: shell redirection writes to "${target}".`
        });
      }
    }
  }
  if (best.decision === 'deny') return best;

  const cmdBase = path.posix.basename(tokens[0].replaceAll('\\', '/')).toLowerCase().replace(/\.(exe|cmd|bat)$/, '');

  // 4. Never-tier commands
  if (
    cmdBase === 'sudo' ||
    cmdBase === 'mkfs' ||
    cmdBase === 'format' ||
    cmdBase === 'shutdown' ||
    cmdBase === 'reboot' ||
    cmdBase === 'taskkill' ||
    cmdBase === 'stop-process' ||
    cmdBase === 'pkill' ||
    cmdBase === 'killall' ||
    (cmdBase === 'kill' && tokens.some((t) => /^-9$|^-s\s*kill$/i.test(t)))
  ) {
    return { decision: 'deny', ruleId: 'shell.never_cmd', reason: `Blocked: "${cmdBase}" is Never tier.` };
  }

  if (cmdBase === 'rm' && tokens.some((t) => /^-[a-z]*r[a-z]*f|^-[a-z]*f[a-z]*r|--recursive/i.test(t))) {
    return { decision: 'deny', ruleId: 'shell.rm_rf', reason: 'Blocked: rm -rf is Never tier.' };
  }

  if (/\bguard(\.mjs)?\s+approve\b/i.test(raw)) {
    return {
      decision: 'deny',
      ruleId: 'shell.guard_approve',
      reason: 'Blocked: agents cannot invoke guard approve. Ask the human to approve in their terminal.'
    };
  }

  // 5. Write-capable shell commands -> route targets through path & self-protection guards
  if (WRITE_COMMANDS.has(cmdBase)) {
    const pathArgs = tokens.slice(1).filter((t) => !t.startsWith('-') && t !== '>' && t !== '>>');
    if (pathArgs.length === 0) {
      return {
        decision: 'force_ask',
        ruleId: 'shell.write_cmd_no_target',
        reason: `Approval required: write-capable command "${cmdBase}" has no clear target path.`
      };
    }
    for (const target of pathArgs) {
      const targetRes = checkWriteTarget(target, ctx);
      if (targetRes.decision !== 'allow') {
        best = combineDecisions(best, targetRes);
      }
    }
    if (best.decision === 'deny') return best;
    return combineDecisions(best, {
      decision: 'force_ask',
      ruleId: 'shell.write_cmd',
      reason: `Approval required: shell write command "${cmdBase}" requires confirmation.`
    });
  }

  // 6. Inline wrappers (cmd /c, powershell -Command, node -e, bash -c, iex)
  const wrapperRes = evaluateInlineWrapper(cmdBase, tokens, ctx, depth);
  if (wrapperRes) {
    return combineDecisions(best, wrapperRes);
  }

  // 7. git
  if (cmdBase === 'git') {
    return combineDecisions(best, evaluateGit(tokens));
  }

  // 8. gh CLI
  if (cmdBase === 'gh') {
    const sub1 = (tokens[1] ?? '').toLowerCase();
    const sub2 = (tokens[2] ?? '').toLowerCase();
    if (GH_WRITE_VERBS.has(sub2) || (sub1 === 'api' && tokens.some((t) => /^(POST|PUT|PATCH|DELETE)$/i.test(t)))) {
      return { decision: 'deny', ruleId: 'shell.gh_write', reason: `Blocked: gh ${sub1} ${sub2} write operation is Never tier.` };
    }
    return combineDecisions(best, { decision: 'force_ask', ruleId: 'shell.gh_other', reason: 'Approval required: gh CLI call.' });
  }

  // 9. npm / pnpm
  if (cmdBase === 'npm' || cmdBase === 'pnpm') {
    return combineDecisions(best, evaluatePackageManager(cmdBase, tokens, ctx));
  }
  if (cmdBase === 'pnpx') {
    return combineDecisions(best, { decision: 'force_ask', ruleId: 'shell.pnpx', reason: 'Approval required: pnpx runs remote packages.' });
  }

  // 10. Allowlist commands
  const allowlist = new Set((ctx.policy.shell.allowlistCommands ?? []).map((c) => c.toLowerCase()));
  if (allowlist.has(cmdBase)) {
    return combineDecisions(best, { decision: 'allow', ruleId: 'shell.allowlist', reason: `Allowed command "${cmdBase}".` });
  }

  // 11. Unrecognised command -> never allow (fail closed to force_ask)
  return combineDecisions(best, {
    decision: 'force_ask',
    ruleId: 'shell.unrecognised',
    reason: `Approval required: "${cmdBase}" is not in the command allowlist.`
  });
}

/**
 * Evaluates a shell command string against policy.
 * @param {string} command
 * @param {{ projectRoot: string, cwd?: string, policy: object }} ctx
 * @param {number} [depth=0]
 */
export function checkShell(command, ctx, depth = 0) {
  if (typeof command !== 'string' || command.trim().length === 0) {
    return {
      decision: 'deny',
      ruleId: 'shell.empty_command',
      reason: 'Blocked: empty shell command.'
    };
  }

  const segments = tokenizeShell(command);
  if (segments.length === 0) {
    return {
      decision: 'deny',
      ruleId: 'shell.unparseable',
      reason: 'Blocked: unable to parse shell command.'
    };
  }

  let overall = { decision: 'allow', ruleId: 'shell.allow', reason: 'All shell segments allowed.' };
  for (let i = 0; i < segments.length; i++) {
    const segRes = evaluateSegment(segments[i], i > 0 ? segments[i - 1] : null, ctx, depth);
    overall = combineDecisions(overall, segRes);
    if (overall.decision === 'deny') {
      return overall;
    }
  }
  return overall;
}
