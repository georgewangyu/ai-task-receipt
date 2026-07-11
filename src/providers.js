import { spawn, spawnSync } from "node:child_process";

const PROVIDERS = {
  codex: {
    command: "codex",
    commandEnv: "AI_RECEIPT_CODEX_BIN",
    versionArgs: ["--version"],
    buildArgs({ cwd, allowWrite, model }) {
      const args = [
        "exec",
        "--json",
        "--ephemeral",
        "--color",
        "never",
        "--sandbox",
        allowWrite ? "workspace-write" : "read-only",
        "-C",
        cwd,
      ];
      if (model) args.push("--model", model);
      args.push("-");
      return args;
    },
    inputMode: "stdin",
  },
  claude: {
    command: "claude",
    commandEnv: "AI_RECEIPT_CLAUDE_BIN",
    versionArgs: ["--version"],
    buildArgs({ allowWrite, model }) {
      const args = [
        "--print",
        "--output-format",
        "json",
        "--no-session-persistence",
        "--permission-mode",
        allowWrite ? "acceptEdits" : "plan",
      ];
      if (model) args.push("--model", model);
      return args;
    },
    inputMode: "stdin",
  },
  gemini: {
    command: "gemini",
    commandEnv: "AI_RECEIPT_GEMINI_BIN",
    versionArgs: ["--version"],
    buildArgs({ allowWrite, model }) {
      const args = [
        "--prompt",
        "",
        "--output-format",
        "json",
        "--approval-mode",
        allowWrite ? "auto_edit" : "plan",
      ];
      if (model) args.push("--model", model);
      return args;
    },
    inputMode: "stdin",
  },
};

export function providerNames() {
  return Object.keys(PROVIDERS);
}

export function getProvider(name) {
  const provider = PROVIDERS[name];
  if (!provider) {
    throw new Error(`Unknown provider: ${name}. Expected one of: ${providerNames().join(", ")}`);
  }
  return provider;
}

export function inspectProvider(name, env = process.env) {
  const provider = getProvider(name);
  const command = providerCommand(provider, env);
  const result = spawnSync(command, provider.versionArgs, {
    env: childEnvironment(env),
    encoding: "utf8",
    timeout: 5_000,
  });

  return {
    name,
    command,
    available: !result.error && result.status === 0,
    version: result.status === 0 ? redact((result.stdout || result.stderr).trim()) : null,
    error: result.error?.code === "ENOENT" ? "not installed" : result.status === 0 ? null : redact((result.stderr || "unavailable").trim()),
    auth: "Uses the vendor CLI's existing login; ai-task-receipt does not read credentials.",
  };
}

export function buildInvocation(name, options) {
  const provider = getProvider(name);
  return {
    command: providerCommand(provider, options.env || process.env),
    args: provider.buildArgs(options),
    input: provider.inputMode === "stdin" ? options.task : undefined,
  };
}

function providerCommand(provider, env) {
  return env?.[provider.commandEnv] || provider.command;
}

export async function runProvider(name, options) {
  const invocation = buildInvocation(name, options);
  const startedAt = new Date();
  const started = performance.now();

  const result = await runProcess(invocation.command, invocation.args, {
    cwd: options.cwd,
    env: options.env || process.env,
    input: invocation.input,
    timeoutMs: options.timeoutMs,
  });

  const endedAt = new Date();
  const parsed = parseProviderOutput(name, result.stdout);
  return {
    provider: name,
    model: options.model || null,
    providerVersion: options.providerVersion || null,
    mode: options.allowWrite ? "workspace-write" : "read-only",
    startedAt: startedAt.toISOString(),
    endedAt: endedAt.toISOString(),
    durationMs: Math.round(performance.now() - started),
    firstOutputMs: result.firstOutputMs,
    command: invocation.command,
    exitCode: result.exitCode,
    signal: result.signal,
    timedOut: result.timedOut,
    usage: parsed.usage,
    resultText: redact(truncate(parsed.resultText || result.stdout)),
    stdout: redact(truncate(result.stdout)),
    stderr: redact(truncate(result.stderr)),
  };
}

