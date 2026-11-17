import { useEffect, useState } from 'react'
import { site } from '../data/site'
import { supabase } from './supabase'
import { syncState } from './sync'

/**
 * Invite links (supabase/referrals.sql). A student's link carries ?ref= and the first 8 characters
 * of their account id. Whoever arrives through it and makes an account is credited to them, once.
 */
const KEY = 'dental-desk:ref'
const CODE = /^[0-9a-f]{8}$/

/** On every visit: remember the code from ?ref=, for after the visitor signs up. */
export function captureReferral() {
  try {
    const code = new URLSearchParams(location.search).get('ref')?.toLowerCase()
    if (code && CODE.test(code)) localStorage.setItem(KEY, code)
  } catch {
    /* private mode: no credit, nothing breaks */
  }
}

/** Once signed in: credit the code (the server ignores old accounts and repeats), then forget it. */
export async function claimReferral() {
  if (!supabase) return
  let code: string | null = null
  try {
    code = localStorage.getItem(KEY)
  } catch {
    return
  }
  if (!code) return
  const { error } = await supabase.rpc('claim_referral', { p_code: code })
  if (!error) {
    try {
      localStorage.removeItem(KEY)
    } catch {
      /* fine */
    }
  }
}

/** The signed-in student's own link to a page of the app, e.g. personalLink('/quiz/…'). */
export function personalLink(path = '') {
  const id = syncState().userId
  return `${site.url}${path}${id ? `${path.includes('?') ? '&' : '?'}ref=${id.slice(0, 8)}` : ''}`
}

/** How many classmates joined through this student's link, and their first names. */
export function useMyReferrals() {
  const [data, setData] = useState<{ count: number; names: string[] }>()
  useEffect(() => {
    supabase
      ?.rpc('my_referrals')
      .then(({ data: d }) => d && setData(d as { count: number; names: string[] }))
  }, [])
  return data
}
