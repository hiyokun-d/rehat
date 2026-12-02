"use client";
// The landing page (/) — for the nurse, therapist or trained volunteer.
// Two layouts picked by screen width (useIsDesktop, 1024 px):
// - phone: one work list, most urgent first, plain words, one-tap actions. Needs nothing else:
//   no laptop, no pairing. Shows the last cached list instantly, then refreshes.
// - desktop: the same data plus every column, sortable, with 28-day trends per exercise and the
//   full patient view beside it.
// Both read ONE endpoint (/api/overview) computed by src/lib/care/triage.ts, and listen on the
// nurse's private staff:<id> channel for help requests from any of their patients.
//
// Many patients at once: each patient has their own live room (patient:<id>), opened only while
// that patient is open. Nothing from one patient can show up under another.
import {
  BarChart3,
  LayoutDashboard,
  LogIn,
  LogOut,
  Settings,
  Smartphone,
  UserPlus,
  Users,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { signInTherapist, signOutTherapist } from "@/app/screen/_lib/auth";
import { EmergencyCall } from "@/components/care/EmergencyCall";
import { HowItWorks } from "@/components/care/HowItWorks";
import { Loader } from "@/components/fx/Loader";
import { Sk } from "@/components/fx/Morph";
import { SwitchView } from "@/components/fx/SwitchView";
import { Toaster, useToast } from "@/components/fx/Toaster";
import { Alert } from "@/components/ui/Alert";
import { AppNav, NavSpacer } from "@/components/ui/AppNav";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DemoLogin } from "@/components/ui/DemoLogin";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Screen } from "@/components/ui/Screen";
import { Tabs } from "@/components/ui/Tabs";
import { holdRoom } from "@/hooks/usePatientRoom";
import { useUrlTab } from "@/hooks/useUrlTab";
import { deviceLabel, newId } from "@/lib/deviceLabel";
import type { LivePeer } from "@/lib/live/protocol";
import { api, type DashError } from "./_lib/api";
import { clearOverviewCache, useOverview } from "./_lib/useOverview";
import { useIsDesktop } from "./_lib/useScreen";
import { ArchiveSection, PATIENTS_CHANGED } from "./CareStatus";
import { DesktopHome } from "./DesktopHome";
import { EmergencyOverlay } from "./EmergencyOverlay";
import {
  AddPatient,
  Greeting,
  HelpChannelStatus,
  SearchBox,
} from "./HomeParts";
import { MobileHome } from "./MobileHome";
import type { Tab } from "./PatientView";
import {
  OverviewSection,
  PatientWindow,
  QuickAddPatient,
  ReportsSection,
  SECTIONS,
  type Section,
  SettingsSection,
  Updated,
} from "./Sections";
import { watch } from "./watch/store";
import { WatchLayer } from "./watch/WatchLayer";

const field =
  "h-12 w-full rounded-(--radius-control) border-2 border-border bg-surface px-3 text-lg focus:border-primary focus:outline-none";

type Auth =
  | { kind: "loading" }
  | { kind: "out" }
  | { kind: "forbidden" }
  | { kind: "in"; id: string; name: string };

/** First screen of a new nurse: what to do, in order, with the add-patient form right there. */
function GettingStarted({ children }: { children: React.ReactNode }) {
  const steps = [
    ["Tambah pasien", "Cukup nama aja. Pasien nggak perlu email."],
    [
      "Atur program dan batas",
      "Isi batas sudut dan kecepatan dari terapis pasien.",
    ],
    [
      "Sambungkan HP pasien",
      "Tunjukkan QR atau kode 8 huruf, lalu pasien scan atau ketik.",
    ],
  ];
  return (
    <Card title="Mulai di sini" icon={Users}>
      <ol className="mb-4 grid gap-3 sm:grid-cols-3">
        {steps.map(([t, d], i) => (
          <motion.li
            key={t}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className="rounded-(--radius-control) bg-surface-2 p-3"
          >
            <div className="mb-1 flex size-8 items-center justify-center rounded-full bg-primary text-base font-semibold text-primary-fg">
              {i + 1}
            </div>
            <div className="text-base font-semibold">{t}</div>
            <div className="text-sm text-muted">{d}</div>
          </motion.li>
        ))}
      </ol>
      <div className="max-w-md">{children}</div>
    </Card>
  );
}

