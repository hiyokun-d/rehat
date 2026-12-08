"use client";
// Caregiver (pendamping) app: the family member's own dashboard, on their own phone, no laptop.
// Four sections (bottom bar, like /phone): Home · Live · Report · Guide, plus the SOS button.
//
// Who gets in: a CAREGIVER login with an ACTIVE, consented CareLink. Everything else gets a
// friendly next step instead of an error:
//   signed out          -> sign-in form
//   PATIENT login       -> "enter your invite code" (accepting it turns the account into CAREGIVER)
//   CAREGIVER, no link  -> invite code, or "waiting for approval" while the link is PENDING
//   THERAPIST           -> link to /dashboard
// Data: GET /api/care/patients + /api/care/patients/:id/report (403 unless linked), and the
// patient's live room patient:<id> (RLS already lets an active caregiver join). The caregiver
// can only PAUSE over live; never start, change limits, or judge safety (AGENTS.md).
import {
  ArrowLeft,
  BookOpen,
  ChartColumn,
  House,
  KeyRound,
  LayoutDashboard,
  LogIn,
  LogOut,
  Radio,
  UserRound,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  CaregiverLinks,
  CaregiverReport,
} from "@/app/api/_domain/caregiver";
import { EmergencyCall } from "@/components/care/EmergencyCall";
import { PageIn } from "@/components/fx/PageIn";
import { SwitchView } from "@/components/fx/SwitchView";
import { Alert } from "@/components/ui/Alert";
import { AppNav, NavSpacer } from "@/components/ui/AppNav";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DemoLogin } from "@/components/ui/DemoLogin";
import { Disclosure } from "@/components/ui/Disclosure";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Screen } from "@/components/ui/Screen";
import { Skeleton } from "@/components/ui/Skeleton";
import { usePatientRoom } from "@/hooks/usePatientRoom";
import { useUrlTab } from "@/hooks/useUrlTab";
import { cn } from "@/lib/cn";
import { deviceLabel, newId } from "@/lib/deviceLabel";
import type { LivePeer } from "@/lib/live/protocol";
import { createClient } from "@/lib/supabase/client";
import { NurseRow } from "./NurseRow";
import { PatientCard } from "./PatientCard";
import { GuideView, HomeView, LiveView, ReportView } from "./views";

type Tab = "home" | "live" | "report" | "guide";
type ListTab = "patients" | "guide" | "account";
const LIST_TABS: readonly ListTab[] = ["patients", "guide", "account"];
const TABS: readonly Tab[] = ["home", "live", "report", "guide"];

type Me = {
  id: string;
  role: "PATIENT" | "CAREGIVER" | "THERAPIST";
  displayName: string;
};
type Auth =
  | { kind: "loading" }
  | { kind: "unavailable" }
  | { kind: "out" }
  | { kind: "in"; me: Me };

const field =
  "h-12 w-full rounded-(--radius-control) border-2 border-border-control bg-surface px-3 text-lg focus:border-primary focus:outline-none";

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { credentials: "same-origin", ...init });
  const body = await r.json().catch(() => ({}));
  if (!r.ok)
    throw Object.assign(new Error(body.error ?? "Error"), { status: r.status });
  return body as T;
}

