/**
 * Tooth reference data.
 * FDI two-digit notation and the Universal (ADA) system.
 * Eruption ranges follow the ADA eruption charts; root counts are the typical anatomy.
 */
export type Dentition = 'permanent' | 'primary'
export type Arch = 'maxillary' | 'mandibular'
export type Side = 'right' | 'left'

export interface Tooth {
  fdi: number
  universal: string
  name: string
  type: string
  dentition: Dentition
  arch: Arch
  side: Side
  /** 1 = central incisor (closest to midline) */
  position: number
  roots: string
  eruption: string
}

interface ToothKind {
  type: string
  roots: { maxillary: string; mandibular: string }
  eruption: { maxillary: string; mandibular: string }
}

const permanentKinds: ToothKind[] = [
  { type: 'central incisor', roots: { maxillary: '1', mandibular: '1' }, eruption: { maxillary: '7–8 years', mandibular: '6–7 years' } },
  { type: 'lateral incisor', roots: { maxillary: '1', mandibular: '1' }, eruption: { maxillary: '8–9 years', mandibular: '7–8 years' } },
  { type: 'canine', roots: { maxillary: '1 (longest in the mouth)', mandibular: '1' }, eruption: { maxillary: '11–12 years', mandibular: '9–10 years' } },
  { type: 'first premolar', roots: { maxillary: '2 (buccal and palatal)', mandibular: '1' }, eruption: { maxillary: '10–11 years', mandibular: '10–12 years' } },
  { type: 'second premolar', roots: { maxillary: '1', mandibular: '1' }, eruption: { maxillary: '10–12 years', mandibular: '11–12 years' } },
  { type: 'first molar', roots: { maxillary: '3 (mesiobuccal, distobuccal, palatal)', mandibular: '2 (mesial and distal)' }, eruption: { maxillary: '6–7 years', mandibular: '6–7 years' } },
  { type: 'second molar', roots: { maxillary: '3 (mesiobuccal, distobuccal, palatal)', mandibular: '2 (mesial and distal)' }, eruption: { maxillary: '12–13 years', mandibular: '11–13 years' } },
  { type: 'third molar', roots: { maxillary: 'Variable, often fused', mandibular: 'Variable, usually 2, often fused' }, eruption: { maxillary: '17–21 years', mandibular: '17–21 years' } },
]

const primaryKinds: ToothKind[] = [
  { type: 'central incisor', roots: { maxillary: '1', mandibular: '1' }, eruption: { maxillary: '8–12 months', mandibular: '6–10 months' } },
  { type: 'lateral incisor', roots: { maxillary: '1', mandibular: '1' }, eruption: { maxillary: '9–13 months', mandibular: '10–16 months' } },
  { type: 'canine', roots: { maxillary: '1', mandibular: '1' }, eruption: { maxillary: '16–22 months', mandibular: '17–23 months' } },
  { type: 'first molar', roots: { maxillary: '3', mandibular: '2' }, eruption: { maxillary: '13–19 months', mandibular: '14–18 months' } },
  { type: 'second molar', roots: { maxillary: '3', mandibular: '2' }, eruption: { maxillary: '25–33 months', mandibular: '23–31 months' } },
]

/** FDI quadrant → arch & side (patient's side). */
const quadrants = {
  permanent: [
    { q: 1, arch: 'maxillary', side: 'right' },
    { q: 2, arch: 'maxillary', side: 'left' },
    { q: 3, arch: 'mandibular', side: 'left' },
    { q: 4, arch: 'mandibular', side: 'right' },
  ],
  primary: [
    { q: 5, arch: 'maxillary', side: 'right' },
    { q: 6, arch: 'maxillary', side: 'left' },
    { q: 7, arch: 'mandibular', side: 'left' },
    { q: 8, arch: 'mandibular', side: 'right' },
  ],
} as const

/**
 * Universal numbering runs clockwise from the patient's upper right:
 * permanent 1–16 upper (18 → 28), 17–32 lower (38 → 48); primary A–J upper, K–T lower.
 */
function universalFor(dentition: Dentition, arch: Arch, side: Side, position: number): string {
  const n = dentition === 'permanent' ? 8 : 5
  let index: number // 0-based clockwise index
  if (arch === 'maxillary') index = side === 'right' ? n - position : n + position - 1
  else index = side === 'left' ? 2 * n + (n - position) : 3 * n + position - 1
  return dentition === 'permanent' ? String(index + 1) : String.fromCharCode(65 + index)
}

function build(dentition: Dentition): Tooth[] {
  const kinds = dentition === 'permanent' ? permanentKinds : primaryKinds
  return quadrants[dentition].flatMap(({ q, arch, side }) =>
    kinds.map((k, i) => {
      const position = i + 1
      return {
        fdi: q * 10 + position,
        universal: universalFor(dentition, arch, side, position),
        name: `${arch === 'maxillary' ? 'Maxillary' : 'Mandibular'} ${side} ${k.type}`,
        type: k.type,
        dentition,
        arch,
        side,
        position,
        roots: k.roots[arch],
        eruption: k.eruption[arch],
      }
    }),
  )
}

export const permanentTeeth = build('permanent')
export const primaryTeeth = build('primary')
export const teethFor = (d: Dentition) => (d === 'permanent' ? permanentTeeth : primaryTeeth)
