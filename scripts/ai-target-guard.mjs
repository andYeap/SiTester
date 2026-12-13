// Penjaga egress untuk AI runner: cegah run mengarah ke alamat yang tidak
// seharusnya dibuka browser runner (metadata cloud, jaringan privat) kecuali
// operator mengizinkan target privat secara eksplisit.
import { lookup as defaultLookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

// Endpoint metadata cloud yang selalu diblokir (AWS, GCP, Alibaba, dsb).
const METADATA_NAMES = new Set(["metadata.google.internal", "metadata.goog"]);

// BlockList juga mencocokkan aturan IPv4 pada bentuk IPv4-mapped, termasuk
// yang dinormalisasi URL parser menjadi heksadesimal (::ffff:7f00:1).
function blockList(subnets) {
  const list = new BlockList();
  for (const [address, prefix] of subnets) {
    list.addSubnet(address, prefix, address.includes(":") ? "ipv6" : "ipv4");
  }
  return list;
}

const METADATA_IPS = blockList([
  ["169.254.169.254", 32],
  ["169.254.169.253", 32],
  ["100.100.100.200", 32],
  ["fd00:ec2::254", 128],
]);

const PRIVATE_IPS = blockList([
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10], // CGNAT, juga dipakai jaringan overlay
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24], // TEST-NET-1
  ["192.168.0.0", 16],
  ["198.18.0.0", 15], // benchmark
  ["198.51.100.0", 24], // TEST-NET-2
  ["203.0.113.0", 24], // TEST-NET-3
  ["224.0.0.0", 3], // multicast + reserved
  ["::", 128],
  ["::1", 128],
  ["64:ff9b::", 96], // NAT64: membungkus alamat IPv4
  ["2002::", 16], // 6to4: membungkus alamat IPv4
  ["2001:db8::", 32], // dokumentasi
  ["fc00::", 7], // unique local
  ["fe80::", 10], // link-local
  ["ff00::", 8], // multicast
]);

function inList(list, ip) {
  const family = isIP(ip);
  return family !== 0 && list.check(ip, family === 6 ? "ipv6" : "ipv4");
}

/** True bila IP privat, loopback, link-local, atau reserved (v4/v6). */
export function ipIsPrivateOrReserved(ip) {
  return inList(PRIVATE_IPS, ip);
}

/**
 * Kredensial cadangan milik runner hanya boleh diketikkan ke origin yang
 * didaftarkan operator di AI_TARGET_ORIGINS. Tanpa daftar, selalu ditolak:
 * pembuat run bebas memilih URL, termasuk server miliknya sendiri.
 * @param {(string | null | undefined)[]} urls
 * @param {string | undefined} originsCsv
 */
export function fallbackLoginAllowed(urls, originsCsv) {
  const originOf = (value) => {
    try {
      return new URL(value.trim()).origin;
    } catch {
      return null;
    }
  };
  const allowed = new Set(String(originsCsv ?? "").split(",").map(originOf).filter(Boolean));
  const targets = urls.filter(Boolean);
  return targets.length > 0 && targets.every((url) => allowed.has(originOf(url)));
}

/**
 * Periksa URL target runner. Kembalikan { ok:true } atau { ok:false, reason }.
 * Metadata cloud selalu diblokir. IP privat butuh allowPrivate (env
 * AI_RUNNER_ALLOW_PRIVATE_TARGETS=1). Host yang tak bisa di-resolve ditolak
 * karena run pasti gagal juga.
 * @param {string} rawUrl
 * @param {{ allowPrivate?: boolean, dnsLookup?: (host: string, opts?: unknown) => Promise<unknown> }} [opts]
 */
export async function checkRunnerTarget(
  rawUrl,
  { allowPrivate = false, dnsLookup = defaultLookup } = {},
) {
  let url;
  try {
    url = new URL(String(rawUrl));
  } catch {
    return { ok: false, reason: `URL target tidak valid: ${rawUrl}` };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, reason: "URL target harus http(s)." };
  }
  // IPv6 literal di URL memakai kurung siku; lookup butuh bentuk tanpa kurung.
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (METADATA_NAMES.has(host) || inList(METADATA_IPS, host)) {
    return { ok: false, reason: `Target ${host} adalah endpoint metadata cloud; diblokir.` };
  }
  // Host berupa IP literal tidak perlu (dan tidak boleh) bergantung pada lookup.
  if (isIP(host)) {
    if (!allowPrivate && ipIsPrivateOrReserved(host)) {
      return {
        ok: false,
        reason:
          `Target ${host} mengarah ke IP privat (${host}). ` +
          `Set AI_RUNNER_ALLOW_PRIVATE_TARGETS=1 pada runner bila memang menguji target internal.`,
      };
    }
    return { ok: true };
  }
  let records;
  try {
    records = await dnsLookup(host, { all: true });
  } catch {
    return { ok: false, reason: `Host target tidak dapat di-resolve: ${host}.` };
  }
  const ips = (Array.isArray(records) ? records : [records]).map((r) =>
    typeof r === "string" ? r : r.address,
  );
  const found = ips.map((ip) => String(ip).toLowerCase());
  if (found.some((ip) => inList(METADATA_IPS, ip))) {
    return { ok: false, reason: `Target ${host} mengarah ke endpoint metadata cloud; diblokir.` };
  }
  const privateIps = found.filter(ipIsPrivateOrReserved);
  if (privateIps.length > 0 && !allowPrivate) {
    return {
      ok: false,
      reason:
        `Target ${host} mengarah ke IP privat (${privateIps[0]}). ` +
        `Set AI_RUNNER_ALLOW_PRIVATE_TARGETS=1 pada runner bila memang menguji target internal.`,
    };
  }
  return { ok: true };
}

/**
 * Pasang penjaga egress pada seluruh request browser uji, termasuk navigasi
 * agen dan setiap lompatan redirect. checkRunnerTarget saja hanya memeriksa
 * URL target awal, sehingga goal/redirect bisa membuka alamat internal.
 * @param {{ route: (pattern: string, handler: (route: any) => Promise<void>) => Promise<void> }} browser
 * @param {{ allowPrivate?: boolean, dnsLookup?: (host: string, opts?: unknown) => Promise<unknown> }} [opts]
 */
export async function installEgressGuard(
  browser,
  { allowPrivate = false, dnsLookup = defaultLookup } = {},
) {
  // shortcut: WebSocket tidak ikut di-route; pantau bila agen mulai memakai ws.
  await browser.route("**/*", async (route) => {
    const url = route.request.url;
    if (!/^https?:/i.test(url)) return route.continue();
    const gate = await checkRunnerTarget(url, { allowPrivate, dnsLookup });
    if (gate.ok) return route.continue();
    console.warn(`[egress] diblokir: ${url} (${gate.reason})`);
    return route.abort();
  });
}
