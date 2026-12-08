// Pure FIFO queue helpers for incoming therapist help pings ("Minta bantuan").
// Kept pure so deduplication, ordering, and flood capping are unit-tested without React.

export interface HelpPing {
  requestId: string;
  patientId: string;
  displayName: string;
  at: string;
}

/** Hard ceiling so an unexpected flood never bloats memory or the DOM. */
export const MAX_HELP_QUEUE = 50;

/**
 * Add an incoming help ping to the queue:
 * - Same patient already waiting: update requestId & timestamp IN PLACE so patient #1 stays
 *   undisturbed and repeated button taps cannot duplicate cards or jump the line.
 * - New patient: append to the end (FIFO), capped at MAX_HELP_QUEUE.
 */
export function enqueueHelpPing(
  queue: readonly HelpPing[],
  incoming: HelpPing,
): HelpPing[] {
  const idx = queue.findIndex((p) => p.patientId === incoming.patientId);
  if (idx !== -1) {
    const next = queue.slice();
    next[idx] = { ...next[idx], ...incoming };
    return next;
  }
  if (queue.length >= MAX_HELP_QUEUE) return queue.slice();
  return [...queue, incoming];
}

/** Remove one patient's ping from the queue; the next waiting patient promotes automatically. */
export function dismissHelpPing(
  queue: readonly HelpPing[],
  patientId: string,
): HelpPing[] {
  return queue.filter((p) => p.patientId !== patientId);
}
