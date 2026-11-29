"use client";
// A Link that plays the page curtain before navigating (PageCurtain listens in the root layout).
// Modifier clicks (new tab), reduced motion and lite devices navigate immediately, as a plain link.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CURTAIN_EVENT, CURTAIN_MS } from "./PageCurtain";

export function TransitionLink({
  href,
  className,
  children,
  label,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
  /** Shown on the curtain while the next page loads. */
  label?: string;
}) {
  const router = useRouter();
  return (
    <Link
      href={href}
      className={className}
      onMouseEnter={() => router.prefetch(href)}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        const calm =
          window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
          document.documentElement.dataset.lite !== undefined;
        if (calm) return;
        e.preventDefault();
        window.dispatchEvent(
          new CustomEvent(CURTAIN_EVENT, { detail: { label: label ?? href } }),
        );
        setTimeout(() => router.push(href), CURTAIN_MS);
      }}
    >
      {children}
    </Link>
  );
}
