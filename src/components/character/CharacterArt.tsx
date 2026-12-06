/** The Character as layered flat SVG in the "sticker outline" style, used at every size. */
import { HAIR_COLORS, SKIN_COLORS, TOP_COLORS, type CharacterLook } from '@/lib/character'
import { cn } from '@/lib/utils'

/** Parts of the drawing to show, as SVG viewBoxes. */
export const CHARACTER_VIEWS = {
  full: '0 0 200 280',
  /** Head and shoulders, for the small round avatars. */
  head: '30 20 140 150',
  hair: '30 20 140 140',
  face: '45 55 110 100',
  top: '45 130 110 85',
  bottom: '45 180 110 80',
  shoes: '55 215 90 60',
  hat: '30 0 140 140',
  glasses: '45 55 110 90',
  bag: '40 130 135 110',
} as const

const INK = '#2f2a3a'
const OUTLINE = { stroke: INK, strokeWidth: 3.5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const

const shape = (d: string, fill: string) => <path d={d} fill={fill} {...OUTLINE} />
const dot = (cx: number, cy: number, r: number, fill: string) => <circle cx={cx} cy={cy} r={r} fill={fill} {...OUTLINE} />
const box = (x: number, y: number, width: number, height: number, rx: number, fill: string) => (
  <rect x={x} y={y} width={width} height={height} rx={rx} fill={fill} {...OUTLINE} />
)
const line = (d: string, width = 4, color: string = INK) => (
  <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" />
)

const eye = (x: number) => (
  <>
    <circle cx={x} cy={96} r={5.5} fill={INK} />
    <circle cx={x + 2} cy={94} r={2} fill="#fff" />
  </>
)
const bigEye = (x: number) => (
  <>
    {dot(x, 96, 9, INK)}
    <circle cx={x + 3} cy={93} r={3.5} fill="#fff" />
  </>
)

function Face({ face }: { face: CharacterLook['face'] }) {
  const features = {
    smile: <>{eye(80)}{eye(120)}{line('M90 114Q100 122 110 114')}</>,
    happy: <>{line('M72 98Q80 88 88 98')}{line('M112 98Q120 88 128 98')}{shape('M88 112Q100 130 112 112Z', '#e11d48')}</>,
    wow: <>{bigEye(80)}{bigEye(120)}{dot(100, 117, 5, '#e11d48')}</>,
  }[face]
  return (
    <>
      {features}
      <ellipse cx={68} cy={112} rx={9} ry={5} fill="#fb7185" opacity={0.45} />
      <ellipse cx={132} cy={112} rx={9} ry={5} fill="#fb7185" opacity={0.45} />
    </>
  )
}

export function CharacterArt({
  look,
  view = 'full',
  idle = false,
  className,
}: {
  look: CharacterLook
  view?: keyof typeof CHARACTER_VIEWS
  /** A small idle movement; it stays still with reduced motion on. */
  idle?: boolean
  className?: string
}) {
  const skin = SKIN_COLORS[look.skin]
  const hair = HAIR_COLORS[look.hairColor]
  const color = TOP_COLORS[look.topColor]

  const hairBack = {
    short: null,
    bob: shape('M48 92Q40 30 100 28Q160 30 152 92L156 134Q130 146 100 140Q70 146 44 134Z', hair),
    pony: <>{dot(160, 100, 22, hair)}{dot(150, 70, 14, hair)}</>,
  }[look.hair]
  const hairFront = {
    short: shape('M54 90Q50 36 100 36Q150 36 146 90Q132 62 112 60Q90 78 54 90Z', hair),
    bob: shape('M54 92Q56 40 100 40Q144 40 146 92Q130 66 100 66Q70 66 54 92Z', hair),
    pony: shape('M54 90Q52 38 100 38Q148 38 146 90Q136 56 104 54Q96 76 54 90Z', hair),
  }[look.hair]

  const bottom = {
    jeans: shape('M72 194H128L126 252H106L100 214L94 252H74Z', '#3b82f6'),
    shorts: shape('M72 194H128L128 224H104L100 214L96 224H72Z', '#a16207'),
    skirt: shape('M74 192H126L140 230Q100 242 60 230Z', '#f472b6'),
  }[look.bottom]
  const shoe = (x: number, fill: string) => shape(`M${x} 250H${x + 22}Q${x + 30} 266 ${x + 22} 266H${x - 4}Q${x - 6} 252 ${x} 250Z`, fill)
  const shoes = {
    sneaker: <>{shoe(72, '#fff')}{shoe(106, '#fff')}{line('M72 260H94', 3, '#ef4444')}{line('M106 260H128', 3, '#ef4444')}</>,
    school: <>{shoe(72, '#1f2937')}{shoe(106, '#1f2937')}</>,
  }[look.shoes]

  const body = 'M72 150Q100 138 128 150L132 200Q100 208 68 200Z'
  const top = {
    tee: shape(body, color),
    stripe: <>{shape(body, '#fff')}{line('M72 164H128', 7, color)}{line('M71 180H129', 7, color)}</>,
    uniform: (
      <>
        {shape(body, '#fff')}
        {shape('M84 146L100 162L116 146L108 142L100 150L92 142Z', '#e2e8f0')}
        {shape('M96 158H104L108 188L100 196L92 188Z', '#1e3a8a')}
      </>
    ),
  }[look.top]
  const sleeveColor = look.top === 'tee' ? color : '#fff'
  const arm = (x: number, angle: number) => <g transform={`rotate(${angle} ${x + 9} 156)`}>{box(x, 150, 18, 56, 9, skin)}</g>
  const sleeve = (x: number, angle: number) => <g transform={`rotate(${angle} ${x + 10} 156)`}>{box(x, 149, 20, 24, 9, sleeveColor)}</g>

  const hat = {
    none: null,
    cap: <>{shape('M56 66Q58 30 100 30Q142 30 144 66Z', '#ef4444')}{shape('M96 62Q140 52 170 70Q140 78 96 70Z', '#b91c1c')}</>,
  }[look.hat]
  const glasses = {
    none: null,
    round: (
      <g fill="none" stroke={INK} strokeWidth={3.5}>
        <circle cx={80} cy={96} r={14} />
        <circle cx={120} cy={96} r={14} />
        <path d="M94 96H106" />
      </g>
    ),
  }[look.glasses]
  const bag = {
    none: { back: null, front: null },
    back: {
      back: box(48, 146, 104, 60, 20, '#f97316'),
      front: <>{line('M78 148Q74 176 80 192', 7, '#c2410c')}{line('M122 148Q126 176 120 192', 7, '#c2410c')}</>,
    },
  }[look.bag]

  // The head is drawn a touch larger than the body, around the neck.
  const headScale = 'translate(100 146) scale(1.06) translate(-100 -146)'

  return (
    <svg viewBox={CHARACTER_VIEWS[view]} className={className} aria-hidden="true" focusable="false">
      <ellipse cx={100} cy={268} rx={52} ry={7} fill="#000" opacity={0.12} />
      <g className={cn(idle && 'character-idle')}>
        <g transform={headScale}>{hairBack}</g>
        {bag.back}
        {box(76, 204, 18, 52, 8, skin)}
        {box(106, 204, 18, 52, 8, skin)}
        {bottom}
        {shoes}
        {arm(56, 14)}
        {arm(126, -14)}
        {sleeve(55, 14)}
        {sleeve(125, -14)}
        {top}
        {bag.front}
        <g transform={headScale}>
          <ellipse cx={100} cy={92} rx={50} ry={54} fill={skin} {...OUTLINE} />
          <Face face={look.face} />
          {glasses}
          {hairFront}
          {hat}
        </g>
      </g>
    </svg>
  )
}