export function CareApp() {
  const [auth, setAuth] = useState<Auth>({ kind: "loading" });

  const loadMe = useCallback(async () => {
    try {
      setAuth({ kind: "in", me: await getJson<Me>("/api/me") });
    } catch {
      setAuth({ kind: "out" });
    }
  }, []);

  useEffect(() => {
    let sb: ReturnType<typeof createClient>;
    try {
      sb = createClient();
    } catch {
      setAuth({ kind: "unavailable" });
      return;
    }
    sb.auth
      .getSession()
      .then(({ data }) => (data.session ? loadMe() : setAuth({ kind: "out" })));
    const { data } = sb.auth.onAuthStateChange((e) => {
      if (e === "SIGNED_IN") loadMe();
      if (e === "SIGNED_OUT") setAuth({ kind: "out" });
    });
    return () => data.subscription.unsubscribe();
  }, [loadMe]);

  const signOut = async () => {
    await createClient()
      .auth.signOut()
      .catch(() => {});
    setAuth({ kind: "out" });
  };

  if (auth.kind === "loading")
    return (
      <Screen
        who="caregiver"
        title="Rehat Care"
        subtitle="Buat pendamping di rumah"
        narrow
        standalone
      >
        <Skeleton className="h-40" />
      </Screen>
    );
  if (auth.kind === "unavailable")
    return (
      <Screen
        who="caregiver"
        title="Rehat Care"
        subtitle="Buat pendamping di rumah"
        narrow
        standalone
      >
        <Alert tone="warning" title="Login belum di-setup">
          Server login-nya belum diatur, jadi Care belum bisa dipakai.
        </Alert>
      </Screen>
    );
  if (auth.kind === "out") return <SignIn />;
  if (auth.me.role === "THERAPIST")
    return (
      <Screen
        who="caregiver"
        title="Rehat Care"
        subtitle="Buat pendamping di rumah"
        narrow
        standalone
      >
        <Card title="Ini akun terapis" icon={LayoutDashboard}>
          <p className="mb-4 text-base text-muted">
            Care itu buat pendamping di rumah. Kamu pakai dashboard ya.
          </p>
          <Link href="/dashboard" className="font-semibold text-primary">
            Buka dashboard →
          </Link>
        </Card>
      </Screen>
    );
  return <Linked me={auth.me} onSignOut={signOut} onRoleChange={loadMe} />;
}

function SignIn() {
  const formRef = useRef<HTMLFormElement>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { error } = await createClient().auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) setError("Email atau password salah.");
    } catch {
      setError("Nggak bisa nyambung ke server.");
    }
    setPassword("");
    setBusy(false);
  };
  return (
    <Screen
      who="caregiver"
      title="Rehat Care"
      subtitle="Buat pendamping di rumah"
      narrow
      standalone
    >
      <Card title="Login pendamping" icon={LogIn}>
        <p className="mb-4 text-base text-muted">
          Pantau aktivitas latihan keluarga melalui HP kamu. Lihat perkembangan
          sesi dan laporan latihan tanpa perlu membuka laptop.
        </p>
        <DemoLogin
          className="mb-4"
          here="caregiver"
          elsewhere={[
            { role: "patient", href: "/phone" },
            { role: "nurse", href: "/dashboard" },
          ]}
          onType={(e, p) => {
            setEmail(e);
            setPassword(p);
          }}
          onSubmit={() => formRef.current?.requestSubmit()}
        />
        <form ref={formRef} onSubmit={submit} className="space-y-3">
          <label className="block">
            <span className="mb-1 block text-base font-medium">Email</span>
            <input
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={field}
            />
          </label>
          <div className="block">
            <label
              htmlFor="care-login-password"
              className="mb-1 block text-base font-medium"
            >
              Password
            </label>
            <PasswordInput
              id="care-login-password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error && (
            <p role="alert" className="text-base text-danger">
              {error}
            </p>
          )}
          <Button type="submit" size="xl" icon={LogIn} loading={busy}>
            Masuk
          </Button>
        </form>
      </Card>
      <p className="mt-4 text-center text-base text-muted">
        Kamu pasien?{" "}
        <Link href="/phone" className="font-semibold text-primary">
          Buka app latihan
        </Link>
      </p>
    </Screen>
  );
}

/**
 * Optional: invite code from the therapist. Accepting gives NO access until the patient (or
 * therapist) approves. Collapsed by default; opens by itself when a /care?invite= link is used.
 */
function InviteCard({ onDone }: { onDone: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    // A shared link like /care?invite=XXXX fills the code in.
    const c = new URLSearchParams(location.search).get("invite");
    if (c) setCode(c);
  }, []);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await getJson("/api/invites/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: code.trim() }),
      });
      setMsg({ ok: true, text: "Kode diterima! Tinggal nunggu di-approve." });
      const u = new URL(location.href);
      u.searchParams.delete("invite");
      history.replaceState(history.state, "", u);
      onDone();
    } catch (x) {
      setMsg({ ok: false, text: (x as Error).message });
    }
    setBusy(false);
  };
  return (
    <Disclosure
      key={code ? "open" : "closed"}
      title="Punya kode undangan? (opsional)"
      icon={KeyRound}
      defaultOpen={!!code}
    >
      <p className="mb-3 text-base text-muted">
        Buat nyambung ke pasien lain dari akun kamu sendiri. Minta kodenya ke
        terapis, paste di sini, terus tunggu di-approve.
      </p>
      <form onSubmit={submit} className="space-y-3">
        <input
          aria-label="Kode undangan"
          placeholder="Paste kode undangan"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className={field}
          autoComplete="off"
        />
        {msg && (
          <output className={msg.ok ? "text-success" : "text-danger"}>
            {msg.text}
          </output>
        )}
        <Button
          type="submit"
          icon={KeyRound}
          loading={busy}
          disabled={!code.trim()}
        >
          Pakai kode
        </Button>
      </form>
    </Disclosure>
  );
}

