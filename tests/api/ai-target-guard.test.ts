import type { LookupAddress } from "node:dns";
import { describe, expect, it } from "vitest";

import {
  checkRunnerTarget,
  fallbackLoginAllowed,
  installEgressGuard,
  ipIsPrivateOrReserved,
} from "../../scripts/ai-target-guard.mjs";

const pub = async (): Promise<LookupAddress[]> => [
  { address: "93.184.216.34", family: 4 },
];
const priv = async (): Promise<LookupAddress[]> => [
  { address: "192.168.1.10", family: 4 },
];
const loop = async (): Promise<LookupAddress[]> => [
  { address: "127.0.0.1", family: 4 },
];
const meta = async (): Promise<LookupAddress[]> => [
  { address: "169.254.169.254", family: 4 },
];

describe("penjaga egress runner", () => {
  it("mengenali IP privat dan reserved", () => {
    expect(ipIsPrivateOrReserved("10.0.0.5")).toBe(true);
    expect(ipIsPrivateOrReserved("172.16.9.1")).toBe(true);
    expect(ipIsPrivateOrReserved("172.32.0.1")).toBe(false);
    expect(ipIsPrivateOrReserved("192.168.0.1")).toBe(true);
    expect(ipIsPrivateOrReserved("127.0.0.1")).toBe(true);
    expect(ipIsPrivateOrReserved("169.254.10.20")).toBe(true);
    expect(ipIsPrivateOrReserved("8.8.8.8")).toBe(false);
    expect(ipIsPrivateOrReserved("::1")).toBe(true);
    expect(ipIsPrivateOrReserved("::ffff:10.1.2.3")).toBe(true);
    expect(ipIsPrivateOrReserved("::ffff:8.8.8.8")).toBe(false);
  });

  it("selalu memblokir metadata cloud", async () => {
    const r = await checkRunnerTarget("http://169.254.169.254/", {
      dnsLookup: meta,
      allowPrivate: true,
    });
    expect(r.ok).toBe(false);
  });

  it("memblokir IP privat kecuali diizinkan", async () => {
    const blocked = await checkRunnerTarget("http://intranet.local/", {
      dnsLookup: priv,
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.reason).toContain("AI_RUNNER_ALLOW_PRIVATE_TARGETS=1");

    const allowed = await checkRunnerTarget("http://intranet.local/", {
      dnsLookup: priv,
      allowPrivate: true,
    });
    expect(allowed.ok).toBe(true);
  });

  it("melewatkan host publik dan menolak URL/host rusak", async () => {
    expect((await checkRunnerTarget("https://example.test/", { dnsLookup: pub })).ok).toBe(true);
    expect((await checkRunnerTarget("http://localhost:3000/", { dnsLookup: loop })).ok).toBe(false);
    expect((await checkRunnerTarget("javascript:alert(1)", { dnsLookup: pub })).ok).toBe(false);
    expect(
      (
        await checkRunnerTarget("https://tidak-ada.invalid/", {
          dnsLookup: async () => {
            throw new Error("ENOTFOUND");
          },
        })
      ).ok,
    ).toBe(false);
  });

  it("memblokir IPv6 literal loopback", async () => {
    const r = await checkRunnerTarget("http://[::1]/", {
      dnsLookup: async (): Promise<LookupAddress[]> => [
        { address: "::1", family: 6 },
      ],
    });
    expect(r.ok).toBe(false);
  });
});

/** Browser palsu: hanya merekam handler route agar keputusan egress bisa diuji tanpa Chromium. */
function fakeBrowser() {
  let handler: ((route: unknown) => Promise<void>) | null = null;
  let pattern = "";
  return {
    browser: {
      route: async (p: string, h: (route: unknown) => Promise<void>) => {
        pattern = p;
        handler = h;
      },
    },
    pattern: () => pattern,
    async run(url: string) {
      let result = "";
      await handler?.({
        request: { url },
        continue: async () => {
          result = "continue";
        },
        abort: async () => {
          result = "abort";
        },
      });
      return result;
    },
  };
}

describe("penjaga egress per-request di browser", () => {
  it("memasang route catch-all dan memeriksa setiap request, bukan hanya target awal", async () => {
    const fake = fakeBrowser();
    await installEgressGuard(fake.browser, { dnsLookup: pub });
    expect(fake.pattern()).toBe("**/*");
    expect(await fake.run("https://example.test/halaman")).toBe("continue");
    expect(await fake.run("http://169.254.169.254/latest/meta-data/")).toBe("abort");
    expect(await fake.run("http://192.168.1.10/admin")).toBe("abort");
    expect(await fake.run("data:text/html,halo")).toBe("continue");
  });

  it("tetap memblokir metadata saat target privat diizinkan", async () => {
    const fake = fakeBrowser();
    await installEgressGuard(fake.browser, { dnsLookup: priv, allowPrivate: true });
    expect(await fake.run("http://intranet.local/dashboard")).toBe("continue");
    expect(await fake.run("http://169.254.169.254/latest/meta-data/")).toBe("abort");
  });
});

describe("regresi: alamat privat yang ditulis dalam bentuk IPv6", () => {
  it("memblokir bentuk yang dinormalisasi URL parser", async () => {
    for (const url of [
      "http://[::ffff:127.0.0.1]/",
      "http://[::ffff:10.0.0.1]/",
      "http://[64:ff9b::7f00:1]/",
      "http://[2002:7f00:1::]/",
      "http://100.64.0.1/",
      "http://metadata.google.internal./",
    ]) {
      expect((await checkRunnerTarget(url, { dnsLookup: loop })).ok, url).toBe(false);
    }
    expect((await checkRunnerTarget("http://[::ffff:8.8.8.8]/", { dnsLookup: pub })).ok).toBe(true);
  });

  it("metadata cloud tetap diblokir walau target privat diizinkan", async () => {
    const r = await checkRunnerTarget("http://[::ffff:169.254.169.254]/", { allowPrivate: true });
    expect(r.ok).toBe(false);
  });
});

describe("kredensial cadangan runner", () => {
  const origins = "https://app.test, https://staging.app.test:8443";

  it("hanya dipakai bila semua URL ada di daftar origin yang diizinkan", () => {
    expect(fallbackLoginAllowed(["https://app.test/masuk", null], origins)).toBe(true);
    expect(fallbackLoginAllowed(["https://staging.app.test:8443/x"], origins)).toBe(true);
    expect(fallbackLoginAllowed(["https://app.test.evil.example/"], origins)).toBe(false);
    expect(fallbackLoginAllowed(["https://app.test/", "https://evil.example/login"], origins)).toBe(false);
    expect(fallbackLoginAllowed(["http://app.test/"], origins)).toBe(false);
  });

  it("mati bila daftar origin kosong", () => {
    expect(fallbackLoginAllowed(["https://app.test/"], "")).toBe(false);
    expect(fallbackLoginAllowed(["https://app.test/"], undefined)).toBe(false);
  });
});
