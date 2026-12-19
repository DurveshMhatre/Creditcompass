import path from 'node:path';

function globToRegex(glob) {
  const escaped = glob
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '.*')
    .replace(/\?/g, '.');
  return new RegExp(`^${escaped}$`, 'i');
}

function normalizeForSecretMatch(rawPath) {
  return rawPath
    .trim()
    .replaceAll('\\', '/')
    .replace(/[. ]+$/, '');
}

function isAllowedSecretFile(normPath, allowedPatterns) {
  const base = path.posix.basename(normPath);
  for (const pat of allowedPatterns) {
    const rx = globToRegex(pat);
    if (rx.test(base) || rx.test(normPath)) return true;
  }
  return false;
}

function isBlockedSecretPath(normPath, blockedPatterns) {
  const lower = normPath.toLowerCase();
  const base = path.posix.basename(lower);
  const segments = lower.split('/').filter(Boolean);

  for (const pat of blockedPatterns) {
    const pLower = pat.toLowerCase();
    if (pLower === '~/.ssh' || pLower === '.ssh') {
      if (lower.startsWith('~/.ssh') || segments.includes('.ssh')) {
        return true;
      }
      continue;
    }
    const rx = globToRegex(pat);
    if (rx.test(base) || rx.test(lower)) {
      return true;
    }
  }
  return false;
}

/**
 * Redacts known secret patterns and env-var assignment values from a string.
 * @param {string} text
 * @param {object} policy
 * @returns {string}
 */
export function redactSecrets(text, policy) {
  if (typeof text !== 'string' || !text) return text;
  let out = text;
  const patterns = policy?.secretRules?.valuePatterns ?? [];
  for (const pat of patterns) {
    out = out.replace(new RegExp(pat, 'g'), '[REDACTED_SECRET]');
  }
  // Redact KEY=value style env assignments for sensitive names
  out = out.replace(
    /\b([A-Z0-9_]*(?:SECRET|TOKEN|PASSWORD|PASS|KEY|AUTH|CREDENTIAL|DATABASE_URL|DSN)[A-Z0-9_]*)\s*=\s*([^\s'"]+|'[^']*'|"[^"]*")/gi,
    '$1=[REDACTED]'
  );
  return out;
}

/**
 * Checks file paths, contents, and shell commands for secret exposure.
 * @param {{ paths?: string[], contents?: string[], command?: string }} input
 * @param {{ projectRoot: string, policy: object }} ctx
 */
export function checkSecrets(input, ctx) {
  const rules = ctx.policy.secretRules;
  const paths = input.paths ?? [];
  const contents = input.contents ?? [];
  const command = input.command ?? '';

  for (const rawPath of paths) {
    const norm = normalizeForSecretMatch(rawPath);
    if (isAllowedSecretFile(norm, rules.allowedFiles)) {
      continue;
    }
    if (isBlockedSecretPath(norm, rules.blockedFiles)) {
      return {
        decision: 'deny',
        ruleId: 'secret.blocked_file',
        reason: `Blocked: access to secret/key file "${path.posix.basename(norm)}" is Never tier.`
      };
    }
  }

  for (const text of contents) {
    if (typeof text !== 'string') continue;
    for (const pat of rules.valuePatterns) {
      const rx = new RegExp(pat);
      if (rx.test(text)) {
        return {
          decision: 'deny',
          ruleId: 'secret.value_pattern',
          reason: 'Blocked: content appears to contain a secret token or private key.'
        };
      }
    }
  }

  if (typeof command === 'string' && command.trim().length > 0) {
    for (const pat of rules.valuePatterns) {
      const rx = new RegExp(pat);
      if (rx.test(command)) {
        return {
          decision: 'deny',
          ruleId: 'secret.command_token',
          reason: 'Blocked: command appears to contain a secret token or private key.'
        };
      }
    }

    // Check command tokens for references to blocked secret files (excluding allowedFiles like .env.example)
    const tokens = command.match(/(?:[^\s'"]+|'[^']*'|"[^"]*")+/g) ?? [];
    for (const rawTok of tokens) {
      const tok = rawTok.replace(/^['"]|['"]$/g, '');
      const norm = normalizeForSecretMatch(tok);
      if (isAllowedSecretFile(norm, rules.allowedFiles)) continue;
      if (isBlockedSecretPath(norm, rules.blockedFiles)) {
        return {
          decision: 'deny',
          ruleId: 'secret.command_file',
          reason: `Blocked: command references secret/key path "${path.posix.basename(norm)}".`
        };
      }
    }
  }

  return {
    decision: 'allow',
    ruleId: 'secret.ok',
    reason: 'No secret exposure detected.'
  };
}
