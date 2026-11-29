// The landing page (/). Order follows the reader's questions: what is it (hero, glance) ->
// why (problem) -> how does a phone measure (3D) -> show me (demo film) -> what is the system
// -> who controls the limits (playground, loop) -> can I trust it -> let me try it on my phone.
import { DemoFilm } from "./DemoFilm";
import { EnvelopeSection } from "./EnvelopeSection";
import { FeatureLab } from "./FeatureLab";
import { landingFontVars } from "./fonts";
import { IntroLoader } from "./fx/IntroLoader";
import { MagneticCursor } from "./fx/MagneticCursor";
import { TiltField } from "./fx/TiltField";
import { VelocitySkew } from "./fx/VelocitySkew";
import { GlanceStrip } from "./GlanceStrip";
import { Hero } from "./Hero";
import { LandingHeader } from "./LandingHeader";
import { LoopSection } from "./LoopSection";
import { Outro } from "./Outro";
import { PipelineSection } from "./PipelineSection";
import { ProblemSection } from "./ProblemSection";
import { SensorSection } from "./sensor/SensorSection";
import { TrustSection } from "./TrustSection";
import { TryItSection } from "./TryItSection";
import { Backdrop } from "./world/Backdrop";

export function LandingPage() {
  return (
    <div
      className={`landing ${landingFontVars} relative min-h-dvh bg-bg font-body text-text`}
    >
      <IntroLoader />
      <Backdrop />
      <MagneticCursor />
      <LandingHeader />
      <TiltField />
      <VelocitySkew className="relative z-10">
        <Hero />
        <GlanceStrip />
        <ProblemSection />
        <SensorSection />
        <DemoFilm />
        <PipelineSection />
        <FeatureLab />
        <EnvelopeSection />
        <LoopSection />
        <TrustSection />
        <TryItSection />
        <Outro />
      </VelocitySkew>
    </div>
  );
}
