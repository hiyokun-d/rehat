"use client";
// A Link that plays the page curtain before navigating (PageCurtain listens in the root layout).
// Modifier clicks (new tab), reduced motion and lite devices navigate immediately, as a plain link.
//
// Prefetch on INTENT only (hover, keyboard focus, finger down), never just for being on screen.
// Viewport prefetch pulled ~240 KB of /dashboard + /phone code (Dexie etc.) about 4 s into the
// landing page on a slow-4G phone, competing with the page the person is actually reading.
// A finger-down prefetch still starts ~100 ms before the click, plus the curtain's own delay.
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
  const intent = () => router.prefetch(href);
  return (
    <Link
      href={href}
      prefetch={false}
      className={className}
      onMouseEnter={intent}
      onFocus={intent}
      onTouchStart={intent}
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
