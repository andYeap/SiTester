import { beforeEach, describe, expect, it } from "vitest";

import { PATCH as updateDefect } from "@/app/api/v1/defects/[id]/route";

import { createUser, loginAs, resetDb } from "./helpers";
import { query } from "@/lib/db";

function patchBody(id: number, body: Record<string, unknown>) {
  return updateDefect(
    new Request("http://test/x", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: String(id) }) },
  );
}

function patch(id: number, status: string) {
  return patchBody(id, { status });
}

describe("defect transition", () => {
  beforeEach(async () => {
    await resetDb();
  });

  it("open→closed dan fixed→closed ditolak; hanya verified→closed", async () => {
    const tester = await createUser(undefined, "tester");
    const ketua = await createUser(undefined, "ketua_tim");
    await loginAs(tester.email);
    const f = await query<{ id: number }>(
      `INSERT INTO features (name, is_active, verified) VALUES ('F-defect',true,true) RETURNING id`,
    );
    const d1 = await query<{ id: number }>(
      `INSERT INTO defects (feature_id, title, status, created_by) VALUES ($1,'D1','open',$2) RETURNING id`,
      [f[0].id, tester.id],
    );
    // open -> closed harus 422
    let r = await patch(d1[0].id, "closed");
    expect(r.status).toBe(422);

    // open -> fixed ok
    r = await patch(d1[0].id, "fixed");
    expect(r.status).toBe(200);

    // fixed -> closed harus 422
    r = await patch(d1[0].id, "closed");
    expect(r.status).toBe(422);

    // fixed -> verified oleh tester ditolak 403, oleh ketua ok
    r = await patch(d1[0].id, "verified");
    expect(r.status).toBe(403);
    await loginAs(ketua.email);
    r = await patch(d1[0].id, "verified");
    expect(r.status).toBe(200);

    // verified -> closed ok
    r = await patch(d1[0].id, "closed");
    expect(r.status).toBe(200);
  });

  it("tester lain tidak boleh mengubah defect milik tester pertama", async () => {
    const owner = await createUser(undefined, "tester");
    const other = await createUser(undefined, "tester");
    const ketua = await createUser(undefined, "ketua_tim");
    const f = await query<{ id: number }>(
      `INSERT INTO features (name, is_active, verified) VALUES ('F-owner',true,true) RETURNING id`,
    );
    const d = await query<{ id: number }>(
      `INSERT INTO defects (feature_id, title, status, created_by) VALUES ($1,'D-owner','open',$2) RETURNING id`,
      [f[0].id, owner.id],
    );

    const notePatch = (note: string) =>
      updateDefect(
        new Request("http://test/x", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ note }),
        }),
        { params: Promise.resolve({ id: String(d[0].id) }) },
      );

    await loginAs(other.email);
    expect((await notePatch("diubah tester lain")).status).toBe(403);

    await loginAs(ketua.email);
    expect((await notePatch("diubah ketua")).status).toBe(200);
  });

  it("detail defect bisa diisi dan dikosongkan tanpa menimpa verifikator", async () => {
    const tester = await createUser(undefined, "tester");
    const verifier = await createUser(undefined, "ketua_tim");
    await loginAs(tester.email);
    const f = await query<{ id: number }>(
      `INSERT INTO features (name, is_active, verified) VALUES ('F-detail',true,true) RETURNING id`,
    );
    const d = await query<{ id: number }>(
      `INSERT INTO defects (feature_id, title, status, created_by) VALUES ($1,'D-detail','open',$2) RETURNING id`,
      [f[0].id, tester.id],
    );

    await loginAs(verifier.email);
    expect((await patch(d[0].id, "fixed")).status).toBe(200);
    expect((await patch(d[0].id, "verified")).status).toBe(200);

    await loginAs(tester.email);
    expect(
      (
        await patchBody(d[0].id, {
          assignee: "Budi",
          fix_reference: "FIX-1",
          note: "Catatan perbaikan",
        })
      ).status,
    ).toBe(200);

    const filled = await query<{
      assignee: string | null;
      fix_reference: string | null;
      note: string | null;
      verified_by: string | null;
    }>(`SELECT assignee, fix_reference, note, verified_by FROM defects WHERE id=$1`, [
      d[0].id,
    ]);
    expect(filled[0].assignee).toBe("Budi");
    expect(filled[0].fix_reference).toBe("FIX-1");
    expect(filled[0].note).toBe("Catatan perbaikan");
    expect(filled[0].verified_by).toBe(verifier.id);

    expect(
      (await patchBody(d[0].id, { assignee: "", fix_reference: "", note: "" }))
        .status,
    ).toBe(200);
    const cleared = await query<{
      assignee: string | null;
      fix_reference: string | null;
      note: string | null;
      verified_by: string | null;
    }>(`SELECT assignee, fix_reference, note, verified_by FROM defects WHERE id=$1`, [
      d[0].id,
    ]);
    expect(cleared[0].assignee).toBeNull();
    expect(cleared[0].fix_reference).toBeNull();
    expect(cleared[0].note).toBeNull();
    expect(cleared[0].verified_by).toBe(verifier.id);
  });
});
