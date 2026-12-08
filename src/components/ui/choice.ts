// One look for "pick one" chips (placement pickers on /phone: HP and IoT tabs), so both tabs
// feel the same. Active = primary border + soft fill.
export const choiceChip = (active: boolean) =>
  `min-h-12 cursor-pointer rounded-(--radius-control) border-2 px-3 text-base font-medium transition-colors ${
    active
      ? "border-primary bg-primary-soft text-text"
      : "border-border-control bg-surface text-muted hover:text-text"
  }`;
