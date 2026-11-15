export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    try {
      return crypto.randomUUID()
    } catch {
      // falls through on insecure origins
    }
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}