export async function runProcess(command, args, { cwd, env, input, timeoutMs = 15 * 60_000 }) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      env: childEnvironment(env),
      detached: process.platform !== "win32",
      stdio: ["pipe", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    let stdoutDropped = 0;
    let stderrDropped = 0;
    let firstOutputMs = null;
    const processStarted = performance.now();
    let timedOut = false;
    let killTimer;
    const timer = setTimeout(() => {
      timedOut = true;
      terminateProcessTree(child, "SIGTERM");
      killTimer = setTimeout(() => terminateProcessTree(child, "SIGKILL"), 2_000);
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
      if (firstOutputMs === null) firstOutputMs = Math.round(performance.now() - processStarted);
      const captured = captureChunk(stdout, chunk);
      stdout = captured.value;
      stdoutDropped += captured.dropped;
    });
    child.stderr.on("data", (chunk) => {
      if (firstOutputMs === null) firstOutputMs = Math.round(performance.now() - processStarted);
      const captured = captureChunk(stderr, chunk);
      stderr = captured.value;
      stderrDropped += captured.dropped;
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      clearTimeout(killTimer);
      reject(error);
    });
    child.on("close", (exitCode, signal) => {
      clearTimeout(timer);
      clearTimeout(killTimer);
      if (stdoutDropped) stdout += `\n[TRUNCATED ${stdoutDropped} BYTES]`;
      if (stderrDropped) stderr += `\n[TRUNCATED ${stderrDropped} BYTES]`;
      resolve({ exitCode, signal, stdout, stderr, timedOut, firstOutputMs });
    });

    child.stdin.on("error", () => { /* close event records provider failure */ });
    child.stdin.end(input);
  });
}

const MAX_STREAM_BYTES = 200_000;

function captureChunk(current, chunk) {
  const text = chunk.toString();
  const remaining = Math.max(0, MAX_STREAM_BYTES - Buffer.byteLength(current));
  if (!remaining) return { value: current, dropped: Buffer.byteLength(text) };
  const kept = Buffer.from(text).subarray(0, remaining).toString();
  return { value: current + kept, dropped: Buffer.byteLength(text) - Buffer.byteLength(kept) };
}

function terminateProcessTree(child, signal) {
  try {
    if (process.platform !== "win32" && child.pid) process.kill(-child.pid, signal);
    else child.kill(signal);
  } catch {
    try { child.kill(signal); } catch { /* already exited */ }
  }
}

function childEnvironment(source = process.env) {
  const allowed = [
    "PATH", "HOME", "USER", "SHELL", "TMPDIR", "LANG", "LC_ALL", "TERM",
    "COLORTERM", "NO_COLOR", "XDG_CONFIG_HOME", "CODEX_HOME",
    "CLAUDE_CONFIG_DIR", "GEMINI_HOME",
  ];
  return Object.fromEntries(allowed.filter((key) => source[key] !== undefined).map((key) => [key, source[key]]));
}

function parseProviderOutput(name, stdout) {
  if (!stdout.trim()) return { resultText: "", usage: null };

  try {
    if (name === "codex") {
      const events = stdout.trim().split("\n").map((line) => JSON.parse(line));
      const messages = events
        .filter((event) => event.type === "item.completed" && event.item?.type === "agent_message")
        .map((event) => event.item.text)
        .filter(Boolean);
      return { resultText: messages.at(-1) || stdout, usage: findUsage(events) };
    }

    const payload = JSON.parse(stdout);
    return {
      resultText: payload.result || payload.response || payload.output || stdout,
      usage: findUsage(payload),
    };
  } catch {
    return { resultText: stdout, usage: null };
  }
}

function findUsage(value) {
  if (!value || typeof value !== "object") return null;
  const interesting = ["usage", "usageMetadata", "total_cost_usd", "cost_usd"];
  for (const key of interesting) {
    if (value[key] !== undefined) {
      return typeof value[key] === "object" ? value[key] : { [key]: value[key] };
    }
  }
  for (const child of Array.isArray(value) ? value : Object.values(value)) {
    const found = findUsage(child);
    if (found) return found;
  }
  return null;
}

export function redact(value) {
  return String(value || "")
    .replace(/\b(sk-[A-Za-z0-9_-]{12,})\b/g, "[REDACTED_API_KEY]")
    .replace(/\b(xai-[A-Za-z0-9_-]{12,})\b/g, "[REDACTED_API_KEY]")
    .replace(/(Bearer\s+)[A-Za-z0-9._~-]+/gi, "$1[REDACTED_TOKEN]")
    .replace(/((?:API[_ -]?KEY|AUTH[_ -]?TOKEN|ACCESS[_ -]?TOKEN)\s*[=:]\s*)\S+/gi, "$1[REDACTED]");
}

function truncate(value, limit = 200_000) {
  const text = String(value || "");
  if (text.length <= limit) return text;
  return `${text.slice(0, limit)}\n[TRUNCATED ${text.length - limit} CHARACTERS]`;
}
