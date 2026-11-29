"use client";
// The page leans with scroll speed: content skews up to 2.5 degrees while you scroll fast and
// springs flat the moment you slow down, so it is always upright while being read.
// Desktop only (see useRichMotion): on phones a transform on the whole page breaks painting.
import {
  motion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from "motion/react";
import { useRichMotion } from "../useCapability";

export function VelocitySkew({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const { scrollY } = useScroll();
  const vel = useVelocity(scrollY);
  const smooth = useSpring(vel, { stiffness: 260, damping: 40 });
  const skewY = useTransform(smooth, [-4000, 0, 4000], [2.5, 0, -2.5], {
    clamp: true,
  });
  const rich = useRichMotion();
  return (
    <motion.main className={className} style={rich ? { skewY } : undefined}>
      {children}
    </motion.main>
  );
}
