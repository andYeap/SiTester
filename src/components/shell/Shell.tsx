import Link from "next/link";

import type { SessionUser } from "@/lib/auth";
import SidebarController from "./SidebarController";
import { ShellHeaderBar, ShellSidebarNav, type ShellNavItem } from "./ShellNav";

const LINKS: readonly (ShellNavItem & { ketua: boolean })[] = [
  { href: "/dashboard", label: "Dashboard", section: "utama", ketua: false },
  { href: "/pengujian-baru", label: "Pengujian Baru", section: "utama", ketua: false },
  { href: "/riwayat", label: "Riwayat", section: "utama", ketua: false },
  { href: "/fitur", label: "Fitur", section: "utama", ketua: false },
  { href: "/defect", label: "Temuan", section: "utama", ketua: false },
  { href: "/ai-test", label: "AI Test", section: "ai", ketua: false },
  { href: "/ai-antrean", label: "Antrean AI", section: "ai", ketua: false },
  { href: "/ai-hasil", label: "Hasil AI", section: "ai", ketua: false },
  { href: "/proyek", label: "Proyek", section: "manajemen", ketua: true },
  { href: "/permohonan", label: "Uji Ulang", section: "manajemen", ketua: true },
  { href: "/pengguna", label: "Pengguna", section: "manajemen", ketua: true },
  { href: "/peran", label: "Peran Uji", section: "manajemen", ketua: true },
  { href: "/siklus", label: "Siklus", section: "manajemen", ketua: true },
  { href: "/impor", label: "Impor", section: "manajemen", ketua: true },
  { href: "/aktivitas", label: "Aktivitas", section: "manajemen", ketua: true },
];

export default function Shell({
  user,
  unread,
  children,
}: {
  user: SessionUser;
  unread: number;
  children: React.ReactNode;
}) {
  const isKetua = user.role === "ketua_tim";
  const items: ShellNavItem[] = LINKS.filter((link) => !link.ketua || isKetua).map(
    ({ href, label, section }) => ({ href, label, section }),
  );

  async function logout() {
    "use server";
    const { destroySession } = await import("@/lib/auth");
    const { redirect } = await import("next/navigation");
    await destroySession();
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-paper">
      <a href="#main" className="skip-link">
        Lewati ke konten
      </a>
      <SidebarController />
      <input
        id="sidebar-toggle"
        type="checkbox"
        className="peer sr-only"
        aria-label="Buka atau tutup menu"
      />

      <label
        htmlFor="sidebar-toggle"
        aria-label="Tutup menu"
        className="fixed inset-0 z-40 hidden bg-sidebar/60 peer-checked:block lg:hidden"
      />

      <aside
        id="sidebar"
        aria-label="Sidebar aplikasi"
        className="fixed inset-y-0 left-0 z-50 flex w-72 -translate-x-full flex-col border-r border-sidebar-border bg-sidebar text-white shadow-[8px_0_32px_-24px_rgba(0,0,0,0.8)] transition-transform duration-200 ease-out peer-checked:translate-x-0 lg:w-64 lg:translate-x-0"
      >
        <div className="flex h-14 shrink-0 items-center gap-3 border-b border-white/10 px-4">
          <span
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-sage text-base font-black text-white"
            aria-hidden
          >
            S
          </span>
          <div className="leading-tight">
            <Link href="/dashboard" className="text-base font-extrabold tracking-tight text-white">
              SITester
            </Link>
            <p className="text-[11px] text-sidebar-text">Pencatatan Pengujian Tim</p>
          </div>
        </div>

        <ShellSidebarNav items={items} />

        <div className="shrink-0 border-t border-white/10 px-3 py-3">
          <Link
            href="/panduan"
            className="mb-2 flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-sm font-medium text-sidebar-text transition hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 lg:min-h-8 lg:text-[13px]"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
            </svg>
            Panduan Penggunaan
          </Link>
          <div className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-3 py-2">
            <div className="min-w-0 leading-tight">
              <p className="truncate text-xs font-semibold text-white">{user.name}</p>
              <p className="text-[11px] text-sidebar-text">{isKetua ? "Ketua Tim" : "Tester"}</p>
            </div>
            <form action={logout} className="shrink-0">
              <button className="inline-flex min-h-9 items-center justify-center rounded-lg bg-white/10 px-3 py-1 text-xs font-semibold text-white transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70">
                Keluar
              </button>
            </form>
          </div>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-surface/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <label
              htmlFor="sidebar-toggle"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-muted transition hover:bg-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:hidden"
              aria-label="Buka menu"
              aria-controls="sidebar"
              aria-expanded="false"
              role="button"
              tabIndex={0}
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </label>
            <span className="text-sm font-bold tracking-tight text-ink lg:hidden">
              SITester
            </span>
          </div>

          <ShellHeaderBar items={items} unread={unread} />
        </header>

        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 focus:outline-none sm:px-6 lg:px-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
