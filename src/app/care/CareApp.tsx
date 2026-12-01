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
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  CaregiverLinks,
  CaregiverReport,
} from "@/app/api/_domain/caregiver";
import { EmergencyCall } from "@/components/care/EmergencyCall";
import { Alert } from "@/components/ui/Alert";
import { AppNav, NavSpacer } from "@/components/ui/AppNav";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Disclosure } from "@/components/ui/Disclosure";
import { Screen } from "@/components/ui/Screen";
import { Skeleton } from "@/components/ui/Skeleton";
import { usePatientRoom } from "@/hooks/usePatientRoom";
import { useUrlTab } from "@/hooks/useUrlTab";
import { deviceLabel, newId } from "@/lib/deviceLabel";
import type { LivePeer } from "@/lib/live/protocol";
import { createClient } from "@/lib/supabase/client";
import { PatientCard } from "./PatientCard";
import { GuideView, HomeView, LiveView, ReportView } from "./views";

type Tab = "home" | "live" | "report" | "guide";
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
  "h-12 w-full rounded-(--radius-control) border-2 border-border bg-surface px-3 text-lg focus:border-primary focus:outline-none";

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
      <Screen title="Rehat Care" narrow standalone>
        <Skeleton className="h-40" />
      </Screen>
    );
  if (auth.kind === "unavailable")
    return (
      <Screen title="Rehat Care" narrow standalone>
        <Alert tone="warning" title="Login belum di-setup">
          Server login-nya belum diatur, jadi Care belum bisa dipakai.
        </Alert>
      </Screen>
    );
  if (auth.kind === "out") return <SignIn />;
  if (auth.me.role === "THERAPIST")
    return (
      <Screen title="Rehat Care" narrow standalone>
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
      title="Rehat Care"
      subtitle="Buat pendamping di rumah"
      narrow
      standalone
    >
      <Card title="Login pendamping" icon={LogIn}>
        <p className="mb-4 text-base text-muted">
          Pantau latihan keluarga kamu dari HP sendiri: live, report, dan
          artinya apa. Nggak perlu laptop.
        </p>
        <form onSubmit={submit} className="space-y-3">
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
          <label className="block">
            <span className="mb-1 block text-base font-medium">Password</span>
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={field}
            />
          </label>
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
      <p className="mt-4 text-center text-sm text-muted">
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
  const patient = active.find((l) => l.patient?.id === pick)?.patient ?? null;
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
      variant="ghost"
      size="sm"
      icon={LogOut}
      onClick={onSignOut}
      aria-label="Keluar"
    >
      Keluar
    </Button>
  );

  if (!links && !error)
    return (
      <Screen title="Rehat Care" narrow standalone right={signOut}>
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
        header={
          <Button
            variant="ghost"
            size="sm"
            icon={ArrowLeft}
            onClick={() => setPick(null)}
            aria-label="Balik ke daftar pasien"
          >
            Pasien
          </Button>
        }
      />
    );

  return (
    <Screen
      title="Pasien kamu"
      subtitle={`Hai, ${me.displayName}`}
      narrow
      standalone
      right={signOut}
    >
      <div className="space-y-4">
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
                  self={self}
                  summary={l.summary}
                  onOpen={() => l.patient && setPick(l.patient.id)}
                />
              </li>
            ) : null,
          )}
        </ul>
        {pending.length > 0 && (
          <Alert tone="info" title={`${pending.length} nunggu approval`}>
            Kode kamu udah masuk. Pasiennya muncul di list ini setelah pasien
            atau terapisnya approve.
          </Alert>
        )}
        {active.length === 0 && !error && (
          <Card title="Belum ada pasien" icon={UserRound}>
            <p className="text-base text-muted">
              Pasien yang nyambung ke akun kamu bakal muncul di sini, lengkap
              sama report-nya.
            </p>
          </Card>
        )}
        {invite}
        <EmergencyCall variant="block" />
      </div>
    </Screen>
  );
}

function Dashboard({
  patient,
  self,
  tab,
  setTab,
  header,
}: {
  patient: { id: string; displayName: string };
  self: boolean;
  tab: Tab;
  setTab: (t: Tab) => void;
  header: React.ReactNode;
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
  const running = Object.values(room.phones).some(
    (p) => p.state?.phase === "running" && Date.now() - p.receivedAt < 4000,
  );
  const newAlerts = (report?.alerts ?? []).filter(
    (a) => Date.now() - new Date(a.createdAt).getTime() < 86_400_000,
  ).length;

  return (
    <Screen
      title={patient.displayName}
      subtitle="Rehat Care"
      narrow
      standalone
      right={header}
    >
      {error && (
        <Alert tone="danger" title="Report gagal load">
          {error}
        </Alert>
      )}
      {tab === "home" && (
        <HomeView
          name={patient.displayName}
          report={report}
          room={room}
          go={setTab}
        />
      )}
      {tab === "live" && <LiveView name={patient.displayName} room={room} />}
      {tab === "report" && <ReportView report={report} />}
      {tab === "guide" && <GuideView />}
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
