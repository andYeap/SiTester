import { beforeEach, describe, expect, it } from "vitest";

import { GET as exportCsv } from "@/app/api/v1/export/csv/route";
import { PATCH as correctSession } from "@/app/api/v1/test-sessions/[id]/route";
import { DELETE as deleteCycle } from "@/app/api/v1/test-cycles/[id]/route";
import { DELETE as deleteRole } from "@/app/api/v1/testing-roles/[name]/route";
import { GET as canTest } from "@/app/api/v1/features/[id]/can-test/route";
import { DELETE as deleteFeature } from "@/app/api/v1/features/[id]/route";
import { POST as requestRetest } from "@/app/api/v1/retest-requests/route";
import { GET as listSessions, POST as submitSession } from "@/app/api/v1/test-sessions/route";
import { PUT as updateUser } from "@/app/api/v1/users/[id]/route";
import { addDays, todayString } from "@/lib/time";
import { safeRedirectPath } from "@/lib/validation";

import { createUser, loginAs, resetDb, uid } from "./helpers";
import { query } from "@/lib/db";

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
    [name ?? `Regresi ${uid()}`],
  );
  return rows[0].id;
}

describe("regression: validasi filter riwayat", () => {
  beforeEach(async () => {
    await resetDb();
    const ketua = await createUser(undefined, "ketua_tim");
    await loginAs(ketua.email);
  });

  it("filter tidak valid ditolak 422, bukan 500", async () => {
    const cases = [
      "dari=abc",
      "sampai=2026-02-30",
      "user_id=not-a-uuid",
      "feature_id=abc",
      "dari=2026-10-10&sampai=2026-10-01",
    ];

    for (const qs of cases) {
      const res = await listSessions(
        new Request(`http://test/api/v1/test-sessions?${qs}`),
      );
      expect(res.status, qs).toBe(422);
      const body = (await res.json()) as { error: string };
      expect(body.error).toMatch(/tidak valid/i);
    }

    const csv = await exportCsv(new Request("http://test/api/v1/export/csv?dari=abc"));
    expect(csv.status).toBe(422);
  });

  it("tanggal mustahil ditolak dengan pesan ramah (bukan error DB)", async () => {
    const tester = await createUser(undefined, "tester");
    await loginAs(tester.email);
    const fid = await featureId();

    const res = await submitSession(
      fd({
        tested_at: "2026-02-30",
        feature_id: String(fid),
        is_retest: "0",
        tested_as_role: "tester",
        result: "pass",
      }),
    );
    expect(res.status).toBe(422);
    const body = (await res.json()) as { error: string };
    expect(body.error).toContain("tidak valid");
    expect(body.error).not.toContain("date/time field");
  });

  it("tanggal masa depan tetap ditolak", async () => {
    const tester = await createUser(undefined, "tester");
    await loginAs(tester.email);
    const fid = await featureId();

    const res = await submitSession(
      fd({
        tested_at: addDays(todayString(), 1),
        feature_id: String(fid),
        is_retest: "0",
        tested_as_role: "tester",
        result: "pass",
      }),
    );
    expect(res.status).toBe(422);
    expect(((await res.json()) as { error: string }).error).toContain(
      "masa depan",
    );
  });
});

describe("regression: CSV formula injection", () => {
  it("sel yang diawali '=' dinetralkan", async () => {
    await resetDb();
    const ketua = await createUser(undefined, "ketua_tim");
    const fid = await featureId();
    await query(
      `INSERT INTO test_sessions (user_id, feature_id, tested_at, result, notes, tested_as_role)
       VALUES ($1,$2,CURRENT_DATE,'pass',$3,'tester')`,
      [ketua.id, fid, '=HYPERLINK("http://evil.test")'],
    );
    await loginAs(ketua.email);

    const res = await exportCsv(new Request("http://test/api/v1/export/csv"));
    const body = await res.text();
    expect(body).toContain(`"'=HYPERLINK`);
    expect(body).not.toContain(`"=HYPERLINK`);
  });
});

