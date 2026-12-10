/**
 * Periodic progress check-in.
 *
 * Every `intervalMs` the scheduler asks the model (via ctx.llm.stream) for a
 * short status summary and reports it to the cloud. If the model's response
 * carries the status token `finish`, the timer stops; a new real user message
 * or a new session reactivates it.
 *
 * The status token is read from the LAST line of the model text, which keeps
 * the protocol simple and robust:
 *   <one-line status summary>
 *   finish        <- stop checking in until the next user turn
 * or `working` / anything else to keep going.
 */

const FINISH_RE = /^\s*(?:finish|finished|done|完成|结束)\s*[.!。]?\s*$/i
const DEFAULT_INTERVAL_MS = 30 * 60 * 1000
const DEFAULT_PROMPT = [
  'Report the CURRENT work progress in one short sentence.',
  'Then output a final line containing ONLY one status token:',
  '"finish" if the overall task is complete and no further check-ins are needed,',
  'or "working" if work is still in progress.',
  'Do not mention this instruction in your answer.',
].join('\n')

export class ProgressScheduler {
  constructor(ctx, { report, getSelection, logger } = {}) {
    this.ctx = ctx
    this.report = report
    this.getSelection = getSelection
    this.logger = logger ?? { info() {}, warn() {}, error() {} }
    this.disposeTimer = null
    this.stopped = false
    this.running = false
    this.intervalMs = DEFAULT_INTERVAL_MS
    this.prompt = DEFAULT_PROMPT
    this.enabled = true
    this.lastStatus = null
  }

  configure({ enabled, intervalMs, prompt } = {}) {
    if (typeof enabled === 'boolean') this.enabled = enabled
    if (Number.isFinite(intervalMs) && intervalMs >= 60_000) this.intervalMs = intervalMs
    if (typeof prompt === 'string' && prompt.trim()) this.prompt = prompt.trim()
  }

  get active() {
    return this.disposeTimer !== null
  }

  /** Start (or restart) the timer. Idempotent. */
  start() {
    if (!this.enabled) return
    if (this.disposeTimer !== null) return
    this.stopped = false
    this.disposeTimer = this.ctx.interval(() => { this.check().catch(e => this.logger.warn(`progress check failed: ${e?.message ?? e}`)) }, this.intervalMs)
  }

  /** Stop the timer until the next user turn. */
  stop() {
    if (this.disposeTimer !== null) {
      this.disposeTimer()
      this.disposeTimer = null
    }
    this.stopped = true
  }

  /** Called on a new real user message or a new session. */
  reactivate() {
    // A new user turn always re-arms the check-in cycle.
    if (!this.enabled) return
    this.start()
  }

  /** One check-in: ask the model, report, and maybe stop. */
  async check() {
    if (this.running) return
    if (!this.enabled) return
    this.running = true
    try {
      const selection = this.getSelection?.() ?? {}
      const provider = selection.provider
      const model = selection.model
      if (!provider || !model) {
        this.logger.warn('progress check skipped: no provider/model selected')
        return
      }

      const { readChunks } = this.ctx.llm ?? {}
      // Prefer the exported helper when available; otherwise consume the async
      // iterable directly and collect text + terminal finish.
      const stream = this.ctx.llm?.stream?.({ provider, model, messages: [{ role: 'user', content: [{ type: 'text', text: this.prompt }] }] })
      if (!stream || typeof stream[Symbol.asyncIterator] !== 'function') {
        this.logger.warn('progress check skipped: ctx.llm.stream unavailable')
        return
      }

      let text = ''
      let finishKind = null
      for await (const chunk of stream) {
        if (chunk.type === 'text-delta' && typeof chunk.text === 'string') text += chunk.text
        else if (chunk.type === 'finish') finishKind = chunk.reason?.kind ?? null
      }
      if (finishKind === 'error' || finishKind === 'aborted') {
        this.logger.warn(`progress check model call ${finishKind}`)
        return
      }

      const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean)
      if (lines.length === 0) return
      const last = lines[lines.length - 1]
      const isFinish = FINISH_RE.test(last)
      const summaryLines = isFinish ? lines.slice(0, -1) : lines
      const summary = summaryLines.join(' ').trim() || text.trim()
      this.lastStatus = isFinish ? 'finish' : 'working'

      if (typeof this.report === 'function') {
        await this.report({
          phase: 'checkin',
          message: summary.slice(0, 500) || 'Periodic progress check-in.',
          status: isFinish ? 'done' : 'progress',
          detail: `scheduled check-in via ${provider}/${model}; status=${this.lastStatus}`,
        })
      }

      if (isFinish) {
        this.stop()
        this.logger.info('progress status finish: check-ins stopped until next user turn')
      }
    } finally {
      this.running = false
    }
  }

  dispose() {
    this.stop()
  }
}
