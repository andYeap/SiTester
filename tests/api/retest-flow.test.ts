import { beforeEach, describe, expect, it } from "vitest";

import { POST as submitSession } from "@/app/api/v1/test-sessions/route";
import { PATCH as approve } from "@/app/api/v1/retest-requests/[id]/approve/route";
import { PATCH as reject } from "@/app/api/v1/retest-requests/[id]/reject/route";
import { POST as requestRetest } from "@/app/api/v1/retest-requests/route";
import { GET as canTest } from "@/app/api/v1/features/[id]/can-test/route";

import { createUser, loginAs, resetDb, uid } from "./helpers";
import { query } from "@/lib/db";
import { todayString } from "@/lib/time";

function fd(obj: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(obj)) f.set(k, v);
  return new Request("http://test/api/v1/test-sessions", { method: "POST", body: f });
}

const json = (body: unknown) =>
  new Request("http://test/x", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

async function featureId(name?: string) {
  const rows = await query<{ id: number }>(
    `INSERT INTO features (name, is_active, verified) VALUES ($1,true,true) RETURNING id`,
    [name ?? `Fitur Audit ${uid()}`],
  );
  return rows[0].id;
}

describe("alur retest", () => {
  let ketuaEmail = "";
  let testerEmail = "";
  let tester2Email = "";

  beforeEach(async () => {
    await resetDb();
    ketuaEmail = (await createUser(undefined, "ketua_tim")).email;
    testerEmail = (await createUser(undefined, "tester")).email;
    tester2Email = (await createUser(undefined, "tester")).email;
  });

  it("Pass -> blokir non-retest -> ajukan -> setujui -> retest lolos + approval terpakai", async () => {
    const fid = await featureId();
    await loginAs(testerEmail);

    let r: Response = await submitSession(
      fd({ tested_at: "2026-10-29", feature_id: String(fid), is_retest: "0", tested_as_role: "tester", result: "pass" }),
    );
    expect(r.status).toBe(201);

    r = await submitSession(
      fd({ tested_at: "2026-10-29", feature_id: String(fid), is_retest: "0", tested_as_role: "tester", result: "pass" }),
    );
    expect(r.status).toBe(422);

    r = await submitSession(
      fd({ tested_at: "2026-10-29", feature_id: String(fid), is_retest: "1", tested_as_role: "tester", result: "pass" }),
    );
    expect(r.status).toBe(422);

    r = await requestRetest(json({ feature_id: fid, tested_as_role: "tester" }));
    expect(r.status).toBe(201);
    const created = (await r.json()) as { id: number };

    r = await requestRetest(json({ feature_id: fid, tested_as_role: "tester" }));
    expect(r.status).toBe(422);

    await loginAs(ketuaEmail);
    const ap = await approve(new Request("http://test/x", { method: "PATCH" }), {
      params: Promise.resolve({ id: String(created.id) }),
    });
    expect(ap.status).toBe(200);

    await loginAs(testerEmail);
    r = await submitSession(
      fd({ tested_at: "2026-10-29", feature_id: String(fid), is_retest: "1", tested_as_role: "tester", result: "pass" }),
    );
    expect(r.status).toBe(201);

    const used = await query<{ used: boolean }>(
      `SELECT used_at IS NOT NULL AS used FROM retest_approvals WHERE feature_id = $1 ORDER BY id DESC LIMIT 1`,
      [fid],
    );
    expect(used[0].used).toBe(true);
  });

  it("Fail juga wajib approval sebelum retest", async () => {
    const fid = await featureId();
    await loginAs(testerEmail);

    let r: Response = await submitSession(
      fd({ tested_at: "2026-10-29", feature_id: String(fid), is_retest: "0", tested_as_role: "tester", result: "fail", notes: "catatan cukup panjang di sini", severity: "high" }),
    );
    expect(r.status).toBe(201);

    r = await submitSession(
      fd({ tested_at: "2026-10-29", feature_id: String(fid), is_retest: "1", tested_as_role: "tester", result: "pass" }),
    );
    expect(r.status).toBe(422);
  });

  it("peran beda tidak saling blokir; siklus baru fresh", async () => {
    const fid = await featureId();
    await query(
      `INSERT INTO test_cycles (name, is_active) VALUES ('R1',true),('R2',true) ON CONFLICT (name) DO NOTHING`,
    );
    await loginAs(testerEmail);

    let r: Response = await submitSession(
      fd({ tested_at: "2026-10-29", feature_id: String(fid), is_retest: "0", tested_as_role: "super_admin", test_cycle: "R1", result: "pass" }),
    );
    expect(r.status).toBe(201);

    r = await submitSession(
      fd({ tested_at: "2026-10-29", feature_id: String(fid), is_retest: "0", tested_as_role: "admin_instansi", test_cycle: "R1", result: "pass" }),
    );
    expect(r.status).toBe(201);

    r = await submitSession(
      fd({ tested_at: "2026-10-29", feature_id: String(fid), is_retest: "0", tested_as_role: "super_admin", test_cycle: "R2", result: "pass" }),
    );
    expect(r.status).toBe(201);
  });

  it("can-test memberi warning non-blokir untuk tester lain <24 jam", async () => {
    const fid = await featureId("Fitur W");
    await loginAs(testerEmail);
    await submitSession(
      fd({ tested_at: todayString(), feature_id: String(fid), is_retest: "0", tested_as_role: "tester", result: "fail", notes: "catatan cukup panjang sekali", severity: "low" }),
    );

    
    await loginAs(tester2Email);
    const res = await canTest(
      new Request(`http://test/api/v1/features/${fid}/can-test?is_retest=0&role=tester`),
      { params: Promise.resolve({ id: String(fid) }) },
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as { allowed: boolean; duplicateWarning: string | null };
    expect(data.allowed).toBe(true);
    expect(data.duplicateWarning).toBeTruthy();
  });
});

describe("keputusan retest", () => {
  let requestId = 0;
  const call = (route: typeof approve, body: unknown) =>
    route(json(body), { params: Promise.resolve({ id: String(requestId) }) });
  const actions = () =>
    query<{ action: string }>(
      `SELECT action FROM audit_logs WHERE target=$1 ORDER BY id`,
      [`retest_request#${requestId}`],
    ).then((rows) => rows.map((r) => r.action));

  beforeEach(async () => {
    await resetDb();
    const ketua = await createUser(undefined, "ketua_tim");
    const tester = await createUser(undefined, "tester");
    const fid = await featureId();
    await loginAs(tester.email);
    await submitSession(
      fd({ tested_at: "2026-10-29", feature_id: String(fid), tested_as_role: "tester", result: "pass" }),
    );
    const res = await requestRetest(json({ feature_id: fid, tested_as_role: "tester" }));
    requestId = ((await res.json()) as { id: number }).id;
    await loginAs(ketua.email);
  });

  it("persetujuan tercatat di jejak audit", async () => {
    expect((await call(approve, {})).status).toBe(200);
    expect(await actions()).toEqual(["retest.approve"]);
  });

  it("penolakan tercatat di jejak audit", async () => {
    expect((await call(reject, { rejection_reason: "Belum ada perbaikan." })).status).toBe(200);
    expect(await actions()).toEqual(["retest.reject"]);
  });

  it("galat database saat menyetujui tidak membocorkan pesan internal", async () => {
    const res = await call(approve, { note: "a\u0000b" });
    expect(res.status).toBe(500);
    expect(((await res.json()) as { error: string }).error).toBe(
      "Gagal memproses permohonan. Coba lagi atau hubungi administrator.",
    );
  });
});
