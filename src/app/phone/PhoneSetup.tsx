"use client";
// Two small pieces of the phone's start screen:
// - LinkSignIn: the nurse's QR opens /phone#link=<token>; one tap signs this phone in as the
//   patient (no email, no password). The token sits in the URL fragment, which browsers never
//   send to a server, and is removed from the address bar right after use.
// - PlacementPicker: where this phone is strapped. Several phones on one patient each pick
//   their own place, so the dashboard can tell them apart.
import { LogIn } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { createClient } from "@/lib/supabase/client";

function readLinkToken(): string | null {
  const m = /(?:^|[#&])link=([A-Za-z0-9_\-.]+)/.exec(location.hash);
  return m ? m[1] : null;
}

function clearHash() {
  history.replaceState(null, "", location.pathname + location.search);
}

/**
 * QR token or typed code -> one-time hash from the server -> Supabase session on this phone.
 * The secret never goes in a URL query or a log; the hash is used once by verifyOtp.
 */
async function claimAndSignIn(
  body: { token: string } | { code: string },
  signedIn: boolean,
) {
  const res = await fetch("/api/device-link/claim", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify(body),
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(out.error ?? "Gagal masuk.");
  const supabase = createClient();
  // A previous login on this phone (another patient) must not linger.
  if (signedIn) await supabase.auth.signOut().catch(() => {});
  const { error } = await supabase.auth.verifyOtp({
    token_hash: out.tokenHash,
    type: "magiclink",
  });
  if (error) throw new Error("Gagal masuk. Minta kode baru ke terapis.");
}

/** "k7qm3x" -> "K7QM-3X". Letters the code never uses (0, O, 1, I, L) are dropped as typed. */
function formatCode(raw: string): string {
  const c = raw
    .toUpperCase()
    .replace(/[^23456789ABCDEFGHJKMNPQRSTUVWXYZ]/g, "")
    .slice(0, 8);
  return c.length > 4 ? `${c.slice(0, 4)}-${c.slice(4)}` : c;
}

/** Sign in by typing the 8-symbol code shown under the nurse's QR. */
export function CodeSignIn({ signedIn }: { signedIn: boolean }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ready = code.length === 9;
  const submit = async () => {
    if (!ready) return;
    setBusy(true);
    setErr(null);
    try {
      await claimAndSignIn({ code }, signedIn);
      setCode("");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <label className="block">
        <span className="mb-1 block text-base font-medium">
          Kode dari terapis
        </span>
        <input
          value={code}
          onChange={(e) => setCode(formatCode(e.target.value))}
          inputMode="text"
          autoCapitalize="characters"
          autoComplete="one-time-code"
          spellCheck={false}
          placeholder="XXXX-XXXX"
          aria-describedby="code-help"
          className="h-16 w-full rounded-(--radius-control) border-2 border-border-control bg-surface px-3 text-center font-mono text-3xl tracking-widest focus:border-primary focus:outline-none"
        />
      </label>
      <p id="code-help" className="text-base text-muted">
        Masukkan 8 karakter yang tertera di bawah QR Code pada dashboard
        terapis. Kode berlaku selama 10 menit.
      </p>
      {err && <Alert tone="danger" title={err} />}
      <Button
        type="submit"
        size="xl"
        stable
        icon={LogIn}
        loading={busy}
        disabled={!ready}
      >
        Masuk
      </Button>
    </form>
  );
}

export function LinkSignIn({
  signedIn,
  authLoading = false,
}: {
  signedIn: boolean;
  authLoading?: boolean;
}) {
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const claimedToken = useRef<string | null>(null);

  useEffect(() => {
    const sync = () => {
      const next = readLinkToken();
      if (next) {
        setToken(next);
        setDone(false);
        setErr(null);
      }
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const claim = useCallback(async () => {
    if (!token) return;
    setBusy(true);
    setErr(null);
    try {
      await claimAndSignIn({ token }, signedIn);
      setDone(true);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      clearHash(); // used or not, the token is worthless now; do not keep it around
      setBusy(false);
    }
  }, [token, signedIn]);

  // Auto-claim as soon as the QR link is opened and initial auth state is known.
  useEffect(() => {
    if (!token || done || authLoading || claimedToken.current === token) return;
    claimedToken.current = token;
    void claim();
  }, [token, done, authLoading, claim]);

  if (!token || done) return null;

  return (
    <Card title="QR dari terapis" icon={LogIn}>
      <p className="mb-3 text-lg">
        {busy || authLoading
          ? "Menyambungkan HP ke akun terapis…"
          : "HP ini bakal masuk sebagai pasien. Latihan dan batas dari terapis langsung nyambung."}
      </p>
      {signedIn && !err && (
        <p className="mb-3 text-base text-muted">
          Akun yang lagi masuk di HP ini bakal diganti.
        </p>
      )}
      {err && (
        <div className="mb-3 space-y-2">
          <Alert tone="danger" title={err} />
        </div>
      )}
      {!err && (
        <Button
          size="xl"
          stable
          icon={LogIn}
          loading={busy || authLoading}
          loadingLabel="Menyambungkan"
          onClick={claim}
        >
          Masuk sebagai pasien
        </Button>
      )}
    </Card>
  );
}
