#!/usr/bin/env node
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { loadPolicy } from './policy.mjs';
import { checkSecrets } from './guards/secret.mjs';
import { syncProject } from './sync.mjs';

const hookName = process.argv[2];
const projectRoot = process.cwd();
const toolkitRoot = path.resolve(import.meta.dirname, '..');

function fail(msg) {
  process.stderr.write(`[guardrails git-hook] ${msg}\n`);
  process.exit(1);
}

function getStagedFiles() {
  try {
    const out = execFileSync('git', ['diff', '--cached', '--name-only'], {
      cwd: projectRoot,
      encoding: 'utf8'
    });
    return out.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  } catch {
    return [];
  }
}

function getStagedDiff() {
  try {
    return execFileSync('git', ['diff', '--cached', '-U0'], {
      cwd: projectRoot,
      encoding: 'utf8'
    });
  } catch {
    return '';
  }
}

if (hookName === 'pre-commit') {
  const policyRes = loadPolicy(projectRoot);
  if (!policyRes.ok) {
    fail(`Policy load failed: ${policyRes.error}`);
  }
  const policy = policyRes.policy;
  const stagedFiles = getStagedFiles();
  const stagedDiff = getStagedDiff();

  // 1. Secret scan on staged diff (gitleaks if installed, else built-in)
  const gitleaksCheck = spawnSync('gitleaks', ['protect', '--staged', '--no-banner'], {
    cwd: projectRoot,
    encoding: 'utf8'
  });
  if (!gitleaksCheck.error && gitleaksCheck.status !== 0) {
    fail('gitleaks detected a secret in staged changes.');
  }
  const secRes = checkSecrets(
    { paths: stagedFiles, contents: [stagedDiff], command: '' },
    { projectRoot, policy }
  );
  if (secRes.decision !== 'allow') {
    fail(secRes.reason);
  }

  // 2. Check protected paths staged without a TTY
  const isTTY = Boolean(process.stdin.isTTY && process.stdout.isTTY);
  const protectedPrefixes = policy.protectedPaths ?? [];
  for (const f of stagedFiles) {
    const norm = f.replaceAll('\\', '/').toLowerCase();
    for (const p of protectedPrefixes) {
      const pNorm = p.replaceAll('\\', '/').toLowerCase();
      if (norm === pNorm || norm.startsWith(`${pNorm}/`)) {
        if (!isTTY) {
          fail(`Protected path "${f}" staged without an interactive TTY.`);
        }
      }
    }
  }

  // 3. Run guard sync --check
  const syncCheck = syncProject({ projectRoot, toolkitRoot, checkOnly: true });
  if (!syncCheck.ok) {
    fail(`Adapter drift detected: ${syncCheck.drifted.join(', ')}. Run guard sync.`);
  }

  // 4. Run policy tests if package.json has test script
  const pkgPath = path.join(projectRoot, 'package.json');
  if (fs.existsSync(pkgPath)) {
    const testRun = spawnSync('node', ['--test'], { cwd: projectRoot, encoding: 'utf8' });
    if (testRun.status !== 0) {
      fail('Tests failed in pre-commit.');
    }
  }
} else if (hookName === 'commit-msg') {
  const msgFile = process.argv[3];
  if (msgFile && fs.existsSync(msgFile)) {
    const msg = fs.readFileSync(msgFile, 'utf8').trim();
    if (!msg) fail('Empty commit message.');
  }
} else if (hookName === 'pre-push') {
  if (!process.stdin.isTTY) {
    fail('Blocked: git push must be run by a human from an interactive TTY.');
  }
}

process.exit(0);