describe("regression: permohonan retest harus relevan", () => {
  it("fitur belum diuji ditolak; fitur Gagal tetap boleh dimohonkan", async () => {
    await resetDb();
    const tester = await createUser(undefined, "tester");
    await loginAs(tester.email);
    const fid = await featureId();

    let res = await requestRetest(
      json({ feature_id: fid, tested_as_role: "tester" }),
    );
    expect(res.status).toBe(422);

    await query(
      `INSERT INTO test_sessions (user_id, feature_id, tested_at, result, tested_as_role)
       VALUES ($1,$2,CURRENT_DATE,'fail','tester')`,
      [tester.id, fid],
    );
    res = await requestRetest(json({ feature_id: fid, tested_as_role: "tester" }));
    expect(res.status).toBe(201);
  });

  it("fitur Pass boleh dimohonkan dan mengembalikan id", async () => {
    await resetDb();
    const tester = await createUser(undefined, "tester");
    await loginAs(tester.email);
    const fid = await featureId();
    await query(
      `INSERT INTO test_sessions (user_id, feature_id, tested_at, result, tested_as_role)
       VALUES ($1,$2,CURRENT_DATE,'pass','tester')`,
      [tester.id, fid],
    );

    const res = await requestRetest(
      json({ feature_id: fid, tested_as_role: "tester" }),
    );
    expect(res.status).toBe(201);
    const body = (await res.json()) as { id: number };
    expect(Number.isInteger(body.id)).toBe(true);

    const dup = await requestRetest(
      json({ feature_id: fid, tested_as_role: "tester" }),
    );
    expect(dup.status).toBe(422);
  });
});

describe("regression: ID path tidak valid", () => {
  it("ID non-numerik menghasilkan 404, bukan error DB", async () => {
    await resetDb();
    const ketua = await createUser(undefined, "ketua_tim");
    await loginAs(ketua.email);

    const canTestRes = await canTest(
      new Request("http://test/api/v1/features/abc/can-test"),
      { params: Promise.resolve({ id: "abc" }) },
    );
    expect(canTestRes.status).toBe(404);

    const deleteRes = await deleteFeature(
      new Request("http://test/api/v1/features/abc", { method: "DELETE" }),
      { params: Promise.resolve({ id: "abc" }) },
    );
    expect(deleteRes.status).toBe(404);
  });
});

describe("regression: keamanan akun", () => {
  it("ganti password mencabut semua sesi pengguna", async () => {
    await resetDb();
    const tester = await createUser(undefined, "tester");
    const ketua = await createUser(undefined, "ketua_tim");
    await loginAs(tester.email);

    await loginAs(ketua.email);
    const res = await updateUser(
      new Request("http://test/x", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: "password-baru-123" }),
      }),
      { params: Promise.resolve({ id: tester.id }) },
    );
    expect(res.status).toBe(200);

    const rows = await query<{ n: string }>(
      `SELECT count(*)::text AS n FROM sessions WHERE user_id=$1`,
      [tester.id],
    );
    expect(rows[0].n).toBe("0");
  });

  it("redirect setelah login hanya boleh path internal", () => {
    expect(safeRedirectPath("//evil.test")).toBe("/dashboard");
    expect(safeRedirectPath("https://evil.test")).toBe("/dashboard");
    expect(safeRedirectPath("/\\evil.test")).toBe("/dashboard");
    expect(safeRedirectPath("/riwayat?x=1")).toBe("/riwayat?x=1");
    expect(safeRedirectPath(null)).toBe("/dashboard");
  });
});

describe("regression: pending retest per peran", () => {
  it("pending peran lain tidak dihitung untuk peran ini", async () => {
    await resetDb();
    const tester = await createUser(undefined, "tester");
    await loginAs(tester.email);
    const fid = await featureId();
    await query(
      `INSERT INTO retest_requests (user_id, feature_id, tested_as_role, status)
       VALUES ($1,$2,'tester','pending')`,
      [tester.id, fid],
    );

    const own = await canTest(
      new Request(`http://test/api/v1/features/${fid}/can-test?role=tester`),
      { params: Promise.resolve({ id: String(fid) }) },
    );
    expect(((await own.json()) as { hasPendingRequest: boolean }).hasPendingRequest).toBe(true);

    const other = await canTest(
      new Request(`http://test/api/v1/features/${fid}/can-test?role=super_admin`),
      { params: Promise.resolve({ id: String(fid) }) },
    );
    expect(((await other.json()) as { hasPendingRequest: boolean }).hasPendingRequest).toBe(false);
  });
});

const idParam = (id: number | string) => ({ params: Promise.resolve({ id: String(id) }) });

