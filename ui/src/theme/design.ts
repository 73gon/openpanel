import { createDesign } from '@zonsh/ui'

/**
 * OpenPanel's design: flat and quiet, so the covers stay the loudest thing on a shelf. The primary
 * is a flat fill in the reader's colour; secondary keys, fields and cards are the page's own paper
 * drawn by a hairline; the current row and the chosen segment take a wash of the colour instead of
 * a grey key. Depth is kept for what floats — menus and the reader's bars.
 */
export const panelDesign = createDesign({
  name: 'panel',
  label: 'OpenPanel',
  description:
    'Flat paper parts drawn by hairlines, the colour as a wash on what is chosen.',
  light: 'top',
  lines: 'solid',
  press: 'shade',
  primary: {
    edge: { width: 0, tone: 'none' },
    depth: { kind: 'flat' },
    sheen: 'none',
  },
  raised: {
    fill: 'paper',
    edge: { width: 1, tone: 'soft' },
    depth: { kind: 'flat' },
    sheen: 'none',
  },
  field: {
    fill: 'paper',
    edge: { width: 1, tone: 'soft' },
    depth: { kind: 'flat' },
    focus: 'accent',
  },
  row: {
    fill: { accent: 14 },
    edge: { width: 0, tone: 'none' },
    depth: { kind: 'flat' },
  },
  track: {
    fill: { tint: 60 },
    edge: { width: 0, tone: 'none' },
    depth: { kind: 'flat' },
  },
  selected: {
    // The control surface, not the page's paper: at night the paper is darker than the track, and
    // the chosen segment would sink instead of standing up.
    fill: 'surface',
    edge: { width: 1, tone: 'soft' },
    depth: { kind: 'flat' },
  },
  check: {
    fill: 'paper',
    edge: { width: 1, tone: 'strong' },
    depth: { kind: 'flat' },
  },
  menu: {
    edge: { width: 1, tone: 'hairline' },
    depth: { kind: 'floating', size: 2 },
  },
  card: {
    fill: 'paper',
    // 'soft', not a hairline: a card on the same paper as the page needs an edge you can see at night.
    edge: { width: 1, tone: 'soft' },
    depth: { kind: 'flat' },
  },
  // The kit leaves a field's background image at zon's gradient; a flat paper field has none.
  tokens: { 'field-image': 'none' },
  container: {
    fill: { tint: 30 },
    edge: { width: 0, tone: 'none' },
    depth: { kind: 'flat' },
  },
})
