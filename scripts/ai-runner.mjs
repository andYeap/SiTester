#!/usr/bin/env node
// Runner eksternal untuk AI Test SITester.
// Jalankan di VPS/laptop: SITESTER_URL, AI_RUNNER_TOKEN, OPENROUTER_API_KEY.
import { spawn } from "node:child_process";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { existsSync } from "node:fs";

import { checkRunnerTarget, fallbackLoginAllowed } from "./ai-target-guard.mjs";
import { runProbe } from "./ai-runner-probe.mjs";
import { publicLogTail, redactSecrets } from "./ai-runner-redact.mjs";
import {
  collectStepScreenshots,
  isSafeShotPath,
  MAX_SHOTS,
} from "./ai-runner-shots.mjs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const API = (process.env.SITESTER_URL ?? "http://localhost:3000").replace(/\/$/, "");
const TOKEN = process.env.AI_RUNNER_TOKEN ?? "";
const PROVIDER = process.env.E2E_PROVIDER ?? "openrouter";
const DEFAULT_MODEL =
  PROVIDER === "google"
    ? "gemini-3.6-flash"
    : "nvidia/nemotron-3.5-super-vl:free";
const EXPLICIT_MODELS = String(
  process.env.E2E_MODELS ?? process.env.E2E_MODEL ?? "",
).trim();
const MODELS = (EXPLICIT_MODELS || DEFAULT_MODEL)
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
// Fallback Google hanya untuk konfigurasi tanpa model eksplisit. Kalau pengguna
// memilih satu model (mis. gemini-3.5-flash-lite), jangan diam-diam mengulang
// run dengan model lain saat kena 429 — itu menghabiskan kuota model lain.
if (PROVIDER === "google" && EXPLICIT_MODELS === "") {
  for (const fallback of ["gemini-3.6-flash", "gemini-2.5-flash"]) {
    if (!MODELS.includes(fallback)) MODELS.push(fallback);
  }
}
const MODEL = MODELS[0] ?? DEFAULT_MODEL;
const RUNNER_ID =
  process.env.AI_RUNNER_ID ?? `runner-${process.pid}-${Date.now()}`;
const ONCE = process.argv.includes("--once");
const TARGET_EMAIL = process.env.AI_TARGET_EMAIL ?? "";
const TARGET_PASSWORD = process.env.AI_TARGET_PASSWORD ?? "";

if (!TOKEN || TOKEN.length < 20) {
  console.error("AI_RUNNER_TOKEN wajib diisi (minimal 20 karakter).");
  process.exit(1);
}
if (!process.env.OPENROUTER_API_KEY && !process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
  console.error(
    "API key model wajib: OPENROUTER_API_KEY atau GOOGLE_GENERATIVE_AI_API_KEY.",
  );
  process.exit(1);
}
if (PROVIDER === "google" && !process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
  console.error("E2E_PROVIDER=google tetapi GOOGLE_GENERATIVE_AI_API_KEY kosong.");
  process.exit(1);
}
if (PROVIDER === "openrouter" && !process.env.OPENROUTER_API_KEY) {
  console.error("E2E_PROVIDER=openrouter tetapi OPENROUTER_API_KEY kosong.");
  process.exit(1);
}

async function api(path, options = {}) {
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      ...(options.headers ?? {}),
    },
  });
  return res;
}

function q(value) {
  return JSON.stringify(String(value));
}

function buildLogin(run) {
  const useLogin = run.use_login === true;
  const fallback = fallbackLoginAllowed(
    [run.target_url, run.login_url],
    process.env.AI_TARGET_ORIGINS,
  );
  const email = useLogin ? run.login_email || (fallback ? TARGET_EMAIL : "") : "";
  const password = useLogin ? run.login_password || (fallback ? TARGET_PASSWORD : "") : "";
  return {
    useLogin,
    email,
    password,
    hasCredentials: Boolean(useLogin && email && password),
    url: useLogin && run.login_url ? run.login_url : null,
    goal: run.login_goal || "login ke aplikasi dengan email {email} dan password {password}",
    emailLabel: run.login_email_label || null,
    passwordLabel: run.login_password_label || null,
    submitLabel: run.login_submit_label || null,
    successUrlContains: run.login_success_url_contains || null,
    successSelector: run.login_success_selector || null,
  };
}

