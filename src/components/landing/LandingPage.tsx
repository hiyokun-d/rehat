// The landing page (/). Simpler than before and flat (no 3D), Apple-style: big type, liquid
// glass, fluid motion. Order follows the reader's questions:
// what is it (hero) -> why (statement) -> how (pinned story) -> what are the rules (bento)
// -> who sets the limits (playground) -> who uses it (roles) -> let me try (phone sensor)
// -> questions -> close.
import { Ambient } from "./Ambient";
import { Faq } from "./Faq";
import { landingFontVars } from "./fonts";
import { Hero } from "./Hero";
import { HowItWorks } from "./HowItWorks";
import { LandingHeader } from "./LandingHeader";
import { LazyPlayground, LazyTryIt } from "./LazySections";
import { Outro } from "./Outro";
import { Principles } from "./Principles";
import { Roles } from "./Roles";
import { Statement } from "./Statement";

export function LandingPage() {
  return (
    <div
      className={`landing ${landingFontVars} relative min-h-dvh w-full overflow-x-clip bg-bg font-body text-text`}
    >
      <Ambient />
      <LandingHeader />
      <main className="relative">
        <Hero />
        <Statement />
        <HowItWorks />
        <Principles />
        {/* Code-heavy sections load when the reader gets near (LazySections). */}
        <LazyPlayground />
        <Roles />
        <LazyTryIt />
        <Faq />
      </main>
      <Outro />
    </div>
  );
}
