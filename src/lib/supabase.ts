import { createClient } from '@supabase/supabase-js'

/**
 * The one Supabase client. The publishable key is safe in the browser:
 * Row Level Security (and the storage policies) only let each student reach their own data.
 */
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined
export const supabase = url && key ? createClient(url, key) : null
