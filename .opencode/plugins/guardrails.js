// GENERATED - edit rules/ then run guard sync | sha256:8388fdb7bdcb5bec
import { spawnSync } from 'node:child_process';

const HOOK_PATH = "M:\\Durvesh Developments\\CreditCompass\\creditcompass\\.guardrails\\toolkit\\bin\\hook.mjs";
const TIMEOUT_MS = 2000;

export const GuardPlugin = async () => ({
  "tool.execute.before": async (input, output) => {
    const payload = JSON.stringify({
      tool_name: input?.tool ?? "unknown",
      tool_input: output?.args ?? {},
      cwd: process.cwd()
    });

    const res = spawnSync(process.execPath, [HOOK_PATH, "--agent", "opencode"], {
      input: payload,
      encoding: "utf8",
      timeout: TIMEOUT_MS,
      windowsHide: true
    });

    if (res.error || res.status !== 0) {
      const msg = res.error ? res.error.message : (res.stderr || "exit " + res.status);
      throw new Error("Guardrails fail-closed: " + msg);
    }

    let parsed;
    try {
      parsed = JSON.parse((res.stdout || "").trim());
    } catch {
      throw new Error("Guardrails fail-closed: invalid JSON from guard engine.");
    }

    if (!parsed || parsed.decision !== "allow") {
      throw new Error(parsed?.reason || "Blocked by agent-guardrails policy.");
    }
  }
});
