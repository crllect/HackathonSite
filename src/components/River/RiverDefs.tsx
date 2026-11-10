import type { Component } from "solid-js";

export const RiverDefs: Component<{ water: string; height: number }> = (props) => (
  <defs>
    <linearGradient id="water-gradient" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={props.height}>
      <stop offset="0" stop-color="var(--water-top)" />
      <stop offset="0.55" stop-color="#5fb4e6" />
      <stop offset="1" stop-color="var(--water-deep)" />
    </linearGradient>

    <pattern id="grass-pattern" width="64" height="58" patternUnits="userSpaceOnUse">
      <path d="M8 14l3-6 3 6M38 40l3-6 3 6M52 12l2-5 2 5" fill="none" stroke="var(--land-deep)" stroke-width="2" stroke-linecap="round" />
      <circle cx="24" cy="30" r="1.6" fill="#fff6c9" />
      <circle cx="58" cy="50" r="1.4" fill="#ffd0e0" />
    </pattern>

    <clipPath id="water-clip">
      <path d={props.water} />
    </clipPath>

    <g id="wave">
      <path d="M-12 0q6-6 12 0t12 0" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity="0.55" vector-effect="non-scaling-stroke" />
    </g>
  </defs>
);
