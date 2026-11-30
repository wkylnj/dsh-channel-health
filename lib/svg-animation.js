// A deliberately small SMIL profile: animation may change geometric attributes
// or a fixed set of numeric presentation attributes on its own parent. It
// cannot change references, CSS, event handlers, or a target elsewhere in SVG.
const TRANSFORMS = new Map([
  ['rotate', [1, 3]], ['translate', [1, 2]], ['scale', [1, 2]], ['skewX', [1]], ['skewY', [1]],
])
const XY = ['svg', 'rect', 'text', 'use']
const SIZE = ['svg', 'rect', 'use']
const GEOMETRY = new Map([
  ['x', XY], ['y', XY], ['width', SIZE], ['height', SIZE],
  ['cx', ['circle', 'ellipse']], ['cy', ['circle', 'ellipse']], ['r', ['circle']],
  ['rx', ['rect', 'ellipse']], ['ry', ['rect', 'ellipse']],
  ['x1', ['line']], ['x2', ['line']], ['y1', ['line']], ['y2', ['line']],
])
const DECORATION = new Set(['opacity', 'fill-opacity', 'stroke-opacity', 'stroke-dashoffset'])
const NUMBER = '[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:e[+-]?\\d+)?'
const SCALAR = new RegExp(`^(${NUMBER})(px|%)?$`, 'i')
const UNITLESS = new RegExp(`^${NUMBER}$`, 'i')
const CLOCK_UNITS = { ms: 0.001, s: 1, min: 60, h: 3600 }
const MODES = new Set(['linear', 'discrete', 'paced', 'spline'])

export function svgAttribute(tag, name) {
  return tag.attributes[name]?.value.trim() ?? ''
}

function clockSeconds(source) {
  const separated = /^([+-]?)(?:(\d+):)?([0-5]\d):([0-5]\d(?:\.\d+)?)$/.exec(source)
  if (separated) {
    const [, sign, hours = 0, minutes, seconds] = separated
    return (sign === '-' ? -1 : 1) * (Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds))
  }
  const decimal = /^([+-]?(?:\d+(?:\.\d+)?|\.\d+))(ms|s|min|h)?$/.exec(source)
  return decimal ? Number(decimal[1]) * CLOCK_UNITS[decimal[2] ?? 's'] : NaN
}

function scalarFrame(source) {
  const match = SCALAR.exec(source)
  if (!match || !Number.isFinite(Number(match[1]))) return null
  const n = Number(match[1])
  return `${n}${n !== 0 && match[2] === '%' ? '%' : ''}`
}

function transformFrame(source, type) {
  if (/,\s*,/u.test(source)) return null
  const parts = source.split(/[\s,]+/u)
  if (!TRANSFORMS.get(type)?.includes(parts.length) || !parts.every(part => UNITLESS.test(part))) return null
  const numbers = parts.map(Number)
  if (!numbers.every(Number.isFinite)) return null
  const [a, b, c] = numbers
  switch (type) {
    // An angle of zero is the same rotation regardless of the center.
    case 'rotate': return a === 0 ? '0' : `${a},${b ?? 0},${c ?? 0}`
    case 'translate': return `${a},${b ?? 0}`
    case 'scale': return `${a},${b ?? a}`
    default: return String(a)
  }
}

function changesValue(tag, parse) {
  const values = svgAttribute(tag, 'values')
  if (values) {
    const frames = values.replace(/;\s*$/u, '').split(';').map(frame => parse(frame.trim()))
    return frames.every(frame => frame !== null) && frames.some(frame => frame !== frames[0])
  }
  const from = parse(svgAttribute(tag, 'from'))
  const to = parse(svgAttribute(tag, 'to'))
  return from !== null && to !== null && from !== to
}

/** Check a declarative loop, not the visual quality or pixels of the result. */
export function inspectNativeAnimation(tag, targetElement) {
  const target = svgAttribute(tag, 'attributeName')
  const transform = tag.local === 'animateTransform' && target === 'transform'
  const geometry = tag.local === 'animate' && GEOMETRY.has(target)
  const decoration = tag.local === 'animate' && DECORATION.has(target)
  if ((!transform && !geometry && !decoration) || Object.values(tag.attributes).some(attr => attr.local.toLowerCase() === 'href')) {
    return { unsafe: true, movingLoop: false }
  }
  if (decoration || (geometry && !GEOMETRY.get(target).includes(targetElement))) return { unsafe: false, movingLoop: false }

  const duration = clockSeconds(svgAttribute(tag, 'dur'))
  const begin = clockSeconds(svgAttribute(tag, 'begin') || '0s')
  const count = svgAttribute(tag, 'repeatCount')
  const repeat = svgAttribute(tag, 'repeatDur')
  const unbounded = [svgAttribute(tag, 'end'), svgAttribute(tag, 'max'), repeat]
    .every(value => !value || value === 'indefinite')
  const infinite = count === 'indefinite' || (!count && repeat === 'indefinite')
  const type = svgAttribute(tag, 'type') || 'translate'
  const movingLoop = Number.isFinite(duration) && duration > 0 && Number.isFinite(begin) && begin <= 2
    && infinite && unbounded && MODES.has(svgAttribute(tag, 'calcMode') || 'linear')
    && changesValue(tag, transform ? source => transformFrame(source, type) : scalarFrame)
  return { unsafe: false, movingLoop }
}
