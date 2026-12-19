#!/usr/bin/env node
import { evaluateRawStdin } from '../src/evaluate.mjs';

const args = process.argv.slice(2);
let agent = 'antigravity';
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--agent' && args[i + 1]) {
    agent = args[i + 1].toLowerCase();
    i++;
  }
}

const mode =
  agent === 'generic' || agent === 'claude-code'
    ? 'generic'
    : agent === 'cursor'
      ? 'cursor'
      : 'antigravity';

let raw = '';
try {
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) {
    raw += chunk;
    if (Buffer.byteLength(raw, 'utf8') > 1024 * 1024) {
      break;
    }
  }
} catch {
  raw = '';
}

const res = evaluateRawStdin(raw, { mode });
if (res.stdout) {
  process.stdout.write(res.stdout + '\n');
}
if (res.stderr) {
  process.stderr.write(res.stderr);
}
process.exit(res.exitCode);
