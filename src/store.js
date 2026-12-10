/**
 * Accumulates progress reports in memory and renders the cloud document.
 *
 * Each report is an incremental note from the model. The document keeps the
 * most recent entries and a short history so a viewer of the textdb record
 * always sees the current state at the top.
 */

import { readText, writeText } from './textdb.js'

const MAX_HISTORY = 40

export class ProgressStore {
  constructor(dbKey, { now = () => new Date(), fetcher } = {}) {
    this.dbKey = dbKey
    this.now = now
    // Optional injected fetcher for tests; defaults to the textdb client.
    this.read = fetcher?.read ?? readText
    this.write = fetcher?.write ?? writeText
    this.reports = []
    this.lastWrittenAt = null
    this.lastError = null
    this.autoSummary = ''
  }

  add({ phase, message, detail, status }) {
    const entry = {
      time: this.now().toISOString(),
      phase: typeof phase === 'string' && phase.trim() ? phase.trim() : 'progress',
      status: typeof status === 'string' && status.trim() ? status.trim() : '',
      message: typeof message === 'string' ? message.trim() : '',
      detail: typeof detail === 'string' ? detail.trim() : '',
    }
    this.reports.unshift(entry)
    if (this.reports.length > MAX_HISTORY) this.reports.length = MAX_HISTORY
    return entry
  }

  setSummary(text) {
    this.autoSummary = typeof text === 'string' ? text.trim().slice(0, 2000) : ''
  }

  render() {
    const lines = []
    const stamp = this.now().toISOString()
    lines.push('# Work progress')
    lines.push('')
    lines.push(`_Updated: ${stamp}_`)
    lines.push('')
    if (this.autoSummary) {
      lines.push('## Current')
      lines.push(this.autoSummary)
      lines.push('')
    }
    lines.push('## Timeline (newest first)')
    lines.push('')
    if (this.reports.length === 0) {
      lines.push('_No reports yet._')
    } else {
      for (const r of this.reports) {
        const head = `- [${r.time}] **${r.phase}**${r.status ? ` (${r.status})` : ''}`
        lines.push(head)
        if (r.message) lines.push(`  ${r.message}`)
        if (r.detail) lines.push(`  ${r.detail}`)
      }
    }
    lines.push('')
    lines.push(`_Record: ${this.dbKey}_`)
    return lines.join('\n')
  }

  /** Push the current document to the cloud. */
  async flush({ signal } = {}) {
    try {
      const result = await this.write(this.dbKey, this.render(), { signal })
      this.lastWrittenAt = this.now().toISOString()
      this.lastError = null
      return { ok: true, url: `https://textdb.online/${this.dbKey}`, result }
    } catch (error) {
      this.lastError = error instanceof Error ? error.message : String(error)
      return { ok: false, error: this.lastError }
    }
  }

  async status({ signal } = {}) {
    let remote = ''
    try { remote = await this.read(this.dbKey, { signal }) } catch (error) {
      this.lastError = error instanceof Error ? error.message : String(error)
    }
    return {
      dbKey: this.dbKey,
      reports: this.reports.length,
      lastWrittenAt: this.lastWrittenAt,
      lastError: this.lastError,
      url: `https://textdb.online/${this.dbKey}`,
      remoteLength: remote.length,
    }
  }
}