/** Same shape as the home screen, so the real content morphs in place of it. */
function HomeSkeleton() {
  return (
    <div className="space-y-4" aria-busy>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Sk key={i} className="h-32 rounded-(--radius-card)" />
        ))}
      </div>
      {[0, 1, 2].map((i) => (
        <Sk key={i} className="h-40 rounded-(--radius-card)" />
      ))}
    </div>
  );
}

type AuthMode = "in" | "up";

/** Sign in, or (hackathon) register as a nurse. Same card so nobody has to hunt for the link. */
function LoginCard({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<AuthMode>("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [attest, setAttest] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      if (mode === "up") {
        const res = await fetch("/api/staff/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            displayName: name,
            email,
            password,
            attest,
          }),
        });
        if (!res.ok) {
          const b = await res.json().catch(() => ({}));
          setErr((b as { error?: string }).error ?? "Pendaftaran gagal.");
          return;
        }
      }
      const m = await signInTherapist(email, password);
      if (m) setErr(m);
      else {
        setPassword("");
        onDone();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card
      title={mode === "in" ? "Masuk sebagai terapis" : "Daftar sebagai terapis"}
      icon={mode === "in" ? LogIn : UserPlus}
    >
      <Tabs<AuthMode>
        items={[
          { id: "in", label: "Masuk" },
          { id: "up", label: "Daftar baru" },
        ]}
        value={mode}
        onChange={(m) => {
          setMode(m);
          setErr(null);
        }}
      />
      {mode === "in" && (
        <DemoLogin
          className="mt-3"
          here="nurse"
          elsewhere={[
            { role: "patient", href: "/phone" },
            { role: "caregiver", href: "/care" },
          ]}
          onType={(e, p) => {
            setEmail(e);
            setPassword(p);
          }}
          onSubmit={() => formRef.current?.requestSubmit()}
        />
      )}
      <form
        ref={formRef}
        className="mt-3 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {mode === "up" && (
          <label className="block">
            <span className="mb-1 block text-base font-medium">Nama</span>
            <input
              required
              minLength={2}
              maxLength={80}
              autoComplete="name"
              placeholder="Ners Ani"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={field}
            />
          </label>
        )}
        <label className="block">
          <span className="mb-1 block text-base font-medium">Email</span>
          <input
            type="email"
            required
            autoComplete={mode === "in" ? "username" : "email"}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={field}
          />
        </label>
        <div className="block">
          <label
            htmlFor="dashboard-login-password"
            className="mb-1 block text-base font-medium"
          >
            Password
          </label>
          <PasswordInput
            id="dashboard-login-password"
            required
            minLength={mode === "up" ? 10 : undefined}
            autoComplete={mode === "in" ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {mode === "up" && (
            <span className="mt-1 block text-sm text-muted">
              Minimal 10 karakter.
            </span>
          )}
        </div>
        {mode === "up" && (
          <label className="flex items-start gap-3 rounded-(--radius-control) bg-warning-soft p-3 text-base">
            <input
              type="checkbox"
              checked={attest}
              onChange={(e) => setAttest(e.target.checked)}
              className="mt-1 size-5 shrink-0 accent-(--color-primary)"
            />
            <span>
              Saya terapis atau pendamping terlatih. Batas latihan
              yang saya isi datang dari terapis pasien, bukan tebakan saya.
            </span>
          </label>
        )}
        {err && (
          <p role="alert" className="text-base text-danger">
            {err}
          </p>
        )}
        <Button
          type="submit"
          size="xl"
          icon={mode === "in" ? LogIn : UserPlus}
          loading={busy}
          disabled={mode === "up" && !attest}
        >
          {mode === "in" ? "Masuk" : "Daftar dan masuk"}
        </Button>
        {mode === "in" && (
          <p className="text-sm text-muted">
            Belum punya akun?{" "}
            <button
              type="button"
              onClick={() => setMode("up")}
              className="font-medium text-primary underline"
            >
              Daftar sebagai terapis
            </button>
          </p>
        )}
      </form>
    </Card>
  );
}

