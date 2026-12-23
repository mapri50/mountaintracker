/** Key under which partner names count as the same person: trimmed, case ignored. */
export function partnerKey(name: string) {
  return name.trim().toLowerCase();
}

/**
 * Replaces every partner whose name matches one of `from` (case ignored) by `into`,
 * keeping the position of the first match and dropping duplicates.
 * Returns null when nothing changes.
 */
export function mergePartnerNames(
  partners: string[],
  from: string[],
  into: string
): string[] | null {
  const target = into.trim();
  const keys = new Set([...from, target].map(partnerKey));
  if (!partners.some((name) => keys.has(partnerKey(name)))) return null;

  const merged: string[] = [];
  const seen = new Set<string>();
  for (const name of partners) {
    const next = keys.has(partnerKey(name)) ? target : name.trim();
    const key = partnerKey(next);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push(next);
  }

  const unchanged =
    merged.length === partners.length &&
    merged.every((name, index) => name === partners[index]);
  return unchanged ? null : merged;
}
