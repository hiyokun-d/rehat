// The device list on /phone (who is strapped where) and laptop detection. Pure; no network.
import { describe, expect, test } from "bun:test";
import { isLaptop } from "../src/lib/deviceLabel";
import type { LivePeer } from "../src/lib/live/protocol";
import { buildRoster, takenPlacements } from "../src/lib/live/roster";

const phone = (
  deviceId: string,
  since: number,
  extra: Partial<LivePeer> = {},
) =>
  ({
    deviceId,
    role: "phone",
    label: "Android · Chrome",
    since,
    ...extra,
  }) as LivePeer;

describe("buildRoster", () => {
  const me = phone("b", 200, { placement: { segment: "forearm", side: "R" } });
  const first = phone("a", 100, {
    placement: { segment: "upper-arm", side: "R" },
  });
  const screen = {
    deviceId: "s",
    role: "screen",
    label: "Dashboard",
  } as LivePeer;

  test("numbers devices by join time, the same from every device's view", () => {
    const mine = buildRoster(me, [screen, first]);
    const theirs = buildRoster(first, [me, screen]);
    expect(mine.map((d) => [d.n, d.deviceId])).toEqual([
      [1, "a"],
      [2, "b"],
    ]);
    expect(theirs.map((d) => d.deviceId)).toEqual(["a", "b"]);
    expect(mine.find((d) => d.me)?.name).toBe("HP 2");
  });

  test("leaves screens out and flags no clash for different spots", () => {
    const r = buildRoster(me, [screen, first]);
    expect(r).toHaveLength(2);
    expect(r.some((d) => d.clash)).toBe(false);
    expect(takenPlacements(r)).toEqual({ "upper-arm:R": "HP 1" });
  });

  test("two devices on one spot clash; the other side does not", () => {
    const same = phone("c", 300, {
      placement: { segment: "forearm", side: "R" },
    });
    const left = phone("d", 400, {
      placement: { segment: "forearm", side: "L" },
    });
    const r = buildRoster(me, [first, same, left]);
    expect(r.filter((d) => d.clash).map((d) => d.deviceId)).toEqual(["b", "c"]);
    expect(takenPlacements(r)["forearm:R"]).toBe("HP 3");
  });

  test("a laptop is listed as Laptop, holds no spot and never clashes", () => {
    const lap = phone("l", 50, {
      sensor: false,
      label: "Mac · Chrome",
      placement: { segment: "forearm", side: "R" }, // ignored: no sensor to strap on
    });
    const r = buildRoster(me, [lap]);
    expect(r[0]).toMatchObject({
      name: "Laptop 1",
      laptop: true,
      placement: null,
    });
    expect(r.some((d) => d.clash)).toBe(false);
    expect(takenPlacements(r)).toEqual({});
  });

  test("junk from presence is ignored, devices without a time go last", () => {
    const old = { deviceId: "0", role: "phone", label: "x" } as LivePeer;
    const junk = phone("j", 150, { placement: { segment: "wing" } as never });
    const r = buildRoster(me, [old, junk, null as never]);
    expect(r.map((d) => d.deviceId)).toEqual(["j", "b", "0"]);
    expect(r[0].placement).toBeNull();
  });
});

describe("isLaptop", () => {
  const nav = (userAgent: string, platform: string, maxTouchPoints = 0) => ({
    userAgent,
    platform,
    maxTouchPoints,
  });
  const IPHONE =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1";
  const ANDROID =
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131.0 Mobile Safari/537.36";
  const MAC =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/131.0 Safari/537.36";

  test("real phones are not laptops", () => {
    expect(isLaptop(nav(IPHONE, "iPhone", 5))).toBe(false);
    expect(isLaptop(nav(ANDROID, "Linux armv81", 5))).toBe(false);
  });
  test("desktop browsers are laptops", () => {
    expect(isLaptop(nav(MAC, "MacIntel"))).toBe(true);
    expect(
      isLaptop(
        nav("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0", "Win32"),
      ),
    ).toBe(true);
  });
  test("a phone emulated in desktop DevTools is a laptop", () => {
    expect(isLaptop(nav(IPHONE, "MacIntel", 1))).toBe(true);
    expect(isLaptop(nav(ANDROID, "Win32", 1))).toBe(true);
  });
  test("an iPad with a Mac user agent is not a laptop", () => {
    expect(isLaptop(nav(MAC, "MacIntel", 5))).toBe(false);
  });
});
