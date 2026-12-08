"use client";
// Password input with a standard show/hide eye toggle (lucide-react Eye / EyeOff).
// Shared across /care, /phone, /dashboard, and /screen login forms.
import { Eye, EyeOff } from "lucide-react";
import { type ComponentPropsWithoutRef, useState } from "react";
import { cn } from "@/lib/cn";

const DEFAULT_FIELD =
  "h-12 w-full rounded-(--radius-control) border-2 border-border-control bg-surface px-3 text-lg focus:border-primary focus:outline-none";

export function PasswordInput({
  className,
  ...props
}: Omit<ComponentPropsWithoutRef<"input">, "type">) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        {...props}
        type={show ? "text" : "password"}
        className={cn(DEFAULT_FIELD, className, "pr-12")}
      />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        aria-label={show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
        aria-pressed={show}
        title={show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
        className="absolute inset-y-0 right-1 my-auto grid size-10 cursor-pointer place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-primary"
      >
        {show ? (
          <EyeOff size={18} aria-hidden />
        ) : (
          <Eye size={18} aria-hidden />
        )}
      </button>
    </div>
  );
}
