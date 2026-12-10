/**
 * Minimal client for textdb.online.
 *
 * The service documents both GET and POST for updates, but in practice its
 * Cloudflare front only parses the query string reliably; a correctly encoded
 * POST body still answers "Key不能为空". We therefore always use GET with a
 * URL-encoded key/value, as the site's own examples do.
 */

const BASE = 'https://textdb.online'

export function readUrl(dbKey) {
  return `${BASE}/${encodeURIComponent(dbKey)}`
}

/** Read the current text (empty string when the record does not exist). */
export async function readText(dbKey, { signal } = {}) {
  const res = await fetch(readUrl(dbKey), { cache: 'no-store', signal })
  if (!res.ok) throw new Error(`textdb read returned HTTP ${res.status}`)
  return await res.text()
}

/**
 * Create/update the record. `value` may be any text up to 200000 chars.
 * Returns the parsed status payload.
 */
export async function writeText(dbKey, value, { signal } = {}) {
  if (typeof dbKey !== 'string' || dbKey.length === 0) throw new Error('textdb: empty db key')
  if (typeof value !== 'string') throw new Error('textdb: value must be a string')
  if (value.length > 200000) throw new Error('textdb: value exceeds 200000 characters')
  const url = `${BASE}/update/?key=${encodeURIComponent(dbKey)}&value=${encodeURIComponent(value)}`
  const res = await fetch(url, { cache: 'no-store', signal })
  if (!res.ok) throw new Error(`textdb update returned HTTP ${res.status}`)
  let json
  try { json = await res.json() } catch { json = undefined }
  if (!json || json.status !== 1) {
    throw new Error(`textdb update failed: ${json?.error ?? 'unknown error'}`)
  }
  return json
}