describe("regression: koreksi riwayat mengikuti aturan Gagal", () => {
  let ketua = "";
  let sessionId = 0;

  beforeEach(async () => {
    await resetDb();
    ketua = (await createUser(undefined, "ketua_tim")).email;
    const tester = await createUser(undefined, "tester");
    await loginAs(tester.email);
    const res = await submitSession(
      fd({ tested_at: todayString(), feature_id: String(await featureId()), tested_as_role: "tester", result: "pass", severity: "high" }),
    );
    sessionId = ((await res.json()) as { sessionId: number }).sessionId;
    await loginAs(ketua);
  });

  const defects = () =>
    query<{ severity: string; status: string }>(
      `SELECT severity, status FROM defects WHERE session_id=$1`,
      [sessionId],
    );

  it("hasil Berhasil tidak menyimpan tingkat urgensi", async () => {
    const rows = await query<{ severity: string | null }>(
      `SELECT severity FROM test_sessions WHERE id=$1`,
      [sessionId],
    );
    expect(rows[0].severity).toBeNull();
  });

  it("ubah ke Gagal tanpa urgensi atau catatan ditolak", async () => {
    for (const body of [
      { result: "fail", notes: "Tombol simpan tidak merespons." },
      { result: "fail", severity: "high", notes: "singkat" },
    ]) {
      const res = await correctSession(json(body), idParam(sessionId));
      expect(res.status, JSON.stringify(body)).toBe(422);
    }
    expect(await defects()).toHaveLength(0);
  });

  it("ubah ke Gagal membuat satu temuan, dan koreksi urgensi ikut ke temuan", async () => {
    const notes = "Tombol simpan tidak merespons.";
    expect((await correctSession(json({ result: "fail", severity: "low", notes }), idParam(sessionId))).status).toBe(200);
    expect(await defects()).toEqual([{ severity: "low", status: "open" }]);

    expect((await correctSession(json({ severity: "high" }), idParam(sessionId))).status).toBe(200);
    expect(await defects()).toEqual([{ severity: "high", status: "open" }]);
  });
});

describe("regression: hapus data master yang masih dirujuk tidak boleh 500", () => {
  let testerId = "";
  let fid = 0;
  let cycle = "";
  let cycleId = 0;
  let role = "";

  beforeEach(async () => {
    await resetDb();
    testerId = (await createUser(undefined, "tester")).id;
    await loginAs((await createUser(undefined, "ketua_tim")).email);
    fid = await featureId();
    cycle = `Siklus ${uid()}`;
    cycleId = (await query<{ id: number }>(`INSERT INTO test_cycles (name) VALUES ($1) RETURNING id`, [cycle]))[0].id;
    role = `peran_${uid()}`;
    await query(`INSERT INTO testing_roles (name, label) VALUES ($1,$1)`, [role]);
    await query(
      `INSERT INTO ai_test_runs (created_by, target_url, goal, feature_id, tested_as_role, test_cycle, status)
       VALUES ($1,'https://example.test/','cek login',$2,$3,$4,'cancelled')`,
      [testerId, fid, role, cycle],
    );
  });

  const del = () => new Request("http://test/x", { method: "DELETE" });

  it("fitur yang punya run AI ditolak 422", async () => {
    expect((await deleteFeature(del(), idParam(fid))).status).toBe(422);
  });

  it("siklus yang dipakai run AI ditolak 422", async () => {
    expect((await deleteCycle(del(), idParam(cycleId))).status).toBe(422);
  });

  it("peran yang dipakai run AI ditolak 422", async () => {
    const res = await deleteRole(del(), { params: Promise.resolve({ name: role }) });
    expect(res.status).toBe(422);
  });
});

describe("regression: kebocoran error, audit, dan skema", () => {
  beforeEach(async () => {
    await resetDb();
  });

  it("id fitur di luar jangkauan ditolak tanpa membocorkan pesan database", async () => {
    await loginAs((await createUser(undefined, "tester")).email);
    const res = await requestRetest(json({ feature_id: 1e20, tested_as_role: "tester" }));
    expect(res.status).toBe(422);
    expect(((await res.json()) as { error: string }).error).toBe("Fitur tidak valid.");
  });

  it("kata sandi kosong saat ubah pengguna tidak dicatat sebagai ganti sandi", async () => {
    const target = await createUser(undefined, "tester");
    await loginAs((await createUser(undefined, "ketua_tim")).email);
    await updateUser(json({ name: "Nama Baru", password: "" }), idParam(target.id));
    const rows = await query<{ changes: { password_changed: boolean } }>(
      `SELECT changes FROM audit_logs WHERE action='users.update' AND target=$1`,
      [target.email],
    );
    expect(rows[0].changes.password_changed).toBe(false);
  });

  it("skema test sama ketatnya dengan migrasi: hasil bug dan urgensi critical ditolak", async () => {
    const user = await createUser(undefined, "tester");
    const fid = await featureId();
    for (const [result, severity] of [["bug", "high"], ["fail", "critical"]]) {
      await expect(
        query(
          `INSERT INTO test_sessions (user_id, feature_id, tested_at, result, severity) VALUES ($1,$2,current_date,$3,$4)`,
          [user.id, fid, result, severity],
        ),
      ).rejects.toMatchObject({ code: "23514" });
    }
  });
});
