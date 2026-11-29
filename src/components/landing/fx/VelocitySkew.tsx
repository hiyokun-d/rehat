"use client";
// The page leans with scroll speed: content skews up to 2.5 degrees while you scroll fast and
// springs flat the moment you slow down, so it is always upright while being read.
// Capable devices only; reduced motion and lite devices get a still page.
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from "motion/react";
import { useTier } from "../useCapability";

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
  const calm = useReducedMotion() === true;
  const tier = useTier();
  return (
    <motion.main
      className={className}
      style={calm || tier === "lite" ? undefined : { skewY }}
    >
      {children}
    </motion.main>
  );
}
