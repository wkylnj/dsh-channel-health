import { SaxesParser } from 'saxes'
import { inspectNativeAnimation, svgAttribute } from './svg-animation.js'

export const PELICAN_PROMPT = [
  'Create a self-contained animated SVG of a pelican riding a bicycle in 2D.',
  'Draw a recognizable pelican and bicycle. Make the wheels and spokes visibly rotate and the rider’s legs visibly pedal in a seamless, automatic loop about 2–4 seconds long.',
  'Use an asymmetric spoke pattern or a contrasting mark on each wheel so its rotation is visible. Do not animate only the background or the whole canvas.',
  'Use native SVG SMIL: place <animateTransform attributeName="transform"> directly inside the visible wheel or leg group, or use <animate> to move numeric geometry such as cx, cy, x, or y.',
  'Give the animations different values or from/to values, a positive dur, and repeatCount="indefinite". They must play immediately without clicking when the SVG is displayed as an image.',
  'Do not use JavaScript, CSS animations, animateMotion, external resources, HTML, or raster images. Return only the complete SVG.',
].join('\n')
export const MAX_SVG_BYTES = 524_288
export const MAX_PELICAN_TEXT_BYTES = MAX_SVG_BYTES + 16_384
const SVG_NS = 'http://www.w3.org/2000/svg'
const MAX_ELEMENTS = 10_000
const GRAPHICS = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'text', 'use'])
const ANIMATIONS = new Set(['animate', 'animatetransform'])
const LOOP_TARGETS = new Set(['g', 'svg', ...GRAPHICS])
const NON_RENDERING = new Set([
  'defs', 'symbol', 'clippath', 'mask', 'pattern', 'marker', 'filter', 'lineargradient', 'radialgradient',
  'title', 'desc', 'metadata', 'style',
])
const BLOCKED = new Set([
  'script', 'foreignobject', 'image', 'feimage', 'iframe', 'object', 'embed',
  'audio', 'video', 'handler', 'link', 'animatemotion', 'animatecolor', 'set', 'discard',
])

/** Permit local paint-server references, not CSS that loads remote resources. */
function localCss(value) {
  if (/@(?:import|font-face)\b|\\/i.test(value)) return false
  return [...value.matchAll(/\burl\s*\(([^)]*)(\)|$)/gi)].every(([, ref, end]) =>
    end === ')' && /^(#[^\s"']+|"#[^\s"]+"|'#[^\s']+')$/u.test(ref.trim()))
}

function hidesArtwork(tag) {
  return svgAttribute(tag, 'display') === 'none'
    || /^(hidden|collapse)$/u.test(svgAttribute(tag, 'visibility'))
    || /^(?:0+(?:\.0*)?|\.0+)%?$/u.test(svgAttribute(tag, 'opacity'))
    || /(?:^|;)\s*(?:display\s*:\s*none\b|visibility\s*:\s*(?:hidden|collapse)\b|opacity\s*:\s*(?:0+(?:\.0*)?|\.0+)%?\s*(?:!|;|$))/iu.test(svgAttribute(tag, 'style'))
}

/** Extract a complete SVG with a safe native animation loop; do not judge artwork. */
export function inspectPelican(text) {
  const start = /<svg(?=[\s/>])/.exec(text ?? '')
  if (!start) return { code: 'SVG_MISSING' }
  const input = text.slice(start.index)
  if (Buffer.byteLength(input) > MAX_PELICAN_TEXT_BYTES) return { code: 'SVG_TOO_LARGE' }
  const parser = new SaxesParser({ xmlns: true })
  const stack = []
  let end = 0
  let elements = 0
  let hasGraphics = false
  let hasMovingLoop = false
  let invalid = false
  let unsafe = false
  let addNamespace = false
  let css = null

  parser.on('error', () => { if (end === 0) invalid = true })
  parser.on('doctype', () => { if (end === 0) unsafe = true })
  parser.on('processinginstruction', () => { if (end === 0) unsafe = true })
  parser.on('opentag', tag => {
    if (end > 0) return
    const parent = stack.at(-1)
    if (!parent) {
      invalid ||= tag.name !== 'svg' || (tag.uri !== '' && tag.uri !== SVG_NS)
      addNamespace = tag.uri === '' && !Object.hasOwn(tag.attributes, 'xmlns')
      if (tag.uri === '' && !addNamespace) invalid = true
    }
    elements++
    const name = tag.local.toLowerCase()
    const graphics = GRAPHICS.has(tag.local)
    hasGraphics ||= graphics
    // Empty namespaces inherited from a bare root are normalized only when
    // there is no explicit reset which would keep a descendant out of SVG.
    const svgElement = tag.uri === SVG_NS || (tag.uri === '' && addNamespace && !Object.hasOwn(tag.attributes, 'xmlns')
      && (!parent || parent.svgElement))
    const hidden = Boolean(parent?.hidden || !svgElement || NON_RENDERING.has(name) || hidesArtwork(tag))
    stack.push({ name: tag.local, svgElement, hidden, graphics: graphics && !hidden, loop: false })
    unsafe ||= BLOCKED.has(name) || (tag.uri !== '' && tag.uri !== SVG_NS)
    if (ANIMATIONS.has(name)) {
      const animation = inspectNativeAnimation(tag, parent?.name)
      unsafe ||= animation.unsafe
      if (!hidden && animation.movingLoop && parent && LOOP_TARGETS.has(parent.name)) parent.loop = true
    }
    if (name === 'style') css = { depth: stack.length, value: '' }
    for (const attr of Object.values(tag.attributes)) {
      const name = attr.local.toLowerCase()
      if (name.startsWith('on') || name === 'src' || name === 'base'
        || (name === 'href' && !/^#[^\s]+$/u.test(attr.value.trim()))
        || (/url\s*\(|(?:^|;)\s*@/i.test(attr.value) && !localCss(attr.value))
        || (name === 'style' && !localCss(attr.value))) unsafe = true
    }
  })
  const collectCss = value => { if (css && end === 0) css.value += value }
  parser.on('text', collectCss)
  parser.on('cdata', collectCss)
  parser.on('closetag', () => {
    if (end > 0) return
    if (css?.depth === stack.length) {
      unsafe ||= !localCss(css.value)
      css = null
    }
    const frame = stack.pop()
    if (!frame) return
    hasMovingLoop ||= frame.loop && frame.graphics
    if (stack.length === 0) end = parser.position
    else if (frame.graphics) stack.at(-1).graphics = true
  })
  try { parser.write(input) } catch { invalid = true }

  if (!end || invalid) return { code: 'SVG_INVALID' }
  if (unsafe) return { code: 'SVG_UNSAFE' }
  if (!hasGraphics) return { code: 'SVG_INVALID' }
  const svg = (addNamespace ? `<svg xmlns="${SVG_NS}"` + input.slice(4, end) : input.slice(0, end))
  if (elements > MAX_ELEMENTS || Buffer.byteLength(svg) > MAX_SVG_BYTES) return { code: 'SVG_TOO_LARGE' }
  if (!hasMovingLoop) return { code: 'SVG_NOT_ANIMATED' }
  return { svg, animated: true }
}
