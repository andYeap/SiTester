import { isValidElement, type ReactNode } from "react";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return textOf(node.props.children);
  }
  return "";
}

function imageSrc(src: string | Blob | undefined) {
  if (typeof src !== "string") return undefined;
  return src.startsWith("public/") ? `/${src.slice("public/".length)}` : src;
}

const components: Components = {
  h2({ children }) {
    return <h2 id={slugify(textOf(children))}>{children}</h2>;
  },
  h3({ children }) {
    return <h3 id={slugify(textOf(children))}>{children}</h3>;
  },
  a({ href, children, node: _node, ...props }) {
    void _node;
    const external = href?.startsWith("http");
    return (
      <a
        href={href}
        {...props}
        {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
      >
        {children}
      </a>
    );
  },
  img({ src, alt, title }) {
    const resolved = imageSrc(src);
    const image = (
      // eslint-disable-next-line @next/next/no-img-element -- gambar panduan statis dari public/
      <img src={resolved} alt={alt ?? ""} loading="lazy" decoding="async" />
    );
    return (
      <span className="panduan-figure">
        {typeof resolved === "string" ? (
          <a
            href={resolved}
            target="_blank"
            rel="noreferrer"
            className="panduan-image-link"
            aria-label={`Buka gambar: ${alt ?? title ?? "panduan"}`}
          >
            {image}
          </a>
        ) : (
          image
        )}
        {title ? <span className="panduan-caption">{title}</span> : null}
      </span>
    );
  },
  table({ children }) {
    return (
      <div className="panduan-table">
        <table>{children}</table>
      </div>
    );
  },
};

export default function PanduanView({ markdown }: { markdown: string }) {
  const sections = markdown.split("\n").flatMap((line) => {
    const match = /^##\s+(.+?)\s*$/.exec(line);
    if (!match) return [];
    return [{ title: match[1], id: slugify(match[1]) }];
  });

  return (
    <div className="space-y-6">
      <header className="card-pad">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
          Panduan penggunaan
        </p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          Panduan lengkap SITester
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
          Alur kerja harian Tester dan Ketua Tim: mencatat hasil uji, mengelola
          uji ulang, menangani temuan, memakai AI Test, sampai membaca log.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <a href="#5-alur-kerja-harian-tester" className="btn-primary">
            Mulai dari alur harian
          </a>
          <a href="#9-troubleshooting" className="btn-soft">
            Cari solusi masalah
          </a>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start">
        <aside className="lg:sticky lg:top-24">
          <details className="card p-4 lg:hidden">
            <summary className="cursor-pointer text-sm font-semibold text-ink">
              Daftar isi
            </summary>
            <nav className="mt-3 space-y-1" aria-label="Daftar isi panduan">
              {sections.map((section) => (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  className="block rounded-lg px-2 py-1.5 text-sm text-muted transition hover:bg-soft hover:text-ink"
                >
                  {section.title}
                </a>
              ))}
            </nav>
          </details>

          <nav className="card hidden p-4 lg:block" aria-label="Daftar isi panduan">
            <p className="px-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              Daftar isi
            </p>
            <div className="mt-2 space-y-0.5">
              {sections.map((section) => (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  className="block rounded-lg px-2 py-1.5 text-sm text-muted transition hover:bg-soft hover:text-ink"
                >
                  {section.title}
                </a>
              ))}
            </div>
          </nav>
        </aside>

        <article className="panduan card-pad min-w-0">
          <Markdown remarkPlugins={[remarkGfm]} components={components}>
            {markdown}
          </Markdown>
        </article>
      </div>
    </div>
  );
}
