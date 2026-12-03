"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type ShellNavItem = {
  href: string;
  label: string;
  section: "utama" | "ai" | "manajemen";
};

function isActive(pathname: string | null, href: string) {
  if (!pathname) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavIcon({ href }: { href: string }) {
  const props = {
    width: 17,
    height: 17,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.85,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className: "shrink-0",
    "aria-hidden": true as const,
  };

  switch (href) {
    case "/dashboard":
      return (
        <svg {...props}>
          <rect x="3" y="3" width="7" height="9" rx="1.5" />
          <rect x="14" y="3" width="7" height="5" rx="1.5" />
          <rect x="14" y="12" width="7" height="9" rx="1.5" />
          <rect x="3" y="16" width="7" height="5" rx="1.5" />
        </svg>
      );
    case "/pengujian-baru":
      return (
        <svg {...props}>
          <rect x="8" y="2" width="8" height="4" rx="1" />
          <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
          <path d="M12 11v6M9 14h6" />
        </svg>
      );
    case "/riwayat":
      return (
        <svg {...props}>
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <path d="M3 3v5h5" />
          <path d="M12 7v5l3 2" />
        </svg>
      );
    case "/fitur":
      return (
        <svg {...props}>
          <path d="M12 2 2 7l10 5 10-5-10-5Z" />
          <path d="m2 17 10 5 10-5" />
          <path d="m2 12 10 5 10-5" />
        </svg>
      );
    case "/defect":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v4" />
          <path d="M12 16h.01" />
        </svg>
      );
    case "/ai-test":
      return (
        <svg {...props}>
          <path d="m12 3 1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8L12 3Z" />
          <path d="M5 17l.9 2.1L8 20l-2.1.9L5 23l-.9-2.1L2 20l2.1-.9L5 17Z" />
        </svg>
      );
    case "/ai-antrean":
      return (
        <svg {...props}>
          <path d="M8 6h13M8 12h13M8 18h13" />
          <path d="M3 6h.01M3 12h.01M3 18h.01" />
        </svg>
      );
    case "/ai-hasil":
      return (
        <svg {...props}>
          <path d="M9 11l3 3L22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
      );
    case "/proyek":
      return (
        <svg {...props}>
          <path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z" />
        </svg>
      );
    case "/permohonan":
      return (
        <svg {...props}>
          <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
          <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
          <path d="M16 16h5v5" />
        </svg>
      );
    case "/pengguna":
      return (
        <svg {...props}>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case "/peran":
      return (
        <svg {...props}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
        </svg>
      );
    case "/siklus":
      return (
        <svg {...props}>
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      );
    case "/impor":
      return (
        <svg {...props}>
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="17 8 12 3 7 8" />
          <line x1="12" y1="3" x2="12" y2="15" />
        </svg>
      );
    case "/aktivitas":
      return (
        <svg {...props}>
          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
        </svg>
      );
    default:
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="3" />
        </svg>
      );
  }
}

const linkBase =
  "group flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 lg:min-h-[34px] lg:py-1.5 lg:text-[13px]";
const linkActive = "bg-selected font-semibold text-sidebar shadow-sm";
const linkIdle = "text-sidebar-text hover:bg-white/10 hover:text-white";

function SidebarLink({
  item,
  active,
}: {
  item: ShellNavItem;
  active: boolean;
}) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={`${linkBase} ${active ? linkActive : linkIdle}`}
    >
      <NavIcon href={item.href} />
      <span className="flex-1 truncate">{item.label}</span>
    </Link>
  );
}

const SECTIONS: { key: ShellNavItem["section"]; label: string }[] = [
  { key: "utama", label: "Utama" },
  { key: "ai", label: "AI Test" },
  { key: "manajemen", label: "Manajemen" },
];

export function ShellSidebarNav({
  items,
}: {
  items: readonly ShellNavItem[];
}) {
  const pathname = usePathname();

  const groups = SECTIONS.map((s) => ({
    ...s,
    entries: items.filter((item) => item.section === s.key),
  })).filter((group) => group.entries.length > 0);

  return (
    <nav className="flex-1 overflow-y-auto px-3 py-2" aria-label="Navigasi utama">
      {groups.map((group) => (
        <div key={group.key} className="pb-1.5">
          <p className="px-3 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-sidebar-muted">
            {group.label}
          </p>
          <div className="space-y-0.5">
            {group.entries.map((item) => (
              <SidebarLink
                key={`${group.key}-${item.href}`}
                item={item}
                active={isActive(pathname, item.href)}
              />
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
}

export function ShellHeaderBar({
  items,
  unread,
}: {
  items: readonly ShellNavItem[];
  unread: number;
}) {
  const pathname = usePathname();
  const notifActive = isActive(pathname, "/notifikasi");
  const current =
    pathname === "/notifikasi"
      ? "Notifikasi"
      : pathname === "/panduan"
        ? "Panduan"
        : items.find((item) => isActive(pathname, item.href))?.label ?? null;

  return (
    <div className="flex flex-1 items-center justify-between gap-3">
      <div className="hidden min-w-0 items-center gap-2 text-sm lg:flex">
        {current && (
          <span className="truncate font-semibold text-ink">{current}</span>
        )}
      </div>

      <div className="ml-auto flex items-center gap-2">
        {pathname !== "/pengujian-baru" && (
          <Link
            href="/pengujian-baru"
            className="hidden min-h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-semibold text-surface shadow-sm transition hover:bg-primary-strong focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:inline-flex"
          >
            + Pengujian Baru
          </Link>
        )}
        <Link
          href="/notifikasi"
          aria-current={notifActive ? "page" : undefined}
          aria-label={unread > 0 ? `Notifikasi, ${unread} belum dibaca` : "Notifikasi"}
          className={`icon-btn ${
            notifActive
              ? "bg-primary text-white"
              : "text-muted hover:bg-soft hover:text-ink"
          }`}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
            <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
          </svg>
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[11px] font-bold text-white shadow">
              {unread}
            </span>
          )}
        </Link>
      </div>
    </div>
  );
}
