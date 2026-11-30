import { readFile } from "node:fs/promises";
import path from "node:path";

import type { Metadata } from "next";

import PanduanView from "@/components/panduan/PanduanView";

export const metadata: Metadata = {
  title: "Panduan · SITester",
};

export default async function PanduanPage() {
  const raw = await readFile(
    path.join(process.cwd(), "PANDUAN-PENGGUNAAN.md"),
    "utf8",
  );
  const markdown = raw.replace(/^# .+\r?\n/, "");

  return <PanduanView markdown={markdown} />;
}
