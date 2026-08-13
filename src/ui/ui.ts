import logomark from '../../logomark.svg'
import { MIN_WORDS, type FrameReport, type LayerReport, type MetricResult } from '../readability'
import type { PluginToUI, UIToPlugin } from '../messages'

type State = {
  selectionCount: number
  selectionLabel: string
  frames: FrameReport[] | null
  error: string | null
  expanded: Set<string>
  skippedOpen: Set<string>
}

const state: State = {
  selectionCount: 0,
  selectionLabel: 'Select frames on the canvas, then Analyze',
  frames: null,
  error: null,
  expanded: new Set(),
  skippedOpen: new Set(),
}

const SKIPPED_REASON = `Needs ${MIN_WORDS}+ words to score. Buttons, labels, and other short UI copy are skipped.`

function isScored(layer: LayerReport): boolean {
  return !layer.tooShort && layer.scores !== null
}

function postToPlugin(message: UIToPlugin): void {
  parent.postMessage({ pluginMessage: message }, '*')
}

function formatScore(metric: MetricResult): string {
  if (metric.id === 'fleschReadingEase' || metric.id === 'lix') {
    return metric.value.toFixed(0)
  }
  return metric.value.toFixed(1)
}

function gradeClass(report: { scores: FrameReport['scores']; passCount: number }): string {
  if (!report.scores) return 'muted'
  const fkPassed = report.scores.fleschKincaid <= 8
  if (fkPassed && report.passCount === 7) return 'pass'
  if (!fkPassed) return 'fail'
  return 'warn'
}

