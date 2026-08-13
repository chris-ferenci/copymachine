import {
  evaluateOverall,
  evaluateText,
  previewText,
  type FrameReport,
  type LayerReport,
} from './readability'
import type { PluginToUI, UIToPlugin } from './messages'

const UI_WIDTH = 360
const UI_HEIGHT = 520

const ANALYZE_TYPES = new Set([
  'FRAME',
  'GROUP',
  'SECTION',
  'COMPONENT',
  'COMPONENT_SET',
  'INSTANCE',
  'TEXT',
])

figma.showUI(__html__, {
  width: UI_WIDTH,
  height: UI_HEIGHT,
  themeColors: true,
})

function postToUI(message: PluginToUI): void {
  figma.ui.postMessage(message)
}

function isVisibleOnCanvas(node: BaseNode): boolean {
  let current: BaseNode | null = node
  while (current && current.type !== 'PAGE' && current.type !== 'DOCUMENT') {
    if ('visible' in current && current.visible === false) return false
    current = current.parent
  }
  return true
}

function collectTextNodes(root: SceneNode): TextNode[] {
  if (root.type === 'TEXT') {
    return isVisibleOnCanvas(root) && root.characters.trim().length > 0 ? [root] : []
  }

  if (!('findAllWithCriteria' in root)) return []

  return root
    .findAllWithCriteria({ types: ['TEXT'] })
    .filter((node) => isVisibleOnCanvas(node) && node.characters.trim().length > 0)
}

function selectionLabel(count: number): string {
  if (count === 0) return 'Select frames on the canvas, then Analyze'
  if (count === 1) return '1 layer selected'
  return `${count} layers selected`
}

function publishSelection(): void {
  const count = figma.currentPage.selection.length
  postToUI({ type: 'selection', count, label: selectionLabel(count) })
}

function toLayerReport(node: TextNode): LayerReport {
  const text = node.characters
  const evaluation = evaluateText(text)
  return {
    id: node.id,
    name: node.name,
    preview: previewText(text),
    tooShort: evaluation.tooShort,
    scores: evaluation.scores,
    metrics: evaluation.metrics,
    passCount: evaluation.passCount,
  }
}

function sortLayers(layers: LayerReport[]): LayerReport[] {
  return [...layers].sort((a, b) => {
    if (a.tooShort !== b.tooShort) return a.tooShort ? 1 : -1
    const aGrade = a.scores?.fleschKincaid ?? 0
    const bGrade = b.scores?.fleschKincaid ?? 0
    return bGrade - aGrade
  })
}

function analyzeSelection(): void {
  const selection = figma.currentPage.selection
  if (selection.length === 0) {
    postToUI({
      type: 'error',
      message: 'Select one or more frames, groups, or text layers to analyze.',
    })
    return
  }

  const roots = selection.filter((node) => ANALYZE_TYPES.has(node.type))
  if (roots.length === 0) {
    postToUI({
      type: 'error',
      message: 'Select frames, groups, components, instances, or text layers.',
    })
    return
  }

  const frames: FrameReport[] = []

  for (const root of roots) {
    const textNodes = collectTextNodes(root)
    const analyzed = textNodes.map((node) => ({
      report: toLayerReport(node),
      text: node.characters,
    }))
    const layers = sortLayers(analyzed.map(({ report }) => report))
    const evaluation = evaluateOverall(analyzed.map(({ text }) => text))

    frames.push({
      id: root.id,
      name: root.name,
      type: root.type,
      tooShort: evaluation.tooShort,
      scores: evaluation.scores,
      metrics: evaluation.metrics,
      passCount: evaluation.passCount,
      layerCount: layers.length,
      layers,
    })
  }

  const withText = frames.filter((frame) => frame.layerCount > 0)
  if (withText.length === 0) {
    postToUI({
      type: 'error',
      message: 'No visible text found in the current selection.',
    })
    return
  }

  postToUI({ type: 'results', frames: withText })
}

async function focusNode(nodeId: string): Promise<void> {
  const node = await figma.getNodeByIdAsync(nodeId)
  if (!node || node.type === 'DOCUMENT' || node.type === 'PAGE') {
    figma.notify('That layer is no longer on the page.')
    return
  }

  const sceneNode = node as SceneNode
  if ('visible' in sceneNode) {
    figma.currentPage.selection = [sceneNode]
    figma.viewport.scrollAndZoomIntoView([sceneNode])
  }
}

figma.ui.onmessage = (message: UIToPlugin) => {
  if (message.type === 'analyze') {
    analyzeSelection()
    return
  }
  if (message.type === 'focus') {
    void focusNode(message.nodeId)
  }
}

figma.on('selectionchange', publishSelection)
publishSelection()