function isProviderError(text) {
  return /MODEL_PROVIDER_FAILED|TEST_TIMEOUT|high demand|rate.?limit|quota|overloaded|temporarily unavailable|503|529|fetch failed|ECONNRESET|ETIMEDOUT/i.test(
    String(text ?? ""),
  );
}

function buildConfig(run, login, model = MODEL) {
  const credentials = login.hasCredentials
    ? `credentials: { target: { username: process.env.AI_RUN_EMAIL, password: process.env.AI_RUN_PASSWORD } },`
    : "";
  const providerImport =
    PROVIDER === "google"
      ? `import { google } from "@ai-sdk/google";`
      : `import { openrouter } from "@openrouter/ai-sdk-provider";`;
  const modelExpr =
    PROVIDER === "google"
      ? `google(${q(model)})`
      : `openrouter(${q(model)})`;
  return `${providerImport}
import { web } from "@e2e-dev/web";

export default {
  tests: ["tests/**/*.e2e.ts"],
  output: ".e2e",
  targets: [{ name: "target", engine: web({ viewport: { width: 1440, height: 900 } }), app: { url: ${q(run.target_url)} } }],
  agents: { default: { model: ${modelExpr} } },
  ${credentials}
  timeout: 180_000,
  workers: 1,
  reporters: ["list", "junit"],
};
`;
}

function buildTest(run, targetPath, login, allowPrivate = false) {
  let loginStep = "";
  if (login.hasCredentials) {
    const deterministic =
      login.emailLabel && login.passwordLabel && login.submitLabel;
    const urlPattern = login.successUrlContains
      ? q(login.successUrlContains)
      : "/dashboard|\\/app|\\/home|\\/pengujian|\\/riwayat/";
    const waitStep = login.successSelector
      ? `  try { await expect(screen.getByText(${q(login.successSelector)})).toBeVisible({ timeout: 30_000 }); } catch { /* lanjut: agent akan verifikasi */ }`
      : `  try { await expect(browser).not.toHaveURL(/\\/login/, { timeout: 30_000 }); } catch { /* masih di login: agent.act berikut akan menangani */ }\n  try { await expect(browser).toHaveURL(new RegExp(${urlPattern}), { timeout: 5_000 }); } catch { /* pola URL opsional */ }`;
    if (deterministic) {
      loginStep = `  {
    const target = credentials.user("target");
    await screen.getByLabel(${q(login.emailLabel)}).fill(target.username);
    await screen.getByLabel(${q(login.passwordLabel)}).fill(target.password);
    await screen.getByRole("button", ${q(login.submitLabel)}).tap();
${waitStep}
  }`;
    } else {
      loginStep = `  {
    const target = credentials.user("target");
    await agent.act(${q(login.goal)}, {
      params: { email: target.username, password: target.password },
    });
${waitStep}
  }`;
    }
    loginStep += `\n  await app.screenshot("login-berhasil");`;
  }

  const startUrl = login.useLogin && login.url ? login.url : targetPath || "/";
  const reopenTarget =
    login.useLogin && login.url && pathOf(login.url) !== (targetPath || "/")
      ? `\n  await app.open(${q(targetPath || "/")});`
      : "";

  return `import { test } from "@e2e-dev/web";
import { credentials, expect } from "e2e";
import { installEgressGuard } from "./egress-guard.mjs";

test("SITester AI run ${run.id}", async ({ app, agent, screen, browser }) => {
  await installEgressGuard(browser, { allowPrivate: ${allowPrivate ? "true" : "false"} });
  await app.open(${q(startUrl)});
${loginStep}
${reopenTarget}
  await agent.act(${q(run.goal)});
  await agent.assert(${q(run.success_criteria || "tujuan pengujian tercapai")});
  await app.screenshot("hasil-ai");
});
`;
}

