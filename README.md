# Copy Machine

A Figma plugin that scores selected frames with Vale’s [Readability](https://github.com/vale-cli/readability) metrics. Designers select frames (or text), click **Analyze**, then click a layer to pan to it on the canvas.

All scoring runs inside the plugin. Nothing is sent over the network.

## Run it

1. Install Node.js, then from this directory:

   ```bash
   npm install
   npm run watch
   ```

2. In Figma: **Plugins → Development → Import plugin from manifest…** and choose `manifest.json`.

3. Select one or more frames, groups, components, instances, or text layers, run **Copy Machine**, and click **Analyze**.

`npm run build` writes `code.js` and `ui.html` (both gitignored). Re-run or keep `watch` going after source changes.

```bash
npm test    # readability formula tests
npm run lint
```

## How it works

- Visible text nodes in the selection are collected in document order.
- Hidden layers are ignored. Copy under 10 words is not graded (buttons, labels, short UI chrome).
- The **overall grade** is Flesch–Kincaid for scored layers only. If none qualify, the frame is skipped and no scorecard is shown.
- The layer list only includes scored text. Skipped layers sit in a collapsed **Skipped** group with a short reason.
- Click a layer row to select it and zoom the viewport.

English-only for v1. Scores can differ slightly from the Vale CLI because the tokenizer and syllable counter are a JavaScript port, not Vale’s Go implementation.

## Vale thresholds

| Metric | Formula (Vale) | On target |
| --- | --- | --- |
| Flesch–Kincaid (headline) | `(0.39 × words/sentences) + (11.8 × syllables/words) − 15.59` | ≤ 8 |
| Flesch Reading Ease | `206.835 − (1.015 × words/sentences) − (84.6 × syllables/words)` | ≥ 70 |
| Gunning Fog | `0.4 × ((words/sentences) + 100 × complex_words/words)` | ≤ 10 |
| SMOG | `1.0430 × √((polysyllabic_words × 30) / sentences) + 3.1291` | ≤ 10 |
| Coleman–Liau | `(0.0588 × characters/words × 100) − (0.296 × sentences/words × 100) − 15.8` | ≤ 9 |
| Automated Readability Index | `(4.71 × characters/words) + (0.5 × words/sentences) − 21.43` | ≤ 8 |
| LIX | `(words/sentences) + (long_words × 100 / words)` | ≤ 35 |

`characters` is letter count. `complex_words` are 3+ syllable words after stripping `ing` / `es` / `ed`. `polysyllabic_words` are 3+ syllables. `long_words` have more than 6 letters.
