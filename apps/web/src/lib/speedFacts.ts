/**
 * Every figure here is sourced, not invented. FD9's numbers are the same
 * real, hash-verified Mac<->iPhone transfer results that used to live on
 * the (now-removed) Performance page. The eagle numbers are real wildlife
 * measurements, not a unit conversion of the FD9 numbers — a data-transfer
 * rate (MiB/s) and a flight speed (mph) are different physical quantities,
 * and treating one as "equal to" the other would be the kind of
 * pseudoscience this project explicitly avoids. These are two real, fast
 * things placed side by side, not a converted equivalence.
 */
export const FD9_SPEED = {
  label: "FD9, verified",
  peak: "19.2 MiB/s",
  peakNote: "peak, 8 independent connections",
  sustained: "1.4–1.5 MiB/s",
  sustainedNote: "sustained average, every lane count tested",
  source: "Real Mac ↔ iPhone transfer, hash-verified end to end, over a self-hosted TURN relay. Direct peer-to-peer could not establish on any of the real networks tested so far."
};

export const EAGLE_SPEED = {
  label: "Golden eagle, verified",
  peak: "~200 mph",
  peakNote: "diving stoop",
  sustained: "30–40 mph",
  sustainedNote: "typical level flight",
  source: "Cornell Lab of Ornithology (Handbook of Bird Biology). The oft-repeated ‘240 mph eagle’ claim is actually about peregrine falcons, not eagles — kept out of this comparison on purpose."
};
