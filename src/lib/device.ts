// A stable, anonymous id for this browser, so a laptop can tell sessions from two phones apart
// and sync stays idempotent. Random, not derived from the device; no name, no account.
import { getDb } from "./db";

const KEY = "device-id";

export interface DeviceIdentity {
  id: string;
  label: string; // "Android · Chrome", for people; never used for logic
}

export { deviceLabel, newId } from "./deviceLabel";

import { deviceLabel, newId } from "./deviceLabel";

export async function getDeviceIdentity(): Promise<DeviceIdentity> {
  const db = getDb();
  let id = (await db.settings.get(KEY))?.value as string | undefined;
  if (!id) {
    id = newId();
    await db.settings.put({ key: KEY, value: id });
  }
  return { id, label: deviceLabel() };
}
