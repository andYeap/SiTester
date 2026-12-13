import type { AddressInfo } from "node:net";
import { createServer } from "node:http";

import { describe, expect, it } from "vitest";

import { runProbe, summarizeProbe } from "../../scripts/ai-runner-probe.mjs";
import { publicLogTail } from "../../scripts/ai-runner-redact.mjs";

async function withServer(
  headers: Record<string, string>,
  run: (url: string) => Promise<void>,
) {
  const s = createServer((_req, res) => {
    for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
    res.end("ok");
  });
  await new Promise<void>((resolve) => s.listen(0, "127.0.0.1", resolve));
  const { port } = s.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${port}/`);
  } finally {
    await new Promise<void>((resolve) => s.close(() => resolve()));
  }
}

describe("summarizeProbe", () => {
  it("menghitung error rate dan p95", () => {
    const s = summarizeProbe([
      { ok: true, status: 200, ms: 100 },
      { ok: true, status: 200, ms: 200 },
      { ok: false, status: 0, ms: 300 },
    ]);
    expect(s.total).toBe(3);
    expect(s.bad).toBe(1);
    expect(s.errorRate).toBeCloseTo(1 / 3);
    expect(s.p95).toBe(200);
  });
});

describe("runProbe", () => {
  it("keamanan lolos saat header dasar lengkap", async () => {
    await withServer(
      {
        "x-content-type-options": "nosniff",
        "x-frame-options": "DENY",
      },
      async (url) => {
        const r = await runProbe({ id: 1, goal: "cek", target_url: url, category: "keamanan" });
        expect(r.outcome).toBe("pass");
      },
    );
  });

  it("keamanan gagal tanpa header dasar", async () => {
    await withServer({}, async (url) => {
      const r = await runProbe({ id: 2, goal: "cek", target_url: url, category: "keamanan" });
      expect(r.outcome).toBe("fail");
      expect(r.severity).toBe("medium");
    });
  });

  it("stress lolos untuk server sehat", async () => {
    process.env.AI_STRESS_REQUESTS = "10";
    process.env.AI_STRESS_CONCURRENCY = "2";
    try {
      await withServer({}, async (url) => {
        const r = await runProbe({ id: 3, goal: "cek", target_url: url, category: "stress" });
        expect(r.outcome).toBe("pass");
      });
    } finally {
      delete process.env.AI_STRESS_REQUESTS;
      delete process.env.AI_STRESS_CONCURRENCY;
    }
  });
});

describe("runProbe dan redirect", () => {
  it("tidak mengikuti redirect ke alamat internal kecuali target privat diizinkan", async () => {
    let hits = 0;
    const inner = createServer((_req, res) => {
      hits += 1;
      res.end("rahasia");
    });
    await new Promise<void>((resolve) => inner.listen(0, "127.0.0.1", resolve));
    const location = `http://127.0.0.1:${(inner.address() as AddressInfo).port}/admin`;
    const outer = createServer((_req, res) => {
      res.writeHead(302, { location });
      res.end();
    });
    await new Promise<void>((resolve) => outer.listen(0, "127.0.0.1", resolve));
    const run = {
      id: 4,
      goal: "cek",
      category: "keamanan",
      target_url: `http://127.0.0.1:${(outer.address() as AddressInfo).port}/`,
    };
    try {
      const blocked = await runProbe(run);
      expect(blocked.outcome).toBe("error");
      expect(hits).toBe(0);
      await runProbe(run, { allowPrivate: true });
      expect(hits).toBe(1);
    } finally {
      await new Promise<void>((resolve) => outer.close(() => resolve()));
      await new Promise<void>((resolve) => inner.close(() => resolve()));
    }
  });
});

describe("log kegagalan runner (terbaca publik di GitHub Actions)", () => {
  const password = 'Ra"ha\\sia #1';

  it("menyamarkan kredensial, termasuk bentuk JSON dan URL", () => {
    const output = [
      `isi kolom dengan ${password}`,
      `step ${JSON.stringify({ value: password })}`,
      `GET /login?p=${encodeURIComponent(password)} user qa@contoh.id`,
    ].join("\n");
    const log = publicLogTail(output, ["qa@contoh.id", password, ""]);
    expect(log).not.toMatch(/ha\\*"?sia|ha%22|qa@contoh\.id/);
    expect(log).toContain("[redacted]");
  });

  it("menyamarkan sebelum memotong, agar sisa kata sandi tidak lolos", () => {
    const secret = "sandi-panjang-sekali-123";
    const output = `${secret}${"x".repeat(3990)}`;
    const log = publicLogTail(output, [secret], 4000);
    expect(log).not.toContain("123");
    expect(log.length).toBeLessThanOrEqual(4000);
  });
});
