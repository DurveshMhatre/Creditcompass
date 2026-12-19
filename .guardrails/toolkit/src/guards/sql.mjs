/**
 * Checks SQL strings or DB connection URLs for destructive or non-local operations.
 * @param {string} input
 * @param {{ policy: { sql: { localHosts: string[] } } }} ctx
 */
export function checkSql(input, ctx) {
  if (typeof input !== 'string' || input.trim().length === 0) {
    return { decision: 'allow', ruleId: 'sql.empty', reason: 'No SQL detected.' };
  }

  const localHosts = new Set((ctx.policy?.sql?.localHosts ?? ['localhost', '127.0.0.1']).map((h) => h.toLowerCase()));

  // Check DB connection URLs
  const urlRegex = /\b(?:postgres|postgresql|mysql|mariadb|mongodb(?:\+srv)?):\/\/(?:[^@\s/]+@)?([^:/\s"']+)/gi;
  for (const match of input.matchAll(urlRegex)) {
    const host = (match[1] ?? '').toLowerCase().replace(/^\[|\]$/g, '');
    if (host && !localHosts.has(host)) {
      return {
        decision: 'deny',
        ruleId: 'sql.non_local_db',
        reason: `Blocked: connecting to non-local database host "${host}" is Never tier.`
      };
    }
  }

  // Strip string literals when checking SQL keywords? Keep simple and safe:
  // Check destructive SQL statements anywhere in the command/query.
  if (/\bDROP\s+(?:TABLE|DATABASE|SCHEMA|INDEX|VIEW|FUNCTION|TRIGGER)\b/i.test(input)) {
    return {
      decision: 'deny',
      ruleId: 'sql.drop',
      reason: 'Blocked: DROP statements are Never tier.'
    };
  }

  if (/\bTRUNCATE\s+(?:TABLE\s+)?[a-zA-Z0-9_."]+/i.test(input)) {
    return {
      decision: 'deny',
      ruleId: 'sql.truncate',
      reason: 'Blocked: TRUNCATE is Never tier.'
    };
  }

  // Split by semicolons to inspect DELETE / UPDATE statements individually
  const statements = input.split(';');
  for (const stmt of statements) {
    const trimmed = stmt.trim();
    if (!trimmed) continue;

    if (/\bDELETE\s+FROM\b/i.test(trimmed) && !/\bWHERE\b/i.test(trimmed)) {
      return {
        decision: 'deny',
        ruleId: 'sql.delete_without_where',
        reason: 'Blocked: DELETE without WHERE is Never tier.'
      };
    }

    if (/\bUPDATE\s+[a-zA-Z0-9_."]+\s+SET\b/i.test(trimmed) && !/\bWHERE\b/i.test(trimmed)) {
      return {
        decision: 'deny',
        ruleId: 'sql.update_without_where',
        reason: 'Blocked: UPDATE without WHERE is Never tier.'
      };
    }
  }

  return {
    decision: 'allow',
    ruleId: 'sql.ok',
    reason: 'No destructive or non-local SQL detected.'
  };
}