/** ?p=<patientId> in the URL, so reload keeps the patient and the phone's back button goes to the list. */
function usePickedPatient(): [string | null, (id: string | null) => void] {
  const [pick, setPick] = useState<string | null>(null);
  useEffect(() => {
    const read = () => setPick(new URLSearchParams(location.search).get("p"));
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);
  const set = useCallback((id: string | null) => {
    const u = new URL(location.href);
    if (id) {
      u.searchParams.set("p", id);
      history.pushState(history.state, "", u);
    } else {
      u.searchParams.delete("p");
      u.searchParams.delete("tab");
      history.replaceState(history.state, "", u);
    }
    setPick(id);
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);
  return [pick, set];
}

function Linked({
  me,
  onSignOut,
  onRoleChange,
}: {
  me: Me;
  onSignOut: () => void;
  onRoleChange: () => void;
}) {
  const [links, setLinks] = useState<CaregiverLinks | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pick, setPick] = usePickedPatient();
  const [tab, setTab] = useUrlTab<Tab>("tab", TABS, "home");

  const loadLinks = useCallback(async () => {
    try {
      setLinks(
        (await getJson<{ links: CaregiverLinks }>("/api/care/patients")).links,
      );
      setError(null);
    } catch (x) {
      setError((x as Error).message);
    }
  }, []);
  useEffect(() => {
    loadLinks();
    const onVis = () => document.visibilityState === "visible" && loadLinks();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [loadLinks]);

  const active = (links ?? []).filter((l) => l.active && l.patient);
  const pending = (links ?? []).filter((l) => !l.active);
  const self = me.role === "PATIENT";
  // When signed in with the patient's own credential, skip the single-item list and open their view directly.
  const singleSelf = self && active.length === 1 ? active[0].patient : null;
  const patient =
    singleSelf ?? active.find((l) => l.patient?.id === pick)?.patient ?? null;
  const invite = self ? null : (
    <InviteCard
      onDone={() => {
        // The account may have just become CAREGIVER: re-read the role, then the links.
        onRoleChange();
        loadLinks();
      }}
    />
  );

  const signOut = (
    <Button
      variant="danger"
      size="md"
      stable
      icon={LogOut}
      onClick={onSignOut}
      aria-label="Keluar"
      className="min-h-12 rounded-full"
    >
      Keluar
    </Button>
  );

  const [listTab, setListTab] = useState<ListTab>("patients");
  if (!links && !error)
    return (
      <Screen
        who="caregiver"
        title="Rehat Care"
        subtitle="Buat pendamping di rumah"
        right={signOut}
        narrow
        standalone
      >
        <Skeleton className="h-40" />
      </Screen>
    );

  if (patient)
    return (
      <Dashboard
        key={patient.id}
        patient={patient}
        self={self}
        tab={tab}
        setTab={setTab}
        onBack={singleSelf ? undefined : () => setPick(null)}
        signOut={signOut}
      />
    );

  // Same shell as the patient dashboard (team, 1 Dec 2026: "keep the consistency"): standard
  // header, a name block card at the top, bottom bar with SOS. Tabs: Pasien / Guide / Akun.
  const greeting = (
    <section className="flex items-center gap-3 rounded-(--radius-card) border border-border/60 bg-surface p-4 shadow-(--shadow-card)">
      <span className="grid size-14 shrink-0 place-items-center rounded-full bg-primary text-2xl font-bold text-primary-fg">
        {me.displayName.trim().charAt(0).toUpperCase() || "?"}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-base font-semibold tracking-wide text-muted uppercase">
          Hai, {me.displayName}
        </div>
        <h2 className="text-2xl leading-tight font-bold">
          {listTab === "account" ? "Akun kamu" : "Pasien kamu"}
        </h2>
      </div>
      {listTab === "patients" && active.length > 0 && (
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1 text-base font-semibold text-muted">
          <Users size={14} aria-hidden /> {active.length}
        </span>
      )}
    </section>
  );

  return (
    <Screen
      who="caregiver"
      title="Rehat Care"
      subtitle="Buat pendamping di rumah"
      right={signOut}
      narrow
      standalone
    >
      <PageIn from="left" className="space-y-4">
        <div className="space-y-4">
          {listTab !== "guide" && greeting}
          <SwitchView value={listTab} order={LIST_TABS} className="space-y-4">
            {listTab === "patients" && (
              <>
                {error && (
                  <Alert tone="danger" title="Gagal load">
                    {error}
                  </Alert>
                )}
                {active.length > 0 && (
                  <p className="px-1 text-base text-muted">
                    Report singkat 7 hari terakhir. Tap buat lihat semua + live.
                  </p>
                )}
                <ul className="space-y-3">
                  {active.map((l) =>
                    l.patient ? (
                      <li key={l.linkId}>
                        <PatientCard
                          name={l.patient.displayName}
                          nurses={
                            "nurses" in l.patient ? l.patient.nurses : undefined
                          }
                          self={self}
                          summary={l.summary}
                          onOpen={() => l.patient && setPick(l.patient.id)}
                        />
                      </li>
                    ) : null,
                  )}
                </ul>
                {pending.length > 0 && (
                  <Alert
                    tone="info"
                    title={`${pending.length} nunggu approval`}
                  >
                    Kode kamu udah masuk. Pasiennya muncul di list ini setelah
                    pasien atau terapisnya approve.
                  </Alert>
                )}
                {active.length === 0 && !error && (
                  <Card title="Belum ada pasien" icon={UserRound}>
                    <p className="text-base text-muted">
                      Pasien yang nyambung ke akun kamu bakal muncul di sini,
                      lengkap sama report-nya. Punya kode? Masukin di tab Akun.
                    </p>
                  </Card>
                )}
              </>
            )}
            {listTab === "guide" && <GuideView />}
            {listTab === "account" && (
              <>
                {invite}
                {!invite && (
                  <Card title="Akun aktif" icon={UserRound}>
                    <p className="text-base text-muted">
                      Masuk sebagai {me.displayName}. Gunakan tombol Keluar di
                      bagian kanan atas untuk berganti akun.
                    </p>
                  </Card>
                )}
              </>
            )}
          </SwitchView>
        </div>
      </PageIn>
      <NavSpacer bottomOnly={false} />
      <AppNav<ListTab>
        label="Menu pendamping"
        placement="bottom"
        narrow
        value={listTab}
        onChange={setListTab}
        action={<EmergencyCall variant="fab" />}
        items={[
          {
            id: "patients",
            label: "Pasien",
            icon: Users,
            count: pending.length || undefined,
          },
          { id: "guide", label: "Guide", icon: BookOpen },
          { id: "account", label: "Akun", icon: UserRound },
        ]}
      />
    </Screen>
  );
}

function Dashboard({
  patient,
  self,
  tab,
  setTab,
  onBack,
  signOut,
}: {
  patient: {
    id: string;
    displayName: string;
    nurses?: { id: string; displayName: string }[];
  };
  self: boolean;
  tab: Tab;
  setTab: (t: Tab) => void;
  onBack?: () => void;
  signOut: React.ReactNode;
}) {
  const [report, setReport] = useState<CaregiverReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deviceId] = useState(() => `care:${newId().slice(0, 12)}`);

  const pid = patient.id;
  const load = useCallback(async () => {
    try {
      setReport(
        await getJson<CaregiverReport>(`/api/care/patients/${pid}/report`),
      );
      setError(null);
    } catch (x) {
      setError((x as Error).message);
    }
  }, [pid]);
  useEffect(() => {
    load();
    // Fresh when the caregiver comes back to the app, plus a slow poll while it's open.
    const id = setInterval(load, 60_000);
    const onVis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [load]);

  // Join the patient's live room as a watcher. Same room the nurse's dashboard uses.
  const me: LivePeer = useMemo(
    () => ({
      deviceId,
      role: "screen",
      label: `${self ? "HP keluarga" : "Pendamping"} · ${deviceLabel()}`,
      account: self ? "PATIENT" : "CAREGIVER",
    }),
    [deviceId, self],
  );
  const room = usePatientRoom(pid, me);
  // Logo signal waves: the live room to the patient's phone (none until a phone is in it).
  const roomLink =
    room.state === "error"
      ? ("down" as const)
      : room.state === "connecting"
        ? ("warn" as const)
        : room.state === "open" && Object.keys(room.phones).length > 0
          ? ("ok" as const)
          : null;
  const running = Object.values(room.phones).some(
    (p) => p.state?.phase === "running" && Date.now() - p.receivedAt < 4000,
  );
  // Nurse online: a therapist dashboard is present in this patient's room right now.
  const nurseWatching =
    room.state === "open"
      ? room.peers.some((p) => p.account === "THERAPIST")
      : null;
  const newAlerts = (report?.alerts ?? []).filter(
    (a) => Date.now() - new Date(a.createdAt).getTime() < 86_400_000,
  ).length;

  return (
    <Screen
      who={self ? "patient" : "caregiver"}
      link={roomLink}
      title="Rehat Care"
      subtitle="Buat pendamping di rumah"
      right={signOut}
      standalone
    >
      {/* Opening a patient: the page slides in from the right (going deeper). The bottom bar
          stays outside: a transformed parent would break its position: fixed. */}
      <PageIn from="right" className="mx-auto max-w-5xl space-y-4">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="-mb-2 inline-flex min-h-12 cursor-pointer items-center gap-1.5 px-1 text-base font-semibold text-primary"
          >
            <ArrowLeft size={18} aria-hidden /> Semua pasien
          </button>
        )}
        {/* The patient gets their own area, not the header (team, 1 Dec 2026). */}
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-stretch">
          <section className="flex items-center gap-3 rounded-(--radius-card) border border-border/60 bg-surface p-4 shadow-(--shadow-card)">
            <span className="grid size-14 shrink-0 place-items-center rounded-full bg-primary text-2xl font-bold text-primary-fg">
              {patient.displayName.trim().charAt(0).toUpperCase() || "?"}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold tracking-wide text-muted uppercase">
                {self ? "Akun ini" : "Lagi kamu pantau"}
              </div>
              <h2 className="text-2xl leading-tight font-bold break-words">
                {patient.displayName}
              </h2>
            </div>
            <span
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-base font-semibold",
                running
                  ? "bg-success-soft text-success"
                  : "bg-surface-2 text-muted",
              )}
            >
              <Radio size={14} aria-hidden /> {running ? "Live" : "Off"}
            </span>
          </section>
          <section className="flex items-center rounded-(--radius-card) border border-border/60 bg-surface p-4 shadow-(--shadow-card)">
            <NurseRow nurses={patient.nurses ?? []} watching={nurseWatching} />
          </section>
        </div>
        {error && (
          <Alert tone="danger" title="Report gagal load">
            {error}
          </Alert>
        )}
        <SwitchView value={tab} order={TABS}>
          {tab === "home" && (
            <HomeView
              name={patient.displayName}
              report={report}
              room={room}
              go={setTab}
            />
          )}
          {tab === "live" && (
            <LiveView
              name={patient.displayName}
              room={room}
              exercises={report?.exercises}
            />
          )}
          {tab === "report" && <ReportView report={report} />}
          {tab === "guide" && <GuideView />}
        </SwitchView>
      </PageIn>
      <NavSpacer bottomOnly={false} />
      <AppNav<Tab>
        label="Menu pendamping"
        placement="bottom"
        narrow
        value={tab}
        onChange={setTab}
        action={<EmergencyCall variant="fab" />}
        items={[
          { id: "home", label: "Home", icon: House },
          {
            id: "live",
            label: running ? "Live now" : "Live",
            icon: Radio,
            count: running ? 1 : undefined,
          },
          {
            id: "report",
            label: "Report",
            icon: ChartColumn,
            count: newAlerts || undefined,
          },
          { id: "guide", label: "Guide", icon: BookOpen },
        ]}
      />
    </Screen>
  );
}
