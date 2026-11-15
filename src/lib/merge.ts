/**
 * Decides what to download and what to upload when this device meets the cloud.
 * One rule per piece of data: the side that changed it last wins.
 * A deletion is a "tombstone" row, so deleting on one device deletes everywhere.
 */
export const TOMBSTONE = { $deleted: true }
export const isTombstone = (v: unknown) => typeof v === 'object' && v !== null && (v as { $deleted?: unknown }).$deleted === true

export interface Side {
  exists: boolean
  /** ms; 0 = never */
  t: number
}

export interface RemoteRow {
  key: string
  value: unknown
  updated_at: string
}

export interface Plan {
  /** take the cloud's version (value undefined = it was deleted) */
  pull: { key: string; value: unknown; t: number }[]
  /** send this device's version up */
  push: string[]
}

/**
 * preferRemote: the first sync on a device. The account's data wins over whatever is on the device,
 * so setting up a new phone can never overwrite real grades.
 */
export function planMerge(local: Map<string, Side>, remote: RemoteRow[], skip: Set<string>, preferRemote = false): Plan {
  const rows = new Map(remote.map((r) => [r.key, r]))
  const keys = new Set([...local.keys(), ...rows.keys()])
  const plan: Plan = { pull: [], push: [] }

  for (const key of keys) {
    if (skip.has(key)) continue
    const row = rows.get(key)
    const L = local.get(key) ?? { exists: false, t: 0 }
    // saved before sync existed: counts as newer than "nothing in the cloud"
    const lt = L.exists && L.t === 0 ? 1 : L.t
    const R: Side = row ? { exists: !isTombstone(row.value), t: Date.parse(row.updated_at) } : { exists: false, t: 0 }

    if (preferRemote && R.exists) {
      plan.pull.push({ key, value: row!.value, t: R.t })
    } else if (R.t > lt) {
      if (R.exists || L.exists) plan.pull.push({ key, value: R.exists ? row!.value : undefined, t: R.t })
    } else if (lt > R.t) {
      if (L.exists || R.exists) plan.push.push(key)
    }
  }
  return plan
}
