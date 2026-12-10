/** Resolve a shipped DSH package from the installation/profile anchors. */
import { createRequire } from 'node:module'

export function loadShipped(name) {
  const candidates = [
    process.env.DSH_PROFILE_DIR,
    process.env.DSH_INSTALL_DIR,
    'C:/Users/Administrator/.dsh/profiles/web',
    'C:/Users/Administrator/AppData/Roaming/npm/node_modules/@deepseek-ai/dsh',
    process.cwd(),
  ].filter(Boolean)
  for (const dir of candidates) {
    try {
      return createRequire(`${dir}/package.json`)(name)
    } catch { /* next anchor */ }
  }
  try { return createRequire(import.meta.url)(name) } catch { /* fall through */ }
  throw new Error(`cannot resolve shipped package "${name}"`)
}
