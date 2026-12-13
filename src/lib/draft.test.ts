import { beforeEach, describe, expect, it, vi } from "vitest";

import { clearAllDrafts, draftKeyFor, hasDraftContent, readDraft } from "@/lib/draft";

function stubStorage() {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    get length() {
      return store.size;
    },
    key: (i: number) => [...store.keys()][i] ?? null,
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  });
}

beforeEach(() => stubStorage());

describe("draft per-pengguna", () => {
  it("key berbeda per user dan stabil", () => {
    const a = draftKeyFor("user-1");
    const b = draftKeyFor("user-2");
    expect(a).not.toBe(b);
    expect(a).toContain("user-1");
    expect(draftKeyFor("user-1")).toBe(a);
  });

  it("anon tidak menimpa user", () => {
    expect(draftKeyFor(undefined)).not.toBe(draftKeyFor("user-1"));
  });

  it("clearAllDrafts menghapus semua key sitester:draft", () => {
    localStorage.setItem("sitester:draft-v3", "x");
    localStorage.setItem(draftKeyFor("u1"), "y");
    clearAllDrafts();
    expect(localStorage.getItem("sitester:draft-v3")).toBeNull();
    expect(localStorage.getItem(draftKeyFor("u1"))).toBeNull();
  });
});

describe("isi draft", () => {
  const kosong = { testedAt: "2026-12-13", featureId: "", role: "tester", result: "", notes: "", environment: "staging" };

  it("form yang belum diisi bukan draft", () => {
    expect(hasDraftContent(kosong)).toBe(false);
    expect(hasDraftContent({ ...kosong, featureId: "7" }, "7")).toBe(false);
    expect(readDraft(JSON.stringify(kosong))).toBeNull();
    expect(readDraft("bukan json")).toBeNull();
    expect(readDraft(null)).toBeNull();
  });

  it("isian pengguna dianggap draft", () => {
    expect(hasDraftContent({ ...kosong, notes: "Tombol mati" })).toBe(true);
    expect(hasDraftContent({ ...kosong, featureId: "7" })).toBe(true);
    expect(readDraft(JSON.stringify({ ...kosong, result: "fail" }))).toMatchObject({ result: "fail" });
  });
});