function gradeLabel(scores: NonNullable<FrameReport['scores']>): string {
  return `Grade ${scores.fleschKincaid.toFixed(1)}`
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

const FEATURED_METRICS = new Set(['fleschKincaid', 'fleschReadingEase'])

function renderScorecard(metrics: MetricResult[] | null): string {
  if (!metrics) return ''
  const featured = metrics.filter((metric) => FEATURED_METRICS.has(metric.id))
  const rest = metrics.filter((metric) => !FEATURED_METRICS.has(metric.id))

  const renderMetric = (metric: MetricResult, isFeatured: boolean) => {
    const target = `target ${metric.failIf === 'gt' ? '≤' : '≥'} ${metric.threshold}`
    const name = isFeatured ? metric.label : metric.short
    return `
      <div class="metric ${isFeatured ? 'featured' : ''} ${metric.passed ? 'pass' : 'fail'}" title="${escapeHtml(metric.label)} · ${target}">
        <span class="label">${escapeHtml(name)}</span>
        <span class="value">${formatScore(metric)}</span>
      </div>`
  }

  return `<div class="scorecard">${featured.map((metric) => renderMetric(metric, true)).join('')}${rest.map((metric) => renderMetric(metric, false)).join('')}</div>`
}

function renderLayer(layer: LayerReport): string {
  if (!layer.scores) return ''
  return `
    <button class="layer" type="button" data-focus="${escapeHtml(layer.id)}" title="${escapeHtml(layer.name)}">
      <span class="grade ${gradeClass(layer)}">${escapeHtml(gradeLabel(layer.scores))}</span>
      <span class="layer-preview">${escapeHtml(layer.preview || 'Empty')}</span>
    </button>`
}

function renderSkippedLayer(layer: LayerReport): string {
  return `
    <button class="layer skipped-layer" type="button" data-focus="${escapeHtml(layer.id)}" title="${escapeHtml(layer.name)}">
      <span class="layer-preview">${escapeHtml(layer.preview || 'Empty')}</span>
    </button>`
}

function renderSkipped(frameId: string, skipped: LayerReport[]): string {
  if (skipped.length === 0) return ''
  const open = state.skippedOpen.has(frameId)
  const countLabel = skipped.length === 1 ? '1 layer' : `${skipped.length} layers`
  return `
    <div class="skipped">
      <button class="skipped-header" type="button" data-toggle-skipped="${escapeHtml(frameId)}" aria-expanded="${open}">
        <span class="chevron">${open ? '▾' : '▸'}</span>
        <span class="skipped-copy">
          <span class="skipped-title">Skipped · ${escapeHtml(countLabel)}</span>
          <span class="skipped-reason">${escapeHtml(SKIPPED_REASON)}</span>
        </span>
      </button>
      ${open ? `<div class="layers skipped-layers">${skipped.map(renderSkippedLayer).join('')}</div>` : ''}
    </div>`
}

function renderFrame(frame: FrameReport): string {
  const expanded = state.expanded.has(frame.id)
  const scored = frame.layers.filter(isScored)
  const skipped = frame.layers.filter((layer) => !isScored(layer))
  const fkFailed = Boolean(frame.scores && frame.scores.fleschKincaid > 8)
  const tone = !frame.scores ? '' : fkFailed ? 'is-fail' : 'is-pass'
  const chevron = expanded ? '▾' : '▸'
  const metaParts = [
    frame.scores ? `${frame.passCount}/7 on target` : null,
    scored.length === 1 ? '1 scored' : `${scored.length} scored`,
    skipped.length > 0 ? `${skipped.length} skipped` : null,
  ].filter((part): part is string => Boolean(part))

  const badge = frame.scores
    ? `<span class="grade ${gradeClass(frame)}">${escapeHtml(gradeLabel(frame.scores))}</span>`
    : `<span class="grade muted">Skipped</span>`

  const scoredList =
    scored.length > 0
      ? `<div class="layers">${scored.map(renderLayer).join('')}</div>`
      : skipped.length > 0
        ? ''
        : `<div class="empty-layers">No layers with enough copy to score.</div>`

  return `
    <article class="frame ${tone}">
      <button class="frame-header" type="button" data-toggle="${escapeHtml(frame.id)}" aria-expanded="${expanded}">
        <span class="chevron">${chevron}</span>
        <span class="frame-copy">
          <span class="frame-name">${escapeHtml(frame.name)}</span>
          <span class="frame-meta">${escapeHtml(metaParts.join(' · '))}</span>
        </span>
        ${badge}
      </button>
      ${expanded ? `${renderScorecard(frame.metrics)}${scoredList}${renderSkipped(frame.id, skipped)}` : ''}
    </article>`
}

function render(): void {
  const app = document.getElementById('app')
  if (!app) return

  const canAnalyze = state.selectionCount > 0
  const hasResults = Boolean(state.frames && state.frames.length > 0)
  let body = ''

  if (state.error) {
    body = `<div class="error">${escapeHtml(state.error)}</div>`
  } else if (!state.frames) {
    body = `<div class="empty">${escapeHtml(state.selectionLabel)}</div>`
  } else {
    body = state.frames.map((frame) => renderFrame(frame)).join('')
  }

  app.innerHTML = `
    <header class="header">
      <div class="brand">
        <span class="logomark" aria-hidden="true">${logomark}</span>
        <div>
          <h1>Copy Machine</h1>
          <p class="selection">${escapeHtml(state.selectionLabel)}</p>
        </div>
      </div>
      <div class="actions">
        ${hasResults ? '<button class="clear" type="button" data-clear>Clear</button>' : ''}
        <button class="analyze" type="button" data-analyze ${canAnalyze ? '' : 'disabled'}>Analyze</button>
      </div>
    </header>
    <div class="content">${body}</div>
  `
}

function expandDefault(frames: FrameReport[]): void {
  state.expanded = new Set(frames.slice(0, 1).map((frame) => frame.id))
  state.skippedOpen = new Set()
}

window.onmessage = (event: MessageEvent<{ pluginMessage: PluginToUI }>) => {
  const message = event.data.pluginMessage
  if (!message) return

  if (message.type === 'selection') {
    state.selectionCount = message.count
    state.selectionLabel = message.label
    state.error = null
    render()
    return
  }

  if (message.type === 'results') {
    state.frames = message.frames
    state.error = null
    expandDefault(message.frames)
    render()
    return
  }

  if (message.type === 'error') {
    state.error = message.message
    state.frames = null
    render()
  }
}

document.addEventListener('click', (event) => {
  const target = event.target
  if (!(target instanceof Element)) return

  if (target.closest('[data-clear]')) {
    state.frames = null
    state.error = null
    state.expanded = new Set()
    state.skippedOpen = new Set()
    render()
    return
  }

  if (target.closest('[data-analyze]')) {
    postToPlugin({ type: 'analyze' })
    return
  }

  const skippedToggle = target.closest('[data-toggle-skipped]')
  if (skippedToggle instanceof HTMLElement && skippedToggle.dataset.toggleSkipped) {
    const id = skippedToggle.dataset.toggleSkipped
    if (state.skippedOpen.has(id)) state.skippedOpen.delete(id)
    else state.skippedOpen.add(id)
    render()
    return
  }

  const toggle = target.closest('[data-toggle]')
  if (toggle instanceof HTMLElement && toggle.dataset.toggle) {
    const id = toggle.dataset.toggle
    if (state.expanded.has(id)) state.expanded.delete(id)
    else state.expanded.add(id)
    render()
    return
  }

  const focus = target.closest('[data-focus]')
  if (focus instanceof HTMLElement && focus.dataset.focus) {
    postToPlugin({ type: 'focus', nodeId: focus.dataset.focus })
  }
})

render()
