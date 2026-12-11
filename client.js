/* Client half: Settings page for dsh-report-progress. */
window.__ModuleLoader__.load({
  id: 'dsh-report-progress',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const ENTRY = 'report-progress'

    const DICT = {
      zh: {
        title: '进度上报',
        subtitle: '模型的实时工作进度会写入云端文本记录，任意浏览器可查看。',
        token: '访问 Token（记录 Key）',
        tokenSet: '当前 Token 已在上方明文显示。留空表示保持不变；输入新值将替换它。',
        tokenNone: '尚未配置。',
        tokenPlaceholder: 'DB_...',
        view: '访问查看',
        viewHint: '打开云端记录（公开可读）。',
        open: '打开记录',
        loadFail: '读取状态失败',
        auto: '定时自动上报',
        autoDesc: '开启后每 30 分钟请求模型总结一次进度并上报。',
        interval: '上报间隔（毫秒）',
        intervalDesc: '最小 60000（1 分钟），默认 1800000（30 分钟）。',
        skill: 'Skill 名称',
        skillDesc: '告诉模型何时上报的 skill 名。',
        save: '保存更改',
        saving: '保存中…',
        saved: '已保存',
        nothing: '没有需要保存的更改',
        failed: '保存失败：',
        readonly: '此配置在当前档案中为只读',
        status: '状态',
        lastReport: '最近上报',
        reports: '已上报条数',
      },
      en: {
        title: 'Progress Reporting',
        subtitle: 'Live work progress is written to a cloud text record, viewable from any browser.',
        token: 'Access token (record key)',
        tokenSet: 'The current token is shown above in plain text. Leave blank to keep it; type a new value to replace it.',
        tokenNone: 'Not configured yet.',
        tokenPlaceholder: 'DB_...',
        view: 'View report',
        viewHint: 'Open the cloud record (publicly readable).',
        open: 'Open record',
        loadFail: 'Failed to load status',
        auto: 'Automatic check-ins',
        autoDesc: 'When on, the model is asked to summarize progress and report every 30 minutes.',
        interval: 'Interval (ms)',
        intervalDesc: 'Minimum 60000 (1 min), default 1800000 (30 min).',
        skill: 'Skill name',
        skillDesc: 'Name of the skill that tells the model when to report.',
        save: 'Save changes',
        saving: 'Saving…',
        saved: 'Saved',
        nothing: 'Nothing to save',
        failed: 'Save failed: ',
        readonly: 'Read-only in this profile',
        status: 'Status',
        lastReport: 'Last report',
        reports: 'Reports',
      },
    }

    const T = {
      brand: 'var(--dsw-alias-brand-primary)',
      primary: 'var(--dsw-alias-label-primary)',
      secondary: 'var(--dsw-alias-label-secondary)',
      tertiary: 'var(--dsw-alias-label-tertiary)',
      layer1: 'var(--dsw-alias-bg-layer-1)',
      border: 'var(--dsw-alias-border-l1)',
      borderStrong: 'var(--dsw-alias-border-l2)',
      success: 'var(--dsw-alias-state-success-primary)',
      error: 'var(--dsw-alias-state-error-primary)',
      warn: 'var(--dsw-alias-state-warn-primary)',
      radiusSm: 'var(--dsw-radius-sm, 6px)',
    }

    function useLang(locale) {
      return React.useSyncExternalStore(
        React.useCallback(listener => locale ? locale.subscribe(listener) : () => {}, [locale]),
        () => {
          const active = locale?.getSnapshot?.().active
          if (active === 'zh' || active === 'zh-CN') return 'zh'
          if (active === 'en' || active === 'en-US') return 'en'
          const nav = typeof navigator !== 'undefined' ? navigator.language : ''
          return nav.toLowerCase().startsWith('zh') ? 'zh' : 'en'
        },
      )
    }

    function useScope(scope) {
      return React.useSyncExternalStore(
        React.useCallback(listener => scope.subscribe(listener), [scope]),
        () => scope.getSnapshot(),
      )
    }

    const inputStyle = {
      width: '100%', boxSizing: 'border-box', padding: '8px 11px', fontSize: 13,
      lineHeight: '20px', color: T.primary, background: T.layer1,
      border: `0.5px solid ${T.borderStrong}`, borderRadius: T.radiusSm,
      outline: 'none', fontFamily: 'inherit',
    }
    const focus = e => { e.target.style.borderColor = T.brand }
    const blur = e => { e.target.style.borderColor = T.borderStrong }

    const Row = ({ title, description, children }) => h('div', {
      style: {
        display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between',
        gap: 24, padding: '16px 0', borderBottom: `0.5px solid ${T.borderStrong}`,
      },
    },
      h('div', { style: { flex: '1 1 auto', minWidth: 0 } },
        h('div', { style: { fontSize: 14, lineHeight: '20px', color: T.primary } }, title),
        description ? h('div', { style: { marginTop: 4, color: T.secondary, fontSize: 12, lineHeight: '18px' } }, description) : null),
      h('div', { style: { flex: '0 0 300px', maxWidth: '45%' } }, children),
    )

    function Card({ scope, locale }) {
      const lang = useLang(locale)
      const t = DICT[lang] ?? DICT.en
      const snapshot = useScope(scope)
      const value = snapshot?.value ?? {}
      const userLayer = snapshot?.user && typeof snapshot.user === 'object' ? snapshot.user : {}
      const configured = Object.prototype.hasOwnProperty.call(userLayer, 'dbKey')
      const canWrite = snapshot?.writable !== false

      const [token, setToken] = React.useState('')
      const [auto, setAuto] = React.useState(Boolean(value.autoCheckin))
      const [interval, setInterval] = React.useState(String(value.checkinIntervalMs ?? 1800000))
      const [skill, setSkill] = React.useState(value.skillName ?? 'report-progress')
      const [status, setStatus] = React.useState(null)
      const [saving, setSaving] = React.useState(false)
      const [message, setMessage] = React.useState({ text: '', kind: '' })

      React.useEffect(() => {
        setAuto(Boolean(value.autoCheckin))
        setInterval(String(value.checkinIntervalMs ?? 1800000))
        setSkill(value.skillName ?? 'report-progress')
      }, [value.autoCheckin, value.checkinIntervalMs, value.skillName])

      React.useEffect(() => {
        fetch('/api/report-progress/status', { cache: 'no-store' })
          .then(r => r.ok ? r.json() : null)
          .then(setStatus)
          .catch(() => setStatus(null))
      }, [])

      const save = async () => {
        setSaving(true)
        setMessage({ text: '', kind: '' })
        try {
          let wrote = false
          if (token.trim() !== '') { await scope.set('dbKey', token.trim()); wrote = true }
          if (auto !== Boolean(value.autoCheckin)) { await scope.set('autoCheckin', auto); wrote = true }
          const num = Number(interval)
          if (Number.isFinite(num) && num >= 60000 && num !== value.checkinIntervalMs) { await scope.set('checkinIntervalMs', num); wrote = true }
          if (skill.trim() && skill.trim() !== value.skillName) { await scope.set('skillName', skill.trim()); wrote = true }
          setToken('')
          setMessage(wrote ? { text: t.saved, kind: 'success' } : { text: t.nothing, kind: 'warn' })
        } catch (error) {
          setMessage({ text: t.failed + (error?.message ?? String(error)), kind: 'error' })
        } finally {
          setSaving(false)
        }
      }

      const btn = (label, onClick, primary = false, disabled = false) => h('button', {
        type: 'button', onClick, disabled,
        style: {
          padding: '6px 12px', fontSize: 12, lineHeight: '18px', cursor: disabled ? 'default' : 'pointer',
          fontFamily: 'inherit', borderRadius: T.radiusSm,
          color: primary ? 'var(--dsw-alias-bg-base)' : T.secondary,
          background: primary ? T.brand : 'transparent',
          border: primary ? 'none' : `0.5px solid ${T.borderStrong}`,
          opacity: disabled ? 0.6 : 1,
        },
      }, label)

      return h('div', {
        style: { display: 'flex', flexDirection: 'column', width: '100%', padding: '4px 0', color: T.primary },
      },
        h('div', { style: { paddingBottom: 12 } },
          h('div', { style: { fontSize: 14, fontWeight: 500, lineHeight: '20px' } }, t.title),
          h('div', { style: { marginTop: 4, color: T.secondary, fontSize: 12, lineHeight: '18px' } }, t.subtitle),
        ),

        h(Row, { title: t.token, description: configured ? t.tokenSet : t.tokenNone },
          h('input', {
            type: 'text', value: token,
            onChange: e => setToken(e.target.value),
            onFocus: focus, onBlur: blur, placeholder: status?.dbKey ?? t.tokenPlaceholder,
            style: inputStyle, autoComplete: 'off', spellCheck: false,
            name: 'oi_report_token_field',
          })),

        h(Row, { title: t.view, description: t.viewHint },
          status?.url
            ? h('a', {
                href: status.url, target: '_blank', rel: 'noopener noreferrer',
                style: {
                  display: 'inline-block', padding: '6px 12px', fontSize: 12,
                  color: T.brand, textDecoration: 'none',
                  border: `0.5px solid ${T.borderStrong}`, borderRadius: T.radiusSm,
                },
              }, t.open)
            : h('span', { style: { fontSize: 12, color: T.tertiary } }, t.loadFail)),

        h(Row, { title: t.auto, description: t.autoDesc },
          h('label', { style: { display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' } },
            h('input', {
              type: 'checkbox', checked: auto, onChange: e => setAuto(e.target.checked),
              style: { width: 16, height: 16, accentColor: T.brand },
            }),
            auto ? 'ON' : 'OFF',
          )),

        h(Row, { title: t.interval, description: t.intervalDesc },
          h('input', {
            type: 'number', min: 60000, step: 60000, value: interval,
            onChange: e => setInterval(e.target.value), onFocus: focus, onBlur: blur, style: inputStyle,
          })),

        h(Row, { title: t.skill, description: t.skillDesc },
          h('input', {
            type: 'text', value: skill, onChange: e => setSkill(e.target.value),
            onFocus: focus, onBlur: blur, style: inputStyle, spellCheck: false,
          })),

        status ? h('div', {
          style: {
            marginTop: 12, padding: '10px 12px', borderRadius: T.radiusSm,
            background: T.layer1, border: `0.5px solid ${T.border}`,
            fontSize: 12, lineHeight: '20px', color: T.secondary,
          },
        },
          status.dbKey ? h('div', { style: { marginBottom: 4 } },
            h('span', { style: { color: T.tertiary, marginRight: 6 } }, t.token + ':'),
            h('code', {
              style: {
                color: T.primary, background: 'transparent', fontFamily: 'ui-monospace, monospace',
                userSelect: 'all', wordBreak: 'break-all',
              },
            }, status.dbKey),
          ) : null,
          h('div', `${t.lastReport}: ${status.lastWrittenAt ?? '—'}`),
          h('div', `${t.reports}: ${status.reports ?? 0}`),
        ) : null,

        h('div', { style: { display: 'flex', alignItems: 'center', gap: 14, paddingTop: 18 } },
          btn(saving ? t.saving : t.save, save, true, saving),
          message.text ? h('span', {
            style: {
              fontSize: 12,
              color: message.kind === 'success' ? T.success : message.kind === 'error' ? T.error : T.warn,
            },
          }, message.text) : null,
          !canWrite ? h('span', { style: { fontSize: 12, color: T.warn } }, t.readonly) : null,
        ),
      )
    }

    return {
      inject: ['slots', 'configForms'],
      apply(ctx) {
        const scope = ctx.configForms.get(ENTRY)
        const inject = () => ({ scope, locale: ctx.reflect.get('locale') })
        const label = () => {
          const active = ctx.reflect.get('locale')?.getSnapshot?.().active
          return active === 'zh' || active === 'zh-CN' ? '进度上报' : 'Progress Reporting'
        }
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section', id: ENTRY, order: 50, label, inject,
        }, Card))
      },
    }
  },
})
