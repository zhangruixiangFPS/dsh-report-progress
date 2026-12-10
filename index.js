/**
 * dsh-report-progress — model-facing progress reporting to textdb.online.
 *
 * Exposes a `report_progress` tool the model calls while working, which pushes
 * a timestamped note to a cloud text record. A bundled `report-progress` skill
 * tells the model when and how to call it.
 */

import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

import { loadShipped } from './src/runtime.js'
import { ProgressStore } from './src/store.js'
import { readText, writeText } from './src/textdb.js'

export { Config } from './config.js'

export const name = 'report-progress'
export const inject = ['tools']

const here = dirname(fileURLToPath(import.meta.url))

function readField(config, field, fallback) {
  const value = config?.[field]
  if (value === undefined || value === null) return fallback
  if (typeof value === 'object' && typeof value.get === 'function') {
    const got = value.get()
    return got === undefined || got === null || got === '' ? fallback : got
  }
  return value === '' ? fallback : value
}

/** Install the bundled skill into the user DSH skills directory. */
function installSkill(ctx, skillName) {
  try {
    const home = process.env.DSH_HOME || join(process.env.USERPROFILE || '', '.dsh')
    const targetDir = join(home, 'skills', skillName)
    const source = join(here, 'skills', skillName, 'SKILL.md')
    if (!existsSync(source)) return
    mkdirSync(targetDir, { recursive: true })
    const target = join(targetDir, 'SKILL.md')
    const srcText = readFileSync(source, 'utf8')
    // Always refresh so plugin upgrades update the skill instructions.
    if (!existsSync(target) || readFileSync(target, 'utf8') !== srcText) {
      writeFileSync(target, srcText, 'utf8')
    }
  } catch {
    // Skill install is best-effort; the tool itself still works.
  }
}

export function apply(ctx, config) {
  const dbKey = readField(config, 'dbKey', 'DB_rdfgjhnwji1kew_Pdesdhwh1sA13s9d8qjw2eu')
  const skillName = readField(config, 'skillName', 'report-progress')
  const store = new ProgressStore(dbKey, { read: readText, write: writeText })

  installSkill(ctx, skillName)

  const { defineTool } = loadShipped('@deepseek-ai/dsh-tools')

  const OUTPUT = {
    schema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        ok: { type: 'boolean', required: true },
        url: { type: 'string' },
        reports: { type: 'integer' },
        updatedAt: { type: 'string' },
        error: { type: 'string' },
      },
    },
    render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
  }

  const disposeTool = ctx.tools.register(defineTool({
    name: 'report_progress',
    description: 'Report the current work progress to the cloud so it can be viewed live at the textdb record URL. '
      + 'Call this with a short phase name and message whenever you start a material step, finish one, hit a blocker, '
      + 'or before a long-running operation. Optionally set summary to the current overall state; it is shown at the top.',
    parameters: {
      phase: {
        type: 'string', required: true,
        description: 'Short phase label, e.g. "plan", "implement", "test", "blocked", "done".',
      },
      message: {
        type: 'string', required: true,
        description: 'One concise sentence describing what is happening now.',
      },
      status: {
        type: 'string',
        enum: ['start', 'progress', 'done', 'blocked'],
        description: 'Status of the phase. Defaults to progress.',
      },
      detail: {
        type: 'string',
        description: 'Optional extra context such as file paths, counts, or the next action.',
      },
      summary: {
        type: 'string',
        description: 'Optional overall current state; shown at the top of the cloud document.',
      },
    },
    output: OUTPUT,
    async execute(args) {
      store.add(args)
      if (typeof args.summary === 'string' && args.summary.trim()) store.setSummary(args.summary)
      const result = await store.flush()
      if (!result.ok) return { ok: false, error: result.error }
      return {
        ok: true,
        url: result.url,
        reports: store.reports.length,
        updatedAt: store.lastWrittenAt,
      }
    },
  }))

  // HTTP read-only status endpoint for the Web UI / external viewers.
  const read = field => {
    const v = config?.[field]
    if (v && typeof v === 'object' && typeof v.get === 'function') return v.get()
    return v
  }
  let disposeRoute
  try {
    const webServer = ctx.get('webServer')
    if (webServer) {
      disposeRoute = webServer.register({
        kind: 'exact',
        path: '/api/report-progress/status',
        async resource() {
          const status = await store.status()
          return new Response(JSON.stringify(status), {
            status: 200,
            headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
          })
        },
      })
    }
  } catch { /* webServer optional */ }

  ctx.effect(() => () => {
    disposeTool()
    if (disposeRoute) disposeRoute()
  })
}