export function DashboardApp() {
  return (
    <Toaster>
      <DashboardInner />
    </Toaster>
  );
}

function DashboardInner() {
  const toast = useToast();
  const [auth, setAuth] = useState<Auth>({ kind: "loading" });
  const [selected, setSelected] = useState<string | null>(null);
  // Where the detail window grows from: the list row, or a watch tile.
  const [originSel, setOriginSel] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const [section, setSection] = useUrlTab<Section>("s", SECTIONS, "overview");
  const [q, setQ] = useState("");
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const isDesktop = useIsDesktop();

  const checkAuth = useCallback(async () => {
    try {
      const me = await api.me();
      if (me.role !== "THERAPIST") return setAuth({ kind: "forbidden" });
      setAuth({ kind: "in", id: me.id, name: me.displayName });
    } catch (x) {
      const s = (x as DashError).status;
      setAuth(s === 403 ? { kind: "forbidden" } : { kind: "out" });
    }
  }, []);

  useEffect(() => {
    checkAuth();
    // Per TAB id: two dashboard tabs of one browser must not share one presence key.
    // Per browser id (localStorage, no IndexedDB needed here) + per tab suffix.
    let base = "";
    try {
      base = localStorage.getItem("rehat.dash.id") ?? "";
      if (!base) {
        base = newId();
        localStorage.setItem("rehat.dash.id", base);
      }
    } catch {
      base = newId();
    }
    setDeviceId(`${base}:${newId().slice(0, 8)}`);
    const h = new URLSearchParams(location.search).get("p");
    if (h) setSelected(h);
  }, [checkAuth]);

  const me: LivePeer | null = useMemo(
    () =>
      deviceId && auth.kind === "in"
        ? {
            deviceId,
            role: "screen",
            label: `Dashboard · ${deviceLabel()}`,
            account: "THERAPIST",
          }
        : null,
    [deviceId, auth.kind],
  );

  const ov = useOverview(auth.kind === "in" ? auth.id : null, me);
  // Online for caregivers: while this dashboard is open, it sits (presence only) in the live
  // room of every patient who has a caregiver, so /care can show "Perawat online". Only those
  // patients, to keep the number of realtime channels small. Keyed by ids so the 30 s overview
  // refresh does not rejoin anything.
  const presenceIds = (ov.rows ?? [])
    .filter((r) => (r.caregivers?.length ?? 0) > 0)
    .map((r) => r.id)
    .join(",");
  useEffect(() => {
    if (!me || !presenceIds) return;
    const releases = presenceIds.split(",").map((id) => holdRoom(id, me));
    return () => {
      for (const r of releases) r();
    };
  }, [me, presenceIds]);
  const rows = ov.rows ?? [];
  const shown = rows.filter((p) =>
    p.displayName.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const open = useCallback((id: string, t: Tab = "overview") => {
    setOriginSel(null);
    setSelected(id);
    setTab(t);
  }, []);
  // "Minta terapis cek batas" from a caregiver / patient: a toast that opens the program tab,
  // where the therapist sets the limits (with the reference presets) themself.
  const limitAsk = ov.limitAsk;
  useEffect(() => {
    if (!limitAsk) return;
    toast({
      tone: "info",
      title: `${limitAsk.displayName}: minta batas dicek`,
      body:
        limitAsk.by === "PATIENT"
          ? "Pasien nunggu batas latihan dari kamu."
          : "Pendampingnya nunggu batas latihan dari kamu.",
      action: {
        label: "Buka program",
        onClick: () => open(limitAsk.patientId, "program"),
      },
    });
  }, [limitAsk, toast, open]);
  const openFromWatch = useCallback((id: string) => {
    setOriginSel(
      document.querySelector(`[data-origin="w-${id}"]`)
        ? `[data-origin="w-${id}"]`
        : null,
    );
    setSelected(id);
    setTab("live");
  }, []);
  useEffect(() => {
    if (ov.rows) watch.sync(ov.rows);
  }, [ov.rows]);
  // Archive / restore anywhere: refresh the work list.
  const refresh = ov.refresh;
  useEffect(() => {
    window.addEventListener(PATIENTS_CHANGED, refresh);
    return () => window.removeEventListener(PATIENTS_CHANGED, refresh);
  }, [refresh]);

  const signOut = async () => {
    await signOutTherapist();
    clearOverviewCache();
    setSelected(null);
    setAuth({ kind: "out" });
  };
  const helpWaiting = rows.filter((r) => r.openHelp.length > 0).length;
  const needCheck = rows.filter((r) =>
    r.flags.some((f) => f.level !== "info"),
  ).length;

  const created = (id: string) => {
    ov.refresh();
    open(id, "program");
  };
  // Quick add + emergency call on every section (the call also before sign-in).
  const right = (
    <>
      {auth.kind === "in" && <QuickAddPatient onCreated={created} />}
      {/* Signed in on a phone the SOS sits beside the bottom bar instead. */}
      <EmergencyCall
        className={auth.kind === "in" ? "hidden md:inline-flex" : undefined}
      />
    </>
  );
  const tools = (
    <div className="flex flex-wrap items-start gap-3">
      <AddPatient onCreated={created} />
      {rows.length > 3 && <SearchBox value={q} onChange={setQ} />}
    </div>
  );

  return (
    <Screen
      who="therapist"
      title="Rehat"
      subtitle="Pantau latihan stroke di rumah, buat terapis dan pendamping terlatih"
      right={right}
      wide={isDesktop === true}
    >
      {auth.kind === "loading" && <Loader label="Nyiapin dashboard" />}
      {auth.kind === "out" && (
        <div className="mx-auto grid max-w-5xl items-start gap-4 lg:grid-cols-[1fr_420px]">
          <div className="order-2 space-y-4 lg:order-1">
            <h2 className="text-3xl font-semibold leading-tight">
              Latihan rehabilitasi lengan di rumah, tetap terpantau oleh terapis.
            </h2>
            <p className="text-lg text-muted">
              HP pasien berfungsi sebagai sensor gerak. Gerakan diperiksa
              langsung di HP berdasarkan batas yang ditetapkan terapis. Hasil
              latihan dan peringatan muncul di dashboard terapis untuk membantu
              menentukan pasien yang perlu ditindaklanjuti.
            </p>
            <HowItWorks />
          </div>
          <div className="order-1 space-y-4 lg:order-2">
            <LoginCard onDone={checkAuth} />
            <Card title="Pasien atau pendamping?" icon={Smartphone}>
              <p className="text-base">
                Buka halaman HP, lalu scan QR dari terapis. Nggak perlu email.
              </p>
              <Link
                href="/phone"
                className="mt-3 inline-flex h-12 items-center gap-2 rounded-(--radius-control) bg-primary px-4 text-lg font-semibold text-primary-fg"
              >
                <Smartphone size={20} aria-hidden /> Buka halaman HP
              </Link>
            </Card>
          </div>
        </div>
      )}
      {auth.kind === "forbidden" && (
        <div className="mx-auto max-w-md space-y-4">
          <Alert tone="info" title="Ini akun pasien">
            Dashboard ini buat terapis. Latihan pasien ada di halaman HP.
          </Alert>
          <Link
            href="/phone"
            className="flex h-14 items-center justify-center gap-2 rounded-(--radius-control) bg-primary text-lg font-semibold text-primary-fg hover:bg-primary-hover"
          >
            <Smartphone size={20} aria-hidden /> Buka halaman latihan
          </Link>
          <Button
            variant="secondary"
            className="w-full"
            icon={LogOut}
            onClick={async () => {
              await signOutTherapist();
              setAuth({ kind: "out" });
            }}
          >
            Keluar, masuk sebagai terapis
          </Button>
        </div>
      )}

      {auth.kind === "in" && (
        <>
          <HelpChannelStatus live={ov.liveState} />
          <AppNav<Section>
            label="Menu dashboard"
            value={section}
            onChange={setSection}
            action={<EmergencyCall variant="fab" />}
            items={[
              {
                id: "overview",
                label: "Overview",
                icon: LayoutDashboard,
                count: needCheck,
              },
              {
                id: "patients",
                label: "Pasien",
                icon: Users,
                count: helpWaiting,
              },
              { id: "reports", label: "Reports", icon: BarChart3 },
              { id: "settings", label: "Settings", icon: Settings },
            ]}
          />
          <AnimatePresence>
            {ov.ping && (
              <EmergencyOverlay
                key={ov.ping.requestId}
                ping={ov.ping}
                onOpen={(t) => {
                  open(ov.ping?.patientId ?? "", t);
                  ov.clearPing();
                }}
                onClose={() => {
                  const p = ov.ping;
                  ov.clearPing();
                  if (p)
                    toast({
                      tone: "danger",
                      title: `${p.displayName} masih menunggu bantuan`,
                      body: "Permintaan tetap muncul sampai kamu tandai beres.",
                      action: {
                        label: "Buka pasien",
                        onClick: () => open(p.patientId, "message"),
                      },
                    });
                }}
              />
            )}
          </AnimatePresence>
          <WatchLayer me={me} onOpen={openFromWatch} />
          {ov.error && !ov.rows && (
            <Alert tone="warning" title="Data belum bisa dibuka">
              {ov.error}
            </Alert>
          )}
          {ov.rows === null && !ov.error && <HomeSkeleton />}

          {ov.rows && rows.length === 0 && !q && section !== "settings" ? (
            <GettingStarted>
              <AddPatient onCreated={created} defaultOpen />
            </GettingStarted>
          ) : (
            ov.rows && (
              <>
                {/* Greeting + freshness on every section (team request). */}
                <div className="mb-5">
                  <Greeting
                    name={auth.name}
                    right={
                      <Updated
                        fetchedAt={ov.fetchedAt}
                        fromCache={ov.fromCache}
                      />
                    }
                  />
                </div>
                <SwitchView value={section} order={SECTIONS}>
                  {section === "overview" && (
                    <OverviewSection
                      name={auth.name}
                      rows={rows}
                      onOpen={open}
                      onChanged={ov.refresh}
                      goPatients={() => setSection("patients")}
                      fetchedAt={ov.fetchedAt}
                      fromCache={ov.fromCache}
                    />
                  )}
                  {section === "patients" && (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-end justify-between gap-3">
                        <h2 className="text-3xl font-bold tracking-tight">
                          Pasien{" "}
                          <span className="font-normal text-muted">
                            {rows.length}
                          </span>
                        </h2>
                      </div>
                      {tools}
                      {isDesktop ? (
                        <DesktopHome
                          rows={shown}
                          selected={selected}
                          onOpen={open}
                        />
                      ) : (
                        <MobileHome
                          rows={shown}
                          onOpen={open}
                          onChanged={ov.refresh}
                        />
                      )}
                      <ArchiveSection me={me} />
                    </div>
                  )}
                  {section === "reports" && (
                    <ReportsSection
                      rows={rows}
                      fetchedAt={ov.fetchedAt}
                      onOpen={open}
                    />
                  )}
                  {section === "settings" && (
                    <SettingsSection name={auth.name} onSignOut={signOut} />
                  )}
                </SwitchView>
              </>
            )
          )}

          <PatientWindow
            row={rows.find((r) => r.id === selected) ?? null}
            selected={selected}
            tab={tab}
            me={me}
            origin={originSel}
            onClose={() => {
              setSelected(null);
              ov.refresh();
            }}
            onChanged={ov.refresh}
          />
          <NavSpacer />
        </>
      )}
    </Screen>
  );
}
