import type { FrameReport } from './readability'

export type UIToPlugin =
  | { type: 'analyze' }
  | { type: 'focus'; nodeId: string }

export type PluginToUI =
  | { type: 'selection'; count: number; label: string }
  | { type: 'results'; frames: FrameReport[] }
  | { type: 'error'; message: string }