function runE2e(configPath, dir, login) {
  return new Promise((resolve) => {
    const child = spawn(
      "npx",
      ["e2e", "run", "--config", configPath],
      {
        cwd: process.cwd(),
        env: {
          ...process.env,
          E2E_TELEMETRY_DISABLED: "1",
          AI_TARGET_EMAIL: TARGET_EMAIL,
          AI_TARGET_PASSWORD: TARGET_PASSWORD,
          AI_RUN_EMAIL: login.email,
          AI_RUN_PASSWORD: login.password,
        },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    let output = "";
    child.stdout.on("data", (d) => { output += d.toString(); });
    child.stderr.on("data", (d) => { output += d.toString(); });
    child.on("close", (code) => resolve({ code, output, dir }));
  });
}

function collectScreenshots(report) {
  const paths = [];
  const walk = (obj) => {
    if (!obj || typeof obj !== "object") return;
    if (Array.isArray(obj)) return obj.forEach(walk);
    if (obj.kind === "screenshot" && typeof obj.path === "string") {
      paths.push(obj.path);
    }
    Object.values(obj).forEach(walk);
  };
  walk(report?.run?.results ?? []);
  return paths;
}

async function readShot(outputDir, relPath) {
  if (!isSafeShotPath(relPath)) return null;
  const bases = [
    join(outputDir, "results"),
    outputDir,
    join(process.cwd(), ".e2e", "results"),
  ];
  for (const base of bases) {
    try {
      return await readFile(join(base, relPath));
    } catch {
      /* lanjut */
    }
  }
  return null;
}

async function collectRunShots(outputDir, report) {
  const shots = [];
  for (const entry of collectStepScreenshots(report)) {
    const buffer = await readShot(outputDir, entry.path);
    if (buffer) shots.push({ buffer, label: entry.label });
  }
  if (shots.length > 0) return shots.slice(0, MAX_SHOTS);
  const fallback = await findScreenshot(outputDir, report);
  return fallback ? [{ buffer: fallback, label: "Screenshot hasil run" }] : [];
}

async function findScreenshot(outputDir, report) {
  const candidates = collectScreenshots(report);
  const bases = [
    join(outputDir, "results"),
    outputDir,
    join(process.cwd(), ".e2e", "results"),
  ];
  for (const candidate of candidates) {
    for (const base of bases) {
      const full = join(base, candidate);
      try {
        return await readFile(full);
      } catch {
        /* lanjut */
      }
    }
  }
  // Fallback: screenshot pertama di results.
  for (const base of bases) {
    try {
      const stack = [base];
      while (stack.length) {
        const current = stack.pop();
        const entries = await readdir(current, { withFileTypes: true }).catch(() => []);
        for (const entry of entries) {
          const full = join(current, entry.name);
          if (entry.isDirectory()) stack.push(full);
          else if (/\.(png|jpe?g|webp)$/i.test(entry.name)) return await readFile(full);
        }
      }
    } catch {
      /* lanjut */
    }
  }
  return null;
}

async function uploadResult(id, data, shots = []) {
  const form = new FormData();
  form.set("outcome", data.outcome);
  if (data.notes) form.set("notes", data.notes.slice(0, 4000));
  if (data.error) form.set("error", data.error.slice(0, 4000));
  if (data.log) form.set("log", data.log.slice(0, 100_000));
  if (data.severity) form.set("severity", data.severity);
  if (shots.length > 0) {
    shots.forEach((shot, i) => {
      form.append(
        "screenshots",
        new File([shot.buffer], `shot-${i + 1}.png`, { type: "image/png" }),
      );
    });
    form.set("screenshot_labels", JSON.stringify(shots.map((shot) => shot.label)));
  }
  const res = await api(`/api/v1/ai-runs/${id}/result`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) {
    throw new Error(`Upload hasil gagal (HTTP ${res.status}): ${await res.text()}`);
  }
}

function pathOf(url) {
  try {
    const u = new URL(url);
    return `${u.pathname}${u.search}` || "/";
  } catch {
    return "/";
  }
}

function errorText(report) {
  const errors = report?.run?.errors;
  if (Array.isArray(errors) && errors.length) {
    return errors
      .map((e) => (typeof e === "string" ? e : JSON.stringify(e)))
      .join("\n")
      .slice(0, 4000);
  }
  const fails = [];
  for (const result of report?.run?.results ?? []) {
    if (result.status === "failed" || result.status === "interrupted") {
      for (const attempt of result.attempts ?? []) {
        for (const err of attempt.errors ?? []) {
          fails.push(typeof err === "string" ? err : JSON.stringify(err));
        }
      }
    }
  }
  return fails.join("\n").slice(0, 4000);
}

async function processRun(run) {
  const dir = join(".ai-runner", `run-${run.id}`);
  await mkdir(join(dir, "tests"), { recursive: true });
  const login = buildLogin(run);

  // Gerbang egress: tolak target metadata cloud / privat sebelum memakai model.
  const allowPrivate = process.env.AI_RUNNER_ALLOW_PRIVATE_TARGETS === "1";
  for (const target of [run.target_url, login.url]) {
    if (!target) continue;
    const gate = await checkRunnerTarget(target, { allowPrivate });
    if (!gate.ok) {
      // Jangan telan kegagalan pengiriman: kalau upload ini gagal, biarkan
      // menjalar ke penangan di loop() supaya tercatat dan dicoba lagi,
      // bukan diam-diam dianggap terkirim padahal run tetap macet "running".
      await uploadResult(run.id, {
        outcome: "error",
        notes: `AI: ${run.goal}`,
        error: gate.reason,
        log: `[run ${run.id}] target diblokir sebelum eksekusi: ${gate.reason}\ntarget=${run.target_url}`,
      }, null);
      console.log(`[run ${run.id}] ERROR dikirim (target diblokir)`);
      await rm(dir, { recursive: true, force: true }).catch(() => undefined);
      return;
    }
  }

  // Kategori non-fungsional: probe HTTP deterministik, tanpa model dan tanpa browser.
  if (run.category && run.category !== "fungsional") {
    let result;
    try {
      result = await runProbe(run, { allowPrivate });
    } catch (e) {
      result = {
        outcome: "error",
        error: e instanceof Error ? e.message : String(e),
        notes: `AI: ${run.goal}`,
        log: `[run ${run.id}] probe gagal: ${e instanceof Error ? e.stack ?? e.message : String(e)}`,
      };
    }
    try {
      await uploadResult(run.id, result);
      console.log(`[run ${run.id}] probe ${run.category}: ${result.outcome.toUpperCase()} dikirim`);
    } catch (e) {
      console.error(`[run ${run.id}] upload probe gagal:`, e.message);
    }
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
    return;
  }

  if (login.useLogin && !login.hasCredentials) {
    await uploadResult(run.id, {
      outcome: "error",
      notes: `AI: ${run.goal}`,
      error:
        "Login target diminta, tetapi kredensial target tidak tersedia. Isi email/password di form AI Test atau set AI_TARGET_EMAIL/AI_TARGET_PASSWORD pada runner beserta AI_TARGET_ORIGINS yang memuat origin target.",
      log: `[run ${run.id}] login diminta tanpa kredensial\ntarget=${run.target_url}\nlogin_url=${run.login_url ?? "-"}`,
    }, null);
    console.log(`[run ${run.id}] ERROR dikirim (kredensial login kosong)`);
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
    return;
  }

  const configPath = join(dir, "e2e.config.ts");
  await writeFile(
    join(dir, "tests", "ai.e2e.ts"),
    buildTest(run, pathOf(run.target_url), login, allowPrivate),
  );
  // Salin penjaga egress ke folder run agar test mengimpornya secara relatif.
  await writeFile(
    join(dir, "tests", "egress-guard.mjs"),
    await readFile(new URL("./ai-target-guard.mjs", import.meta.url), "utf8"),
  );

  // Heartbeat: perbarui claimed_at selama run jalan agar tidak dikira mati
  // dan diambil alih runner lain (reclaim 15 menit di GET /next).
  const heartbeat = setInterval(() => {
    api(`/api/v1/ai-runs/${run.id}/heartbeat`, {
      method: "POST",
      headers: { "X-Runner-Id": RUNNER_ID },
    }).catch(() => undefined);
  }, 5 * 60 * 1000);

  try {
  let execution = { code: 1, output: "", dir };
  let report = null;
  let usedModel = MODEL;
  const modelTrail = [];
  for (const model of MODELS) {
    usedModel = model;
    await writeFile(configPath, buildConfig(run, login, model));
    console.log(`[run ${run.id}] mulai: ${run.target_url} model=${model}`);
    execution = await runE2e(configPath, dir, login);
    try {
      report = JSON.parse(await readFile(join(dir, ".e2e", "report.json"), "utf8"));
    } catch {
      report = null;
    }
    const ok = execution.code === 0 && report?.run?.status === "passed";
    modelTrail.push(`${model}:${ok ? "pass" : "fail"}`);
    if (ok) break;
    const probe = `${errorText(report)}\n${execution.output.slice(-1500)}`;
    if (!isProviderError(probe)) break;
    console.error(`[run ${run.id}] provider/model gagal (${model}), coba fallback...`);
  }

  const secrets = [
    login.email,
    login.password,
    TARGET_EMAIL,
    TARGET_PASSWORD,
    process.env.AI_RUN_EMAIL ?? "",
    process.env.AI_RUN_PASSWORD ?? "",
    TOKEN,
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ?? "",
    process.env.OPENROUTER_API_KEY ?? "",
  ];
  const redact = (text) => redactSecrets(text, secrets);

  const passed =
    execution.code === 0 && report?.run?.status === "passed";
  const summary = report?.run?.summary ?? {};
  const errors = errorText(report);
  if (!passed) {
    console.error(`[run ${run.id}] e2e gagal. Output terakhir:\n${publicLogTail(execution.output, secrets)}`);
  }
  const providerFailed = !passed && isProviderError(`${errors}\n${execution.output.slice(-1500)}`);
  // Tanpa report, kegagalan pasti di sisi infra/runner (crash sebelum report
  // tertulis), bukan verdict terhadap aplikasi target.
  const outcome = passed ? "pass" : report === null || providerFailed ? "error" : "fail";
  const diagnostic = passed ? "" : errors || publicLogTail(execution.output, secrets, 1500);
  const notes = passed
    ? `AI: ${run.goal}${run.success_criteria ? ` — kriteria: ${run.success_criteria}` : ""} (${summary.executed ?? 0} test lulus)`
    : `AI: ${run.goal}${run.success_criteria ? ` — kriteria: ${run.success_criteria}` : ""}${diagnostic ? `\nDiagnostik: ${redact(diagnostic)}` : ""}`;

  const shots = await collectRunShots(join(dir, ".e2e"), report);
  const runnerLog = [
    `[run ${run.id}] target=${run.target_url}`,
    `provider=${PROVIDER} model=${usedModel} trail=${modelTrail.join(" -> ")}`,
    `use_login=${login.useLogin} login_url=${login.url ?? "-"} credentials=${login.hasCredentials ? "ada" : "tidak"}`,
    "",
    redact(execution.output),
    report ? `\nREPORT:\n${redact(JSON.stringify(report, null, 2))}` : "",
  ].join("\n");

  try {
    await uploadResult(run.id, {
      outcome,
      notes: redact(notes),
      error: report ? redact(errors) || null : publicLogTail(execution.output, secrets),
      severity: passed ? null : "medium",
      log: runnerLog,
    }, shots);
    console.log(`[run ${run.id}] ${passed ? "PASS" : outcome === "error" ? "ERROR" : "FAIL"} dikirim`);
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
  } finally {
    clearInterval(heartbeat);
  }
}

async function loop() {
  while (true) {
    let res;
    try {
      res = await api("/api/v1/ai-runs/next", {
        headers: { "X-Runner-Id": RUNNER_ID },
      });
    } catch (e) {
      console.error("Gagal menghubungi SITester:", e.message);
      if (ONCE) process.exit(1);
      await new Promise((r) => setTimeout(r, 10_000));
      continue;
    }

    if (res.status === 204) {
      if (ONCE) {
        console.log("Tidak ada antrean.");
        return;
      }
      await new Promise((r) => setTimeout(r, 5000));
      continue;
    }
    if (!res.ok) {
      console.error("Ambil antrean gagal:", res.status, await res.text());
      if (ONCE) process.exit(1);
      await new Promise((r) => setTimeout(r, 10_000));
      continue;
    }

    const { run } = await res.json();
    try {
      await processRun(run);
    } catch (e) {
      console.error(`[run ${run.id}] error:`, e.message);
      await uploadResult(run.id, {
        outcome: "error",
        error: e.message,
        log: `[run ${run.id}] exception: ${e.stack ?? e.message}`,
      }, null).catch(() => undefined);
    }
    if (ONCE) return;
  }
}

await loop();
