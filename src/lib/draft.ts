const PREFIX = "sitester:draft-v3";
const LEGACY_KEY = "sitester:draft-v3";

export function draftKeyFor(userId?: string | null): string {
  const uid = typeof userId === "string" && userId.trim() !== "" ? userId.trim() : "anon";
  return `${PREFIX}:${uid}`;
}

export function clearDraftFor(userId?: string | null): void {
  try {
    localStorage.removeItem(draftKeyFor(userId));
  } catch {
    /* abaikan: storage tidak tersedia */
  }
}

export function clearAllDrafts(): void {
  try {
    const doomed: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k === LEGACY_KEY || (k !== null && k.startsWith(`${PREFIX}:`))) doomed.push(k);
    }
    for (const k of doomed) localStorage.removeItem(k);
  } catch {
    /* abaikan */
  }
}

export type DraftFields = {
  featureId?: string;
  isRetest?: boolean;
  testCaseId?: string;
  result?: string;
  severity?: string;
  expected?: string;
  actual?: string;
  notes?: string;
  evidenceUrl?: string;
};

/**
 * True bila ada isian yang benar-benar diketik/dipilih pengguna. Tanggal, peran,
 * siklus, dan lingkungan punya nilai bawaan sehingga tidak dihitung.
 */
export function hasDraftContent(d: DraftFields, presetFeatureId = ""): boolean {
  return Boolean(
    d.isRetest ||
      (d.featureId && d.featureId !== presetFeatureId) ||
      d.testCaseId || d.result || d.severity ||
      d.expected || d.actual || d.notes || d.evidenceUrl,
  );
}

/** Draft tersimpan yang layak ditawarkan untuk dipulihkan, atau null. */
export function readDraft(raw: string | null, presetFeatureId = ""): DraftFields | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as DraftFields | null;
    return d && hasDraftContent(d, presetFeatureId) ? d : null;
  } catch {
    return null;
  }
}
