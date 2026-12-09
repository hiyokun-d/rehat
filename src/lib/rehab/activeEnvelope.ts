/**
 * Pick the active envelope from a list ordered newest-first (`version: "desc"`).
 * When `activeEnvelopeVersion` is null (legacy rows) or not found, falls back to the newest row.
 */
export function resolveActiveEnvelope<T extends { version: number }>(
  envelopes: readonly T[],
  activeEnvelopeVersion: number | null | undefined,
): T | null {
  if (envelopes.length === 0) return null;
  if (activeEnvelopeVersion != null) {
    const match = envelopes.find((e) => e.version === activeEnvelopeVersion);
    if (match) return match;
  }
  return envelopes[0];
}
