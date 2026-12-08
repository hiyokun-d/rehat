"use client";
// Optional login for the phone. Signed out, the phone runs in local mode: nothing is sent to a
// server and sessions stay on this phone.
import { Cloud, CloudOff, LogIn, LogOut } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DemoLogin } from "@/components/ui/DemoLogin";
import { PasswordInput } from "@/components/ui/PasswordInput";
import type { AuthState } from "./useBackend";

const field =
  "h-12 w-full rounded-(--radius-control) border-2 border-border-control bg-surface px-3 text-lg focus:border-primary focus:outline-none";

export function AccountCard({
  auth,
  pending,
  onSignIn,
  onSignOut,
}: {
  auth: AuthState;
  pending: number;
  onSignIn: (email: string, password: string) => Promise<string | null>;
  onSignOut: () => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  if (auth.status === "loading") return null;

  if (auth.status === "unavailable")
    return (
      <Card title="Akun" icon={CloudOff}>
        <p className="text-base text-muted">
          Mode lokal. Login belum di-setup, jadi sesi cuma tersimpan di HP ini.
        </p>
      </Card>
    );

  if (auth.status === "in")
    return (
      <Card title="Akun" icon={Cloud}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-lg font-semibold break-all">{auth.email}</div>
            <div className="text-base text-muted">
              {pending
                ? `${pending} sesi nunggu dikirim ke server`
                : "Sesi langsung dikirim ke server pas selesai"}
            </div>
          </div>
          <Button
            variant="ghost"
            size="md"
            stable
            className="min-h-12"
            icon={LogOut}
            onClick={onSignOut}
          >
            Keluar
          </Button>
        </div>
      </Card>
    );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setError(await onSignIn(email.trim(), password));
    setPassword("");
    setBusy(false);
  };

  return (
    <Card title="Akun (opsional)" icon={CloudOff}>
      <DemoLogin
        className="mb-3"
        here="patient"
        elsewhere={[
          { role: "caregiver", href: "/care" },
          { role: "nurse", href: "/dashboard" },
        ]}
        onType={(e, p) => {
          setEmail(e);
          setPassword(p);
        }}
        onSubmit={() => formRef.current?.requestSubmit()}
      />
      <form ref={formRef} onSubmit={submit} className="space-y-3">
        <div className="space-y-1 text-base text-muted">
          <p className="font-semibold text-text">Mode Lokal</p>
          <p>
            Kamu sedang menggunakan aplikasi tanpa terhubung ke akun terapis.
            Sesi latihan hanya tersimpan di perangkat ini dan tidak dikirim ke
            terapis. Hubungkan akun untuk menerima pengaturan latihan dari
            terapis dan mengirimkan hasil sesi.
          </p>
        </div>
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
            htmlFor="phone-account-password"
            className="mb-1 block text-base font-medium"
          >
            Password
          </label>
          <PasswordInput
            id="phone-account-password"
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
  );
}
