/** UI convenience only. The database is the guard.
 * @param {Set<string>} granted
 * @param {string|string[]|null|undefined} needed any one of these is enough */
export function allows(granted, needed) {
  if (!needed) return true
  return [needed].flat().some((p) => granted.has(p))
}
