// Full landing page composition for Rehat (/).
// Accepts `variant` so /lab/landing-proto can test 3 visual layouts over the same domain modules.
import { ExerciseShowcase } from "./ExerciseShowcase";
import { HeroSection, type HeroVariant } from "./HeroSection";
import { LandingHeader } from "./LandingHeader";
import { LifecycleAndFaqSection } from "./LifecycleAndFaqSection";
import { RolesAndFlowSection } from "./RolesAndFlowSection";
import { TransparencySection } from "./TransparencySection";
import { WorkflowGridSection } from "./WorkflowGridSection";

export function LandingPage({
  variant = "editorial",
}: {
  variant?: HeroVariant;
}) {
  return (
    <div className="min-h-dvh bg-bg text-text">
      <LandingHeader />
      <main>
        <HeroSection variant={variant} />
        <ExerciseShowcase />
        <RolesAndFlowSection />
        <WorkflowGridSection />
        <TransparencySection />
        <LifecycleAndFaqSection />
      </main>
    </div>
  );
}
