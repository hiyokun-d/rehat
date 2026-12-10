"use client";
// /phone — works on its own (phone-only) or paired with a screen (laptop or another phone).
// Home: who holds the phone, "Mulai", pairing (QR or code), history, sensors on this phone.
// Session: calibrate, exercise, get cues. All safety logic runs here (edge), see usePhoneSession.
// History: every finished session is saved on this phone (works offline) and synced to a paired
// screen; it can also be shared as a file. See SessionHistory and docs/NOTES.md.
import {
  ArrowLeft,
  Bluetooth,
  ChevronRight,
  CloudCheck,
  Cpu,
  Crosshair,
  FlaskConical,
  HeartHandshake,
  History,
  Link2Off,
  ListChecks,
  LogIn,
  LogOut,
  MonitorSmartphone,
  OctagonX,
  Play,
  Radio,
  ScanLine,
  ShieldAlert,
  SlidersHorizontal,
  Square,
  UserRound,
  VolumeX,
  Wrench,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PhasePill, RelayPill, SensorPill } from "@/components/ConnectionPills";
import { EmergencyCall } from "@/components/care/EmergencyCall";
import { Sk } from "@/components/fx/Morph";
import { PageIn } from "@/components/fx/PageIn";
import { SwitchView } from "@/components/fx/SwitchView";
import { LiveChart } from "@/components/LiveChart";
import { QrScanner } from "@/components/QrScanner";
import { CapabilityList } from "@/components/rehab/CapabilityList";
import { EnvelopeCard } from "@/components/rehab/EnvelopeCard";
import { extrasRows } from "@/components/rehab/extrasRows";
import { IoTPage } from "@/components/rehab/IoTPage";
import { PlacementPicker } from "@/components/rehab/PlacementPicker";
import { RawSampleCard } from "@/components/rehab/RawSampleCard";
import { RecordingsCard } from "@/components/rehab/RecordingsCard";
import { SessionHistory } from "@/components/rehab/SessionHistory";
import { Alert } from "@/components/ui/Alert";
import { AppNav, NavSpacer } from "@/components/ui/AppNav";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CodeInput } from "@/components/ui/CodeInput";
import { hasDemo } from "@/components/ui/DemoLogin";
import { Disclosure } from "@/components/ui/Disclosure";
import { Screen } from "@/components/ui/Screen";
import { Stat } from "@/components/ui/Stat";
import { Tabs } from "@/components/ui/Tabs";
import { usePhoneSession } from "@/hooks/usePhoneSession";
import { useRelay } from "@/hooks/useRelay";
import { useSessions } from "@/hooks/useSessions";
import { useUrlTab } from "@/hooks/useUrlTab";
import { useWakeLock } from "@/hooks/useWakeLock";
import {
  applyBundle,
  bundleItems,
  claimedVersion,
  envelopeFor,
  findBundleExercise,
} from "@/lib/api/bundleCache";
import { playChime, unlockAudioOnFirstTap } from "@/lib/chime";
import { cn } from "@/lib/cn";
import { getDb } from "@/lib/db";
import { type DeviceIdentity, getDeviceIdentity } from "@/lib/device";
import { isLaptop } from "@/lib/deviceLabel";
import { vibrateCue } from "@/lib/haptics";
import {
  isPlacement,
  type Placement,
  placementLabel,
  SEGMENTS,
} from "@/lib/live/placement";
import { buildRoster, takenPlacements } from "@/lib/live/roster";
import { CUES } from "@/lib/rehab/cues";
import {
  EXERCISES,
  type ExerciseId,
  exerciseSegment,
  segmentExercise,
} from "@/lib/rehab/defaults";
import type { PhoneInfo, ScreenPayloads } from "@/lib/rehab/messages";
import type { SessionConfig } from "@/lib/rehab/session";
import type { Reporter, SessionSummary } from "@/lib/rehab/summary";
import { BleSource } from "@/lib/sensor/bleSource";
import {
  type Capability,
  DeviceExtrasReader,
  detectCapabilities,
} from "@/lib/sensor/deviceExtras";
import { PhoneSource } from "@/lib/sensor/phoneSource";
import type { Recording } from "@/lib/sensor/recording";
import { ReplaySource } from "@/lib/sensor/replaySource";
import { syntheticFlexion } from "@/lib/sensor/synthetic";
import {
  indonesianVoice,
  speak,
  unlockSpeech,
  waitForVoices,
} from "@/lib/speech";
import { AccountCard } from "./AccountCard";
import { ActingHistory } from "./ActingHistory";
import { ActingStrip } from "./ActingStrip";
import { DeviceRoster, LaptopNotice } from "./DeviceRoster";
import { LimitsMissing } from "./LimitsMissing";
import { LiveHero } from "./LiveHero";
import { LiveInfo } from "./LiveInfo";
import { MyQuickReport } from "./MyQuickReport";
import { MyServerHistory } from "./MyServerHistory";
import { HelpButton, NurseMessageCard } from "./NurseContact";
import { PauseModal, TargetDoneModal } from "./PauseModal";
import { CodeSignIn, LinkSignIn } from "./PhoneSetup";
import { PING_EVENT } from "./PingFlash";
import { useBackend } from "./useBackend";
import { usePatientLive } from "./usePatientLive";

type Problem = "insecure" | "denied" | "unsupported" | "ble" | null;
const CONFIG_KEY = "phone-config";
const WHO_KEY = "who";

/** Shows the active therapist (or local example) limits alongside live angle and speed stats. */
function TherapistLimitSummary({
  fromScreen,
  isExample,
  maxAngleDeg,
  maxVelDegPerS,
  targetReps,
  version,
  peakAngleDeg,
  velDegS,
}: {
  fromScreen: boolean;
  isExample: boolean;
  maxAngleDeg: number;
  maxVelDegPerS: number;
  targetReps?: number | null;
  version: number | null;
  peakAngleDeg: number;
  velDegS: number;
}) {
  return (
    <div className="space-y-3">
      <p className="text-base tabular-nums text-muted">
        {isExample
          ? "Batas contoh (mode lokal)"
          : `Batas dari ${fromScreen ? "layar terapis" : "terapis"}`}
        : sudut maks {maxAngleDeg}° · speed maks {maxVelDegPerS}°/s
        {targetReps != null ? ` · target ${targetReps} rep` : ""}
        {version !== null ? ` · versi ${version}` : ""}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Sudut maks" value={peakAngleDeg.toFixed(0)} unit="°" />
        <Stat label="Kecepatan" value={velDegS.toFixed(0)} unit="°/s" />
      </div>
    </div>
  );
}

/** Main exercise buttons: stay pinned above the bottom bar outside PageIn so parent
 *  transforms never break sticky positioning or hide the calibrate/stop buttons. */
const ACTION_DOCK_WRAP =
  "pointer-events-none fixed inset-x-0 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-20 mx-auto w-full max-w-md px-4";
const ACTION_DOCK =
  "pointer-events-auto rounded-(--radius-card) border border-border/50 bg-surface/85 p-2 shadow-(--shadow-card) backdrop-blur-xl";
const PLACEMENT_KEY = "placement";
/** Sessions per relay message: keeps each message well under ~200 KB. */
const SYNC_CHUNK = 10;

// Start screen sections (29 Nov 2026: one long page was too crowded on a phone).
const PHONE_TABS = ["train", "history", "account"] as const;
type PhoneTab = (typeof PHONE_TABS)[number];

