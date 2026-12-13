// Penyamaran rahasia pada keluaran runner. Log GitHub Actions repo publik bisa
// dibaca siapa saja, dan kredensial target dari form AI Test bukan GitHub secret
// sehingga tidak disamarkan otomatis oleh GitHub.

// Nilai yang sama bisa muncul mentah, ter-escape (JSON) atau ter-encode (URL).
function forms(secret) {
  return [secret, JSON.stringify(secret).slice(1, -1), encodeURIComponent(secret)];
}

// Split/join dipakai agar nilai dengan karakter regex khusus tetap aman.
export function redactSecrets(text, secrets) {
  let out = String(text ?? "");
  for (const s of secrets) {
    if (typeof s !== "string" || s.length < 3) continue;
    for (const form of forms(s)) out = out.split(form).join("[redacted]");
  }
  return out;
}

// Samarkan dulu baru potong, supaya rahasia yang terbelah di batas potong tidak lolos.
export function publicLogTail(output, secrets, max = 4000) {
  return redactSecrets(output, secrets).slice(-max);
}