export function PhoneApp() {
  useEffect(() => unlockAudioOnFirstTap(), []);
  const [code, setCode] = useState("");
  const [fromQr, setFromQr] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [started, setStarted] = useState(false);
  const [view, setView] = useState<"main" | "history">("main");
  const [tab, setTab] = useUrlTab<PhoneTab>("tab", PHONE_TABS, "train");
  const [problem, setProblem] = useState<Problem>(null);
  const [noVoice, setNoVoice] = useState(false);
  const [stoppedSick, setStoppedSick] = useState(false);
  const [device, setDevice] = useState<DeviceIdentity | null>(null);
  const [reporter, setReporter] = useState<Reporter>("patient");
  const [caps, setCaps] = useState<Capability[]>([]);
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  const [targetDone, setTargetDone] = useState<SessionSummary | null>(null);
  const [savedPlacement, setPlacement] = useState<Placement | null>(null);
  // A laptop / desktop browser has no motion sensor: it is labelled "Laptop" in the room and
  // never claims a body spot, even if a placement was saved earlier in this browser. Detected
  // after mount (no navigator on the server).
  const [laptop, setLaptop] = useState(false);
  const placement = laptop ? null : savedPlacement;
  const [sensorMode, setSensorMode] = useState<"phone" | "iot">("phone");
  // Team request (30 Nov): the Akun tab only shows what a patient needs. Local LAN screen,
  // sensor capability list and the no-sensor tools (synthetic data, BLE, replay) stay reachable
  // with /phone?dev=1 (demo + testing). Read after mount so server and client HTML match.
  const [devTools, setDevTools] = useState(false);
  useEffect(() => {
    setDevTools(new URLSearchParams(window.location.search).has("dev"));
  }, []);
  const allSessions = useSessions();
  const backend = useBackend();
  const router = useRouter();
  // First question on /phone: patient or caregiver? (team, 1 Dec 2026). Remembered on this
  // phone. Caregivers go to /care; they come back here only through "Mulai dari HP aku"
  // (?for=<patient>), which skips the question.
  const [who, setWho] = useState<"patient" | "caregiver" | null | undefined>(
    undefined,
  );
  const [forParam, setForParam] = useState(false);
  useEffect(() => {
    setForParam(new URLSearchParams(location.search).has("for"));
    getDb()
      .settings.get(WHO_KEY)
      .then((r) =>
        setWho(
          r?.value === "patient" || r?.value === "caregiver" ? r.value : null,
        ),
      )
      .catch(() => setWho(null));
  }, []);
  const chooseWho = (w: "patient" | "caregiver") => {
    setWho(w);
    getDb()
      .settings.put({ key: WHO_KEY, value: w })
      .catch(() => {});
    if (w === "caregiver") router.push("/care");
  };
  const signedIn = backend.auth.status === "in";
  const myId = backend.auth.status === "in" ? backend.auth.userId : null;
  // Local history per account: a shared phone shows each patient only their own sessions.
  // Older rows saved before this existed have no owner (undefined) and stay visible to all.
  const sessions = useMemo(
    () =>
      allSessions.filter((x) => x.ownerId === undefined || x.ownerId === myId),
    [allSessions, myId],
  );
  const paired = code.length === 4;
  // From feature detection after mount (not during render: the server render has no window).
  const canScan = caps.some((c) => c.id === "qr" && c.status === "yes");
  const canBle = caps.some((c) => c.id === "bluetooth" && c.status === "yes");

  // Pairing no longer waits for Mulai: a paired phone can sync its history before exercising.
  const relay = useRelay({
    role: "phone",
    roomId: code,
    // The relay needs a login (one-time ticket). Signed out, the phone works on its own.
    enabled: paired && signedIn,
    getTicket: backend.getTicket,
    onMessage: (m) => {
      if (m.type === "config")
        s.setConfig(m.payload as ScreenPayloads["config"]);
      if (m.type === "sync-request") {
        const { deviceId, have } = m.payload as ScreenPayloads["sync-request"];
        if (deviceId !== device?.id) return;
        const known = new Set(have);
        sendSessions(sessions.filter((x) => !known.has(x.id) || !x.syncedAt));
      }
      if (m.type === "sessions-ack") {
        const at = new Date().toISOString();
        const { ids } = m.payload as ScreenPayloads["sessions-ack"];
        getDb()
          .sessions.where("id")
          .anyOf(ids)
          .modify({ syncedAt: at })
          .catch(() => {});
      }
    },
  });
  const linked = relay.state === "open" && relay.peers.screens > 0;
  const { send } = relay;

  const sessionRef = useRef<{ pause: () => void } | null>(null);
  // Signed in as a patient: the phone also joins its own cloud room (patient:<id>) so the nurse
  // dashboard sees it live, alongside any other phones on the same patient.
  const patientLive = usePatientLive({
    userId: backend.auth.status === "in" ? backend.auth.userId : null,
    actingFor: backend.acting?.id ?? null,
    device,
    placement,
    hasSensor: !laptop,
    onPause: () => sessionRef.current?.pause(),
    onRefreshBundle: () => void backend.refreshBundle(true),
    onPing: (kind) => {
      window.dispatchEvent(new CustomEvent(PING_EVENT, { detail: kind }));
      playChime(kind === "find" ? 4 : 2);
      vibrateCue();
      if (kind === "call") speak("Terapis memanggil. Cek HP kamu ya.");
      if (kind === "find") speak("HP ini di sini.");
    },
  });
  // Everyone strapped on this patient right now, and which spots the OTHER devices hold.
  const inRoom = patientLive.isPatient === true || !!backend.acting;
  const { me: liveMe, peers: livePeers } = patientLive;
  const roster = useMemo(
    () => (liveMe ? buildRoster(liveMe, livePeers) : []),
    [liveMe, livePeers],
  );
  const taken = useMemo(() => takenPlacements(roster), [roster]);
  const liveSend = patientLive.send;
  const sayNurse = useCallback((t: string) => speak(t), []);
  const sendAll = useCallback(
    <P,>(type: string, payload: P) => {
      send(type, payload);
      liveSend(type, payload);
    },
    [send, liveSend],
  );

  const sendSessions = useCallback(
    (list: SessionSummary[]) => {
      for (let i = 0; i < list.length; i += SYNC_CHUNK)
        send("sessions", {
          sessions: list
            .slice(i, i + SYNC_CHUNK)
            .map(({ syncedAt: _, ownerId: __, ...rest }) => rest),
        });
    },
    [send],
  );

  // Every finished session is stored first, then sent: losing Wi-Fi never loses a session.
  const saveSession = useCallback(
    (x: SessionSummary) => {
      const row = { ...x, syncedAt: undefined, ownerId: myId };
      getDb()
        .sessions.put(row)
        .catch(() => {});
      sendSessions([row]);
    },
    [sendSessions, myId],
  );

  const s = usePhoneSession({
    send: sendAll,
    reporter,
    device,
    onSessionEnd: (x) => {
      saveSession(x);
      setLastSaved(x.id);
      const target = x.config.envelope.targetReps;
      if (target != null && x.reps >= target) setTargetDone(x);
      void backend.enqueueSession(x);
    },
  });
  sessionRef.current = s;
  useWakeLock(started);
  // A connected screen owns the settings; otherwise the phone sets them itself.
  const screenOwnsConfig = linked;

  useEffect(() => {
    if (!window.isSecureContext) setProblem("insecure");
    setCaps(detectCapabilities());
    setLaptop(isLaptop());
    // Opened from the QR on a screen: /phone?room=1234 pre-fills the code.
    // The user still taps Mulai, because iOS only grants motion access from a tap.
    const room = new URLSearchParams(location.search).get("room");
    if (room && /^\d{4}$/.test(room)) {
      setCode(room);
      setFromQr(true);
    }
    getDeviceIdentity()
      .then(setDevice)
      .catch(() => {});
    getDb()
      .settings.get(PLACEMENT_KEY)
      .then((r) => r && isPlacement(r.value) && setPlacement(r.value))
      .catch(() => {});
  }, []);

  // Introduce ourselves on every (re)join; the screen answers with config + a sync request.
  useEffect(() => {
    if ((relay.state !== "open" && patientLive.state !== "open") || !device)
      return;
    sendAll<PhoneInfo>("hello", {
      userAgent: navigator.userAgent,
      hasIndonesianVoice: !noVoice,
      deviceId: device.id,
      deviceLabel: device.label,
      capabilities: caps,
    });
  }, [relay.state, patientLive.state, device, noVoice, caps, sendAll]);

  // Phone-only mode remembers the last limits on this device.
  const { setConfig, config: sessionConfig } = s;
  const phase0 = s.snap.phase;
  useEffect(() => {
    getDb()
      .settings.get(CONFIG_KEY)
      .then((row) => row && setConfig(row.value as SessionConfig))
      .catch(() => {});
  }, [setConfig]);

  // The therapist's versioned envelope wins over local limits, but only between sessions and not
  // while a connected screen is setting the limits.
  const { cache } = backend;
  useEffect(() => {
    if (linked || phase0 !== "idle") return;
    let base = sessionConfig;
    // Prefer the placement-matched exercise + side or switch to the first configured item
    // instead of blocking Start when the current exercise has no therapist limits yet.
    if (cache) {
      const configured = bundleItems(cache).filter((e) => e.envelope);
      const preferredSlug = placement
        ? segmentExercise(placement.segment)
        : null;
      const preferredSide =
        placement?.side === "L"
          ? "LEFT"
          : placement?.side === "R"
            ? "RIGHT"
            : undefined;
      if (!envelopeFor(cache, base.exercise, base.side)) {
        const match =
          (preferredSlug
            ? (configured.find(
                (e) =>
                  e.exerciseSlug === preferredSlug &&
                  (!preferredSide || (e.side ?? "RIGHT") === preferredSide),
              ) ?? configured.find((e) => e.exerciseSlug === preferredSlug))
            : null) ?? configured[0];
        if (match) {
          base = {
            ...base,
            exercise: match.exerciseSlug as ExerciseId,
            side: match.side ?? "RIGHT",
          };
        }
      } else if (!base.side) {
        const matched = findBundleExercise(cache, base.exercise);
        if (matched) base = { ...base, side: matched.side ?? "RIGHT" };
      }
    }
    const next = applyBundle(base, cache);
    if (next !== sessionConfig) setConfig(next);
  }, [cache, linked, phase0, placement, sessionConfig, setConfig]);

  // Sync placement side whenever the therapist's saved side for the current exercise updates.
  const currentServerSide = findBundleExercise(
    cache,
    sessionConfig.exercise,
    sessionConfig.side,
  )?.side;
  useEffect(() => {
    if (laptop || linked || phase0 !== "idle" || !currentServerSide) return;
    const seg = exerciseSegment(sessionConfig.exercise);
    const wantedSide = SEGMENTS[seg]?.axial
      ? "C"
      : currentServerSide === "LEFT"
        ? "L"
        : "R";
    setPlacement((prev) => {
      if (prev && prev.segment === seg && prev.side === wantedSide) return prev;
      const next: Placement = { segment: seg, side: wantedSide };
      getDb()
        .settings.put({ key: PLACEMENT_KEY, value: next })
        .catch(() => {});
      return next;
    });
  }, [currentServerSide, laptop, linked, phase0, sessionConfig.exercise]);

  const changeConfig = (c: SessionConfig) => {
    s.setConfig(c);
    getDb()
      .settings.put({ key: CONFIG_KEY, value: c })
      .catch(() => {});
  };

  const changePlacement = (p: Placement) => {
    setPlacement(p);
    getDb()
      .settings.put({ key: PLACEMENT_KEY, value: p })
      .catch(() => {});
    if (linked || phase0 !== "idle") return;
    const mapped = segmentExercise(p.segment);
    const nextSide =
      p.side === "L" ? "LEFT" : p.side === "R" ? "RIGHT" : undefined;
    if (
      mapped !== sessionConfig.exercise ||
      (nextSide && nextSide !== sessionConfig.side)
    ) {
      changeConfig(
        applyBundle(
          {
            ...sessionConfig,
            exercise: mapped,
            ...(nextSide ? { side: nextSide } : {}),
          },
          cache,
        ),
      );
    }
  };

  // Who did the exercise follows the login: a caregiver exercising for a patient on their own
  // phone is "caregiver"; everything else is the patient. (The server derives it from the role
  // too; this keeps the local history label in step.) The old manual toggle is gone: picking
  // "Pendamping" now opens the caregiver app (/care).
  const actingId = backend.acting?.id ?? null;
  useEffect(() => {
    setReporter(actingId ? "caregiver" : "patient");
  }, [actingId]);

  const onScanned = useCallback((c: string) => {
    setCode(c);
    setScanning(false);
  }, []);

  const begin = async () => {
    void backend.refreshBundle(); // not awaited: iOS permission prompts must start inside this tap
    // Order matters on iOS: every permission prompt must START inside this tap, before any
    // other await. So the orientation prompt is started, not awaited, before the motion one.
    unlockSpeech();
    const orient = DeviceExtrasReader.requestPermission();
    const perm = await PhoneSource.requestPermission();
    await orient;
    if (perm !== "granted") return setProblem(perm);
    setStarted(true);
    await s.start(new PhoneSource());
    await waitForVoices();
    setNoVoice(!indonesianVoice());
  };

  const beginBle = async () => {
    unlockSpeech();
    try {
      // requestDevice runs synchronously inside s.start, so it is still inside this tap.
      const p = s.start(new BleSource());
      setStarted(true);
      await p;
    } catch {
      setStarted(false);
      setProblem("ble");
    }
  };

  const replay = async (r: Recording, loop = false) => {
    unlockSpeech();
    setStarted(true);
    await s.start(new ReplaySource(r, { loop }));
  };

  // SYNTHETIC (generated) movement, for trying the app without a sensor. Not a measurement.
  const synthetic = () =>
    replay(
      {
        version: 1,
        createdAt: new Date().toISOString(),
        device: "synthetic",
        samples: syntheticFlexion({ reps: 20, peakDeg: 100, stillMs: 8000 }),
      },
      true,
    );

  const unsynced = sessions.filter((x) => !x.syncedAt).length;
  const _historyButton = (
    <Button
      variant="secondary"
      size="xl"
      icon={History}
      onClick={() => setView("history")}
    >
      Riwayat latihan
      <span className="text-base font-medium text-muted">
        {sessions.length} sesi
      </span>
    </Button>
  );

  // The logo's accessory + signal waves (Screen who/link): who is holding this phone, and how
  // its links are doing: laptop pairing, the live room, an IoT / Bluetooth sensor. Worst wins.
  const phoneWho = backend.acting ? "caregiver" : "patient";
  const phoneLink = (() => {
    const levels: ("ok" | "warn" | "down")[] = [];
    const of = (st: string) =>
      st === "open" ? "ok" : st === "error" ? "down" : "warn";
    if (paired) levels.push(of(relay.state));
    if (patientLive.isPatient || backend.acting)
      levels.push(of(patientLive.state));
    if (started && (s.sourceKind === "ble" || sensorMode === "iot"))
      levels.push(s.sensor === "ok" ? "ok" : "down");
    if (!levels.length) return null;
    return levels.includes("down")
      ? "down"
      : levels.includes("warn")
        ? "warn"
        : "ok";
  })();

  // Another patient will use this phone: leave the exercise and sign this account out. Unsent
  // sessions stay queued on this phone and are sent when this account signs in again.
  const switchPatient = async () => {
    s.exit();
    setStarted(false);
    await backend.signOut();
  };
  const signOutHeader = signedIn ? (
    <Button
      variant="danger"
      size="md"
      stable
      icon={LogOut}
      onClick={switchPatient}
      aria-label="Keluar"
      className="min-h-12 rounded-full"
    >
      Keluar
    </Button>
  ) : undefined;

  // One bottom bar for every /phone screen, including the running exercise (team, 1 Dec 2026:
  // "we lose our bottom navbar"). Switching tab mid-exercise keeps the session running (it lives
  // in usePhoneSession above); "Latihan" brings the exercise screen back.
  const nav = (
    <>
      <NavSpacer bottomOnly={false} />
      <AppNav<PhoneTab>
        label="Menu"
        placement="bottom"
        narrow
        value={tab}
        onChange={setTab}
        action={
          <EmergencyCall
            variant="fab"
            extra={patientLive.isPatient ? <HelpButton /> : undefined}
          />
        }
        items={[
          { id: "train", label: "Latihan", icon: Play },
          {
            id: "history",
            label: "Riwayat",
            icon: History,
            count: unsynced || undefined,
          },
          { id: "account", label: "Akun", icon: UserRound },
        ]}
      />
    </>
  );

  // Old standalone history page, kept for deep links; the bottom bar's Riwayat tab replaces it.
  if (started && view === "history") {
    return (
      <Screen
        who={phoneWho}
        link={phoneLink}
        title="Rehat"
        subtitle="Tersimpan di HP ini. Bisa dibuka tanpa internet."
        right={signOutHeader}
        narrow
        standalone
      >
        <button
          type="button"
          onClick={() => setView("main")}
          className="mb-2 inline-flex min-h-12 cursor-pointer items-center gap-1.5 px-1 text-base font-semibold text-primary"
        >
          <ArrowLeft size={18} aria-hidden /> Balik ke latihan
        </button>
        {paired && (
          <p className="flex items-center gap-2 text-base text-muted">
            <CloudCheck size={16} aria-hidden />
            {linked
              ? unsynced
                ? `Ngirim ${unsynced} sesi ke laptop…`
                : "Semua sesi udah di laptop."
              : "Laptop belum nyambung. Sesi dikirim pas udah nyambung."}
          </p>
        )}
        {/* Signed in as a patient: the history from every device, from the server. */}
        {patientLive.isPatient && <MyQuickReport />}
        {patientLive.isPatient && <MyServerHistory />}
        <SessionHistory
          sessions={sessions}
          side="phone"
          onChange={saveSession}
          onDelete={(id) => {
            getDb()
              .sessions.delete(id)
              .catch(() => {});
          }}
        />
      </Screen>
    );
  }

  const pairingCard = (
    <Card title="Layar laptop / terapis (opsional)" icon={MonitorSmartphone}>
      {linked ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-lg font-semibold">
              Tersambung, kode {relay.roomId}
            </div>
            <div className="text-base text-muted">
              {unsynced
                ? `${unsynced} sesi belum terkirim`
                : "Riwayat udah terkirim ke laptop"}
            </div>
          </div>
          <Button
            variant="ghost"
            size="md"
            stable
            className="min-h-12"
            icon={Link2Off}
            onClick={() => {
              setCode("");
              setFromQr(false);
            }}
          >
            Putuskan
          </Button>
        </div>
      ) : scanning ? (
        <QrScanner onCode={onScanned} onClose={() => setScanning(false)} />
      ) : (
        <div className="space-y-3">
          {canScan && (
            <Button
              variant="secondary"
              size="xl"
              stable
              icon={ScanLine}
              onClick={() => setScanning(true)}
            >
              Scan QR di laptop
            </Button>
          )}
          <CodeInput
            label="Atau ketik kode ruang"
            value={code}
            onChange={setCode}
          />
          <p className="text-base text-muted">
            Kosongin aja kalau latihan cuma pakai HP ini.
          </p>
          {paired && relay.state !== "open" && (
            <p className="text-base text-muted">
              {signedIn
                ? "Nyambung…"
                : "Masuk dulu biar nyambung ke layar terapis. Latihan di HP ini tetap jalan."}
            </p>
          )}
          {relay.error && (
            <p className="text-base text-danger">{relay.error}</p>
          )}
          {!canScan && (
            <p className="text-base text-muted">
              iPhone: buka app Kamera, arahkan ke QR di laptop.
            </p>
          )}
        </div>
      )}
    </Card>
  );

  const roleKnown =
    backend.auth.status !== "loading" &&
    (backend.auth.status !== "in" || backend.role !== null);
  if (
    !started &&
    who !== undefined &&
    who !== "patient" &&
    roleKnown &&
    !forParam &&
    !backend.acting &&
    backend.role !== "PATIENT"
  )
    return <WhoAreYou onPick={chooseWho} />;

  const programItems = bundleItems(cache).filter(
    (e) => e.envelope && e.exerciseSlug in EXERCISES,
  );
  const programKey = (slug: string, side?: "LEFT" | "RIGHT") =>
    `${slug}:${side ?? "RIGHT"}`;
  const activeProgramKey =
    programItems.find(
      (e) =>
        e.exerciseSlug === s.config.exercise &&
        (e.side ?? "RIGHT") ===
          (s.config.side ?? (placement?.side === "L" ? "LEFT" : "RIGHT")),
    ) ?? programItems[0];
  const activeProgramKeyValue = activeProgramKey
    ? programKey(activeProgramKey.exerciseSlug, activeProgramKey.side)
    : programKey(s.config.exercise, s.config.side);
  const selectProgramItem = (key: string) => {
    const item = programItems.find(
      (e) => programKey(e.exerciseSlug, e.side) === key,
    );
    if (!item) return;
    const id = item.exerciseSlug as ExerciseId;
    const seg = exerciseSegment(id);
    const side = item.side ?? "RIGHT";
    const nextPlacement: Placement = {
      segment: seg,
      side: SEGMENTS[seg]?.axial ? "C" : side === "LEFT" ? "L" : "R",
    };
    setPlacement(nextPlacement);
    getDb()
      .settings.put({ key: PLACEMENT_KEY, value: nextPlacement })
      .catch(() => {});
    changeConfig(applyBundle({ ...s.config, exercise: id, side }, cache));
  };

  if (!started || tab !== "train") {
    return (
      <Screen
        who={phoneWho}
        link={phoneLink}
        title="Rehat"
        subtitle={
          sensorMode === "iot"
            ? "Pasang dan cek perangkat"
            : "Latihan pakai HP sebagai sensor"
        }
        right={signOutHeader}
        narrow
        standalone
        dock={
          <>
            <SensorPill status={s.sensor} dock />
            {paired && <RelayPill state={relay.state} dock />}
          </>
        }
      >
        <LinkSignIn
          signedIn={signedIn}
          authLoading={backend.auth.status === "loading"}
        />
        <NurseMessageCard
          message={patientLive.message}
          onClose={patientLive.clearMessage}
          speak={sayNurse}
        />

        {backend.acting && (
          <ActingStrip
            id={backend.acting.id}
            name={backend.acting.displayName}
            live={patientLive.state}
          />
        )}
        <PageIn from="left">
          <SwitchView value={tab} order={PHONE_TABS}>
            {tab === "train" && (
              <div className="space-y-5">
                <div>
                  <div className="mb-2 text-base font-medium">
                    Sumber sensor
                  </div>
                  <Tabs<"phone" | "iot">
                    fill
                    items={[
                      { id: "phone", label: "Mobile" },
                      { id: "iot", label: "IoT" },
                    ]}
                    value={sensorMode}
                    onChange={setSensorMode}
                  />
                </div>
                {patientLive.isPatient ? (
                  <Card title="Hubungkan ke terapis" icon={MonitorSmartphone}>
                    <p className="text-lg">
                      {patientLive.state === "open"
                        ? patientLive.screens > 0
                          ? "Terapis lagi mantau. Latihanmu langsung kelihatan di dashboard."
                          : "Siap. Terapis bisa lihat latihanmu pas buka dashboard."
                        : patientLive.state === "error"
                          ? (patientLive.error ?? "Live gagal nyambung.")
                          : "Nyambung…"}
                    </p>
                    <p className="mt-1 text-base text-muted">
                      Tanpa internet latihan tetap jalan, sesinya dikirim nanti.
                    </p>
                    <div className="mt-3">
                      <HelpButton />
                    </div>
                  </Card>
                ) : (
                  !backend.acting &&
                  (backend.auth.status === "loading" ||
                    (signedIn && patientLive.isPatient === null)) && (
                    <Card title="Hubungkan ke terapis" icon={MonitorSmartphone}>
                      <output
                        aria-label="Memuat status koneksi"
                        className="block space-y-2.5"
                      >
                        <Sk className="h-6 w-4/5 rounded-lg" />
                        <Sk className="h-4 w-full rounded-lg" />
                        <Sk className="mt-1 h-11 w-40 rounded-(--radius-control)" />
                      </output>
                    </Card>
                  )
                )}
                {problem === "insecure" && (
                  <Alert tone="danger" title="Butuh HTTPS">
                    Browser cuma kasih data gerak lewat HTTPS. Buka pakai
                    https://, bukan http://.
                  </Alert>
                )}
                {problem === "denied" && (
                  <Alert tone="danger" title="Izin sensor gerak ditolak">
                    iPhone: tutup tab ini, buka lagi, lalu pilih Izinkan. Atau
                    buka Pengaturan › Safari › Akses Gerak & Orientasi.
                  </Alert>
                )}
                {problem === "unsupported" && (
                  <Alert tone="danger" title="Sensor gerak nggak ada">
                    Browser ini nggak kasih data gerak. Pakai Chrome (Android)
                    atau Safari (iPhone).
                  </Alert>
                )}
                {problem === "ble" && (
                  <Alert tone="warning" title="Sensor Bluetooth nggak nyambung">
                    Perangkatnya belum dipilih, atau bukan sensor Rehat.
                  </Alert>
                )}
                {backend.acting && (
                  <Card title="HP kamu jadi sensornya" icon={HeartHandshake}>
                    <ul className="space-y-1.5 text-base">
                      <li>Pasang di lengan {backend.acting.displayName}.</li>
                      <li>Batasnya tetap dari terapis.</li>
                      <li>Hasilnya tercatat "by pendamping".</li>
                    </ul>
                  </Card>
                )}
                {sensorMode === "phone" &&
                  !backend.acting &&
                  (backend.auth.status === "out" ||
                    (signedIn && patientLive.isPatient === false)) && (
                    <Disclosure
                      title="Belum masuk"
                      icon={LogIn}
                      defaultOpen={
                        backend.auth.status === "out" ||
                        (signedIn && patientLive.isPatient === false)
                      }
                    >
                      <p className="text-base text-muted">
                        Scan QR Code dari terapis atau masukkan kode untuk
                        menghubungkan aplikasi dengan akun terapis.
                      </p>
                      <CodeSignIn signedIn={signedIn} />
                      <button
                        type="button"
                        onClick={() => setTab("account")}
                        className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center rounded-(--radius-control) bg-surface-2 px-4 text-base font-medium text-text transition-colors hover:bg-border/60"
                      >
                        Buka halaman akun
                      </button>
                    </Disclosure>
                  )}
                {inRoom ? (
                  <DeviceRoster roster={roster} state={patientLive.state} />
                ) : (
                  !backend.acting &&
                  (backend.auth.status === "loading" ||
                    (signedIn && patientLive.isPatient === null)) && (
                    <Card title="Device di pasien ini" icon={Radio}>
                      <output
                        aria-label="Memuat daftar perangkat"
                        className="block space-y-2"
                      >
                        <Sk className="h-14 w-full rounded-(--radius-control)" />
                      </output>
                    </Card>
                  )
                )}
                {sensorMode === "phone" ? (
                  <>
                    {/* Laptop: no sensor, so no position picker (the exercise list stays). */}
                    {programItems.length > 0 ? (
                      <>
                        <Card title="Latihan dari terapis" icon={ListChecks}>
                          <Tabs<string>
                            stack
                            items={programItems.map((e) => {
                              const id = e.exerciseSlug as ExerciseId;
                              const axial =
                                SEGMENTS[exerciseSegment(id)]?.axial;
                              return {
                                id: programKey(e.exerciseSlug, e.side),
                                label: EXERCISES[id].name,
                                badge: axial
                                  ? undefined
                                  : e.side === "LEFT"
                                    ? "Kiri"
                                    : "Kanan",
                              };
                            })}
                            value={activeProgramKeyValue}
                            onChange={selectProgramItem}
                          />
                        </Card>
                        {laptop && <LaptopNotice />}
                      </>
                    ) : backend.bundleLoading &&
                      (backend.auth.status === "loading" || signedIn) ? (
                      <>
                        <Card title="Latihan dari terapis" icon={ListChecks}>
                          <output
                            aria-label="Memuat latihan"
                            className="block space-y-2 rounded-2xl border border-border/60 bg-surface-2 p-1.5"
                          >
                            <Sk className="h-11 w-full rounded-xl" />
                            <Sk className="h-11 w-full rounded-xl" />
                          </output>
                        </Card>
                        {laptop ? (
                          <LaptopNotice />
                        ) : (
                          <Sk className="h-14 w-full rounded-(--radius-card)" />
                        )}
                      </>
                    ) : laptop ? (
                      <LaptopNotice />
                    ) : (
                      <PlacementPicker
                        value={placement}
                        onChange={changePlacement}
                        taken={taken}
                      />
                    )}
                    {!backend.acting && (
                      <div>
                        <div className="mb-2 text-base font-medium">
                          Kamu siapa?
                        </div>
                        <Tabs<Reporter>
                          fill
                          items={[
                            { id: "patient", label: "Pasien" },
                            { id: "caregiver", label: "Pendamping" },
                          ]}
                          value="patient"
                          onChange={(r) =>
                            r === "caregiver" && router.push("/care")
                          }
                        />
                        <p className="mt-2 text-base text-muted">
                          Pendamping dapat menggunakan aplikasi tersendiri untuk
                          memantau latihan dan melihat laporan aktivitas pasien.
                        </p>
                      </div>
                    )}
                  </>
                ) : (
                  <IoTPage
                    onStart={synthetic}
                    emergencyExtra={
                      patientLive.isPatient ? <HelpButton /> : undefined
                    }
                    programCard={
                      programItems.length > 0 ? (
                        <Card title="Latihan dari terapis" icon={ListChecks}>
                          <Tabs<string>
                            stack
                            items={programItems.map((e) => {
                              const id = e.exerciseSlug as ExerciseId;
                              const axial =
                                SEGMENTS[exerciseSegment(id)]?.axial;
                              return {
                                id: programKey(e.exerciseSlug, e.side),
                                label: EXERCISES[id].name,
                                badge: axial
                                  ? undefined
                                  : e.side === "LEFT"
                                    ? "Kiri"
                                    : "Kanan",
                              };
                            })}
                            value={activeProgramKeyValue}
                            onChange={selectProgramItem}
                          />
                        </Card>
                      ) : backend.bundleLoading &&
                        (backend.auth.status === "loading" || signedIn) ? (
                        <Card title="Latihan dari terapis" icon={ListChecks}>
                          <output
                            aria-label="Memuat latihan"
                            className="block space-y-2 rounded-2xl border border-border/60 bg-surface-2 p-1.5"
                          >
                            <Sk className="h-11 w-full rounded-xl" />
                            <Sk className="h-11 w-full rounded-xl" />
                          </output>
                        </Card>
                      ) : undefined
                    }
                    placement={placement}
                    onPlacementChange={changePlacement}
                    taken={taken}
                  />
                )}

                {sensorMode === "phone" && (
                  <>
                    <Button size="xl" stable icon={Play} onClick={begin}>
                      Mulai Latihan
                    </Button>
                    <p className="text-base text-muted">
                      Aplikasi akan meminta izin akses sensor gerak dan audio
                      sebelum latihan dimulai. Pastikan layar HP tetap menyala
                      selama sesi latihan.
                    </p>
                  </>
                )}
                {paired && relay.state === "open" && (
                  <p className="text-base font-medium">
                    Nyambung ke layar lokal.
                  </p>
                )}
              </div>
            )}
            {tab === "history" && (
              <div className="space-y-5">
                {paired && (
                  <p className="flex items-center gap-2 text-base text-muted">
                    <CloudCheck size={16} aria-hidden />
                    {linked
                      ? unsynced
                        ? `Ngirim ${unsynced} sesi ke laptop…`
                        : "Semua sesi udah di laptop."
                      : "Laptop belum nyambung. Sesi dikirim pas udah nyambung."}
                  </p>
                )}
                {/* Caregiver acting for a patient: THAT patient's history, same as /care. */}
                {backend.acting && <ActingHistory id={backend.acting.id} />}
                {/* Signed in as a patient: the history from every device, from the server. */}
                {patientLive.isPatient && <MyQuickReport />}
                {patientLive.isPatient && <MyServerHistory />}
                <SessionHistory
                  sessions={sessions}
                  side="phone"
                  onChange={saveSession}
                  onDelete={(id) => {
                    getDb()
                      .sessions.delete(id)
                      .catch(() => {});
                  }}
                />
              </div>
            )}
            {tab === "account" && (
              <div className="space-y-5">
                {(backend.auth.status === "out" ||
                  (signedIn && patientLive.isPatient === false)) && (
                  <Card title="Masuk sebagai pasien" icon={LogIn}>
                    {signedIn && (
                      <p className="mb-2 text-base text-warning">
                        HP ini lagi masuk pakai akun yang bukan pasien. Kode di
                        bawah bakal gantiin akun itu.
                      </p>
                    )}
                    <p className="mb-3 text-base">
                      Scan QR Code dari terapis atau masukkan kode untuk
                      menghubungkan aplikasi dengan akun terapis.
                    </p>
                    <CodeSignIn signedIn={signedIn} />
                    <p className="mt-3 text-base text-muted">
                      Belum punya kode penghubung? Kamu tetap bisa mencoba
                      latihan tanpa menghubungkan akun terapis. Hasil latihan
                      hanya tersimpan di perangkat dan tidak dikirim ke terapis.
                    </p>
                  </Card>
                )}
                {signedIn ||
                (hasDemo("patient") && backend.auth.status === "out") ? (
                  <AccountCard
                    auth={backend.auth}
                    pending={backend.pending}
                    onSignIn={backend.signIn}
                    onSignOut={backend.signOut}
                  />
                ) : (
                  <Disclosure title="Masuk dengan email" icon={LogIn}>
                    <AccountCard
                      auth={backend.auth}
                      pending={backend.pending}
                      onSignIn={backend.signIn}
                      onSignOut={backend.signOut}
                    />
                  </Disclosure>
                )}

                {(devTools || fromQr || paired) && (
                  <Disclosure
                    title="Layar lokal tanpa internet"
                    icon={MonitorSmartphone}
                    defaultOpen={fromQr || paired}
                  >
                    {pairingCard}
                  </Disclosure>
                )}

                {devTools && (
                  <>
                    <Disclosure title="Sensor di HP ini" icon={Cpu}>
                      <CapabilityList items={caps} />
                    </Disclosure>

                    <Disclosure
                      title="Coba tanpa sensor HP"
                      icon={FlaskConical}
                    >
                      <Button
                        variant="secondary"
                        stable
                        icon={FlaskConical}
                        onClick={synthetic}
                        className="min-h-12 w-full"
                      >
                        Data buatan (bukan pengukuran)
                      </Button>
                      {canBle && (
                        <div className="space-y-1">
                          <Button
                            variant="secondary"
                            stable
                            icon={Bluetooth}
                            onClick={beginBle}
                            className="min-h-12 w-full"
                          >
                            Sensor Bluetooth
                          </Button>
                          <p className="text-base text-muted">
                            Buat sensor ESP32 Tier 1 (firmware belum ada). Nggak
                            bisa di iPhone.
                          </p>
                        </div>
                      )}
                      <RecordingsCard onReplay={(r) => replay(r)} />
                    </Disclosure>
                  </>
                )}
              </div>
            )}
          </SwitchView>
        </PageIn>
        {nav}
      </Screen>
    );
  }

  const ex = EXERCISES[s.config.exercise] ?? EXERCISES["shoulder-flexion"];
  const serverVersion = claimedVersion(s.config, cache);
  const therapistEnvelope = screenOwnsConfig
    ? null
    : envelopeFor(cache, s.config.exercise, s.config.side);
  const displayEnvelope = therapistEnvelope?.envelope ?? s.config.envelope;
  const displayVersion = screenOwnsConfig
    ? null
    : (therapistEnvelope?.version ?? serverVersion);
  const isExampleLimits = !screenOwnsConfig && displayVersion === null;
  // Signed-in patient, or a caregiver exercising for one: limits come ONLY from the therapist
  // (server bundle) or the therapist's live screen. No local sliders, and no Start without them.
  // The slider editor stays only for the signed-out local demo / testing mode.
  const therapistOnly =
    !screenOwnsConfig && (patientLive.isPatient === true || !!backend.acting);
  const limitsMissing = therapistOnly && !therapistEnvelope;
  const { phase } = s.snap;
  const live = phase === "running" || phase === "paused";
  const breach = s.lastBreach;
  const calibrate = () => {
    setStoppedSick(false);
    setTargetDone(null);
    s.calibrate();
  };
  // Wrong placement or a bad start pose: calibrate again. The session so far is saved first
  // (usePhoneSession.calibrate closes the record), and the rep count starts from 0.
  const recalibrate = () => {
    setStoppedSick(false);
    s.calibrate();
  };
  const exitToStart = () => {
    s.exit();
    setStarted(false);
  };
  const stopSick = () => {
    s.stop();
    setStoppedSick(true);
  };
  const saved = lastSaved ? sessions.find((x) => x.id === lastSaved) : null;
  const ext = s.snap.extras;
  return (
    <Screen
      who={phoneWho}
      link={phoneLink}
      title="Rehat"
      subtitle={
        placement && s.sourceKind === "phone"
          ? `HP di ${placementLabel(placement)}`
          : s.sourceKind === "replay"
            ? sensorMode === "iot"
              ? "Sensor IoT (simulasi)"
              : "Lagi muter rekaman, bukan sensor langsung"
            : s.sourceKind === "ble"
              ? "Sensor Bluetooth"
              : "Latihan pakai HP sebagai sensor"
      }
      right={signOutHeader}
      narrow
      standalone
      dock={
        <>
          <SensorPill status={s.sensor} dock />
          {paired && <RelayPill state={relay.state} dock />}
        </>
      }
    >
      <NurseMessageCard
        message={patientLive.message}
        onClose={patientLive.clearMessage}
        speak={sayNurse}
      />
      <PauseModal
        open={phase === "paused"}
        reason={s.snap.pauseReason}
        sensorOk={s.sensor === "ok"}
        breach={breach}
        onResume={s.resume}
        onRecalibrate={recalibrate}
        onStop={s.stop}
        onStopSick={stopSick}
        onCancelAlarm={s.cancelBreachAlarm}
      />
      <TargetDoneModal
        open={phase === "idle" && targetDone !== null}
        targetReps={targetDone?.config.envelope.targetReps ?? 0}
        reps={targetDone?.reps ?? 0}
        maxAngleDeg={targetDone?.maxAngleDeg ?? 0}
        syncText={
          saved?.id === targetDone?.id && saved?.syncedAt
            ? "Udah terkirim ke laptop/terapis."
            : linked || signedIn
              ? "Ngirim ke laptop/terapis…"
              : "Tersimpan di HP ini. Dikirim pas nyambung."
        }
        onClose={() => setTargetDone(null)}
      />
      {/* Starting an exercise: the screen rises in (blur + stretch settle). Nav stays outside. */}
      <PageIn from="below">
        {relay.error && (
          <Alert tone="warning" title="Layar">
            {relay.error}
          </Alert>
        )}
        {noVoice && (
          <Alert
            tone="warning"
            title="Suara bahasa Indonesia nggak ada"
            icon={VolumeX}
          >
            Peringatan pakai suara bawaan. Android: download suara Indonesia di
            pengaturan Text-to-speech.
          </Alert>
        )}

        {backend.acting && (
          <ActingStrip
            id={backend.acting.id}
            name={backend.acting.displayName}
            live={patientLive.state}
            canLeave={phase === "idle"}
          />
        )}
        {/* Always a visible way out (team, 1 Dec 2026: "I don't know how to get out"). While
          an exercise runs, leaving goes through Selesai / Stop below so the session is saved. */}
        <div className="flex min-h-12 items-center justify-between gap-2">
          {phase === "idle" ? (
            backend.acting ? (
              <Link
                href={`/care?p=${backend.acting.id}`}
                className="inline-flex min-h-12 cursor-pointer items-center gap-1.5 px-1 text-base font-semibold text-primary"
              >
                <ArrowLeft size={18} aria-hidden /> Balik ke Care
              </Link>
            ) : (
              <button
                type="button"
                onClick={exitToStart}
                className="inline-flex min-h-12 cursor-pointer items-center gap-1.5 px-1 text-base font-semibold text-primary"
              >
                <ArrowLeft size={18} aria-hidden /> Keluar latihan
              </button>
            )
          ) : (
            <span />
          )}
          <PhasePill phase={phase} />
        </div>
        <LiveHero
          exercise={s.config.exercise}
          name={ex.name}
          placement={s.sourceKind === "phone" ? placement : null}
          phase={phase}
          angleDeg={s.snap.angleDeg}
          limitDeg={s.config.envelope.maxAngleDeg}
          reps={s.snap.reps}
          targetReps={displayEnvelope.targetReps ?? null}
          breach={!!breach}
          calibration={s.snap.calibrationProgress}
        />
        {live && (
          <Card>
            <LiveInfo
              phase={phase}
              velDegS={s.snap.velDegS}
              maxVelDegPerS={s.config.envelope.maxVelDegPerS}
              peakDeg={s.snap.maxAngleDeg}
              lastBreach={s.lastBreach}
              battery={ext.battery}
              nurse={
                !patientLive.isPatient
                  ? null
                  : patientLive.state !== "open"
                    ? "offline"
                    : patientLive.screens > 0
                      ? "watching"
                      : "ready"
              }
            />
          </Card>
        )}

        <div className="sticky top-2 z-10 space-y-2 empty:hidden">
          <AnimatePresence>
            {breach && phase !== "paused" && (
              <Alert
                key={`b-${breach.t}`}
                tone="danger"
                big
                title={CUES[breach.kind]}
              >
                <p>
                  {breach.kind === "angle" ? "Sudut" : "Kecepatan"}{" "}
                  {breach.value.toFixed(0)}
                  {breach.kind === "angle" ? "°" : "°/s"} melewati batas{" "}
                  {breach.limit}
                  {breach.kind === "angle" ? "°" : "°/s"} yang diatur.
                </p>
                <div className="mt-3">
                  <Button
                    variant="secondary"
                    size="md"
                    stable
                    onClick={s.cancelBreachAlarm}
                  >
                    Batal (alarm keliru)
                  </Button>
                </div>
              </Alert>
            )}
            {s.calibration && !s.calibration.ok && phase === "idle" && (
              <Alert key="calib-fail" tone="warning" title="Kalibrasi gagal">
                {s.calibration.reason === "moved"
                  ? `Lengan belum bisa diam 3 detik (goyang ${s.calibration.spreadDeg.toFixed(1)}°). Sandarkan lengan, lalu ulangi.`
                  : "Data sensornya kurang. Ulangi ya."}
              </Alert>
            )}
          </AnimatePresence>
        </div>

        {phase === "idle" && saved && (
          <Alert
            tone="success"
            title={
              saved.config.envelope.targetReps != null &&
              saved.reps >= saved.config.envelope.targetReps
                ? `Target ${saved.config.envelope.targetReps} repetisi tercapai!`
                : "Sesi tersimpan di HP ini"
            }
          >
            {saved.reps} repetisi, sudut puncak {saved.maxAngleDeg.toFixed(0)}°.{" "}
            {saved.syncedAt
              ? "Udah terkirim ke laptop."
              : linked
                ? "Ngirim ke laptop…"
                : "Dikirim pas laptop nyambung."}
          </Alert>
        )}

        {phase === "idle" && (
          <>
            {stoppedSick && (
              <div className="space-y-3">
                <Alert tone="info" title="Latihan dihentikan karena nyeri">
                  Istirahat dulu. Kabari pendamping atau terapis lewat tombol di
                  bawah, atau tekan SOS kalau muncul gejala darurat.
                </Alert>
                {patientLive.isPatient && <HelpButton />}
                <EmergencyCall variant="block" />
              </div>
            )}
            {/* The main action dock sits fixed below (outside PageIn) so it never gets clipped. */}
            {limitsMissing ? (
              <LimitsMissing
                patientId={backend.acting?.id ?? null}
                loading={cache === null}
              />
            ) : (
              <Card>
                <TherapistLimitSummary
                  fromScreen={screenOwnsConfig}
                  isExample={isExampleLimits}
                  maxAngleDeg={displayEnvelope.maxAngleDeg}
                  maxVelDegPerS={displayEnvelope.maxVelDegPerS}
                  targetReps={displayEnvelope.targetReps ?? null}
                  version={displayVersion}
                  peakAngleDeg={s.snap.maxAngleDeg}
                  velDegS={s.snap.velDegS}
                />
              </Card>
            )}
            <Card title="Cara mulai" icon={ListChecks}>
              <ol className="space-y-3">
                {[
                  ex.placement,
                  "Tap Start latihan, lalu diam 3 detik di posisi awal, lengan santai.",
                  "Gerak pelan. HP bunyi kalau lewat batas dari terapis.",
                ].map((t, i) => (
                  <li key={t} className="flex gap-3">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-soft text-base font-bold text-primary">
                      {i + 1}
                    </span>
                    <span className="pt-0.5 text-lg">{t}</span>
                  </li>
                ))}
              </ol>
            </Card>

            <Disclosure
              title={
                programItems.length > 1
                  ? "Ganti latihan & akun"
                  : programItems.length === 1
                    ? "Perangkat & akun"
                    : "Ganti latihan / posisi HP"
              }
              icon={SlidersHorizontal}
            >
              {programItems.length > 1 && (
                <div className="mb-4">
                  <div className="mb-2 text-base font-medium">
                    Latihan dari terapis
                  </div>
                  <Tabs<string>
                    stack
                    items={programItems.map((e) => {
                      const id = e.exerciseSlug as ExerciseId;
                      const axial = SEGMENTS[exerciseSegment(id)]?.axial;
                      return {
                        id: programKey(e.exerciseSlug, e.side),
                        label: EXERCISES[id].name,
                        badge: axial
                          ? undefined
                          : e.side === "LEFT"
                            ? "Kiri"
                            : "Kanan",
                      };
                    })}
                    value={activeProgramKeyValue}
                    onChange={selectProgramItem}
                  />
                </div>
              )}
              {inRoom && (
                <div className="mb-4">
                  <DeviceRoster roster={roster} state={patientLive.state} />
                </div>
              )}
              {programItems.length === 0 && (
                <>
                  {laptop ? (
                    <LaptopNotice />
                  ) : (
                    <PlacementPicker
                      value={placement}
                      onChange={changePlacement}
                      taken={taken}
                    />
                  )}
                  <p className="mt-2 text-base text-muted">
                    Ganti posisi HP sebelum kalibrasi. Batasnya tetap dari
                    terapis.
                  </p>
                </>
              )}
              <div className="mt-4 grid gap-2">
                <Button
                  variant="secondary"
                  stable
                  className="min-h-12"
                  icon={ArrowLeft}
                  onClick={exitToStart}
                >
                  Kembali ke awal
                </Button>
                {signedIn && (
                  <Button
                    variant="ghost"
                    stable
                    className="min-h-12"
                    icon={LogOut}
                    onClick={switchPatient}
                  >
                    Keluar / ganti pasien
                  </Button>
                )}
                {signedIn && backend.pending > 0 && (
                  <p className="text-base text-muted">
                    {backend.pending} sesi belum terkirim. Tetap aman di HP ini
                    dan dikirim pas akun ini masuk lagi.
                  </p>
                )}
              </div>
            </Disclosure>
          </>
        )}
        {phase === "calibrating" && (
          <p className="text-lg text-muted">
            Goyang dikit nggak apa-apa. Kalau lengannya gerak, bar-nya mulai
            lagi dari awal.
          </p>
        )}
        {phase === "running" && (
          <Button
            variant="ghost"
            stable
            className="min-h-12"
            icon={Crosshair}
            onClick={recalibrate}
          >
            Kalibrasi ulang (reps balik ke 0)
          </Button>
        )}

        <NurseMessageCard
          message={patientLive.message}
          onClose={patientLive.clearMessage}
          speak={sayNurse}
        />
        {patientLive.isPatient && phase !== "calibrating" && !stoppedSick && (
          <HelpButton />
        )}

        {screenOwnsConfig || serverVersion !== null || therapistOnly
          ? null
          : phase !== "calibrating" && (
              <Disclosure title="Atur latihan & batas" icon={ShieldAlert}>
                {signedIn && (
                  <p className="text-base text-muted">
                    Mode lokal, nggak dikirim.
                  </p>
                )}
                <EnvelopeCard config={s.config} onChange={changeConfig} />
              </Disclosure>
            )}

        <Disclosure title="Detail teknis" icon={Wrench}>
          <TherapistLimitSummary
            fromScreen={screenOwnsConfig}
            isExample={isExampleLimits}
            maxAngleDeg={displayEnvelope.maxAngleDeg}
            maxVelDegPerS={displayEnvelope.maxVelDegPerS}
            targetReps={displayEnvelope.targetReps ?? null}
            version={displayVersion}
            peakAngleDeg={s.snap.maxAngleDeg}
            velDegS={s.snap.velDegS}
          />
          {live && (
            <LiveChart
              points={s.points}
              limit={s.config.envelope.maxAngleDeg}
              height={120}
              label="Grafik sudut 10 detik terakhir"
            />
          )}
          <RawSampleCard
            sample={s.latest}
            rate={s.rate}
            reportedIntervalMs={s.snap.reportedIntervalMs}
            extra={[
              ["Tanda gyro (dipelajari)", String(s.snap.gyroSign)],
              ...extrasRows(ext, s.snap.lostPackets),
            ]}
          />
          <RecordingsCard
            recording={s.recording}
            onStart={s.startRecording}
            onStop={s.stopRecording}
            onSend={
              relay.state === "open"
                ? (r) => relay.send("recording", r)
                : undefined
            }
          />
        </Disclosure>
        {phase !== "paused" && <div className="h-24" aria-hidden />}
      </PageIn>
      {phase !== "paused" && (
        <div className={ACTION_DOCK_WRAP}>
          {phase === "idle" && (
            <div className={ACTION_DOCK}>
              <Button
                size="xl"
                stable
                icon={Crosshair}
                onClick={calibrate}
                disabled={s.sensor !== "ok" || limitsMissing}
                className="w-full"
              >
                Start latihan
              </Button>
              {s.sensor !== "ok" && !limitsMissing && (
                <p className="mt-1 text-center text-base text-muted">
                  Nunggu sensor nyala…
                </p>
              )}
            </div>
          )}
          {phase === "calibrating" && (
            <div className={ACTION_DOCK}>
              <Button
                size="xl"
                variant="secondary"
                stable
                icon={Square}
                onClick={s.stop}
                className="w-full"
              >
                Batalkan kalibrasi
              </Button>
            </div>
          )}
          {phase === "running" && (
            <div className={cn(ACTION_DOCK, "grid grid-cols-2 gap-2")}>
              <Button
                size="xl"
                variant="secondary"
                stable
                icon={Square}
                onClick={s.stop}
              >
                Selesai
              </Button>
              <Button
                size="xl"
                variant="danger"
                stable
                icon={OctagonX}
                onClick={stopSick}
              >
                Berhenti, nyeri
              </Button>
            </div>
          )}
        </div>
      )}
      {nav}
    </Screen>
  );
}

/** The first screen of /phone: one big choice, same header as every other page. */
function WhoAreYou({
  onPick,
}: {
  onPick: (w: "patient" | "caregiver") => void;
}) {
  const opt = (
    w: "patient" | "caregiver",
    Icon: typeof UserRound,
    title: string,
    sub: string,
  ) => (
    <motion.button
      type="button"
      onClick={() => onPick(w)}
      whileTap={{ scale: 0.98 }}
      className="flex w-full cursor-pointer items-center gap-4 rounded-(--radius-card) border border-border/60 bg-surface p-5 text-left shadow-(--shadow-card)"
    >
      <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary">
        <Icon size={28} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xl font-semibold">{title}</span>
        <span className="block text-base text-muted">{sub}</span>
      </span>
      <ChevronRight className="text-muted" aria-hidden />
    </motion.button>
  );
  return (
    <Screen
      title="Rehat"
      subtitle="Latihan pakai HP sebagai sensor"
      narrow
      standalone
    >
      <div className="space-y-4">
        <div className="px-1">
          <h2 className="text-2xl font-bold">Kamu siapa?</h2>
          <p className="text-base text-muted">
            Biar app-nya pas buat kamu. Bisa diganti kapan aja.
          </p>
        </div>
        {opt(
          "patient",
          UserRound,
          "Aku pasien",
          "Latihan hari ini, HP jadi sensor gerak",
        )}
        {opt(
          "caregiver",
          HeartHandshake,
          "Aku pendamping",
          "Keluarga / yang bantu: report, live, dan artinya",
        )}
        <EmergencyCall variant="block" />
      </div>
    </Screen>
  );
}
