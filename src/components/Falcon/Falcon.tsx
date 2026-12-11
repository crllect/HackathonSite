import type { Component } from "solid-js";

// Wing contour and five feather cuts follow the CRLS mark's folded wing.
// Rotate that profile out from the shoulder for flight, then mirror it.
const WING = "M94 12H44L28 46Q43 33 59 30Q48 49 51 65C54 95 75 126 102 143Q94 138 94 128Z";
const FEATHERS = "M51 65L63 49M56.1 87L67 58M66.2 107L72 67M78.1 122L78 75M90.6 133L85 81";
const WING_POSE = "translate(-12 -18) rotate(35) scale(.9) translate(-94 -12)";
const BODY = "M-16-25C-16-44-10-55 3-55C14-55 25-49 30-42L29-32Q25-37 19-38L12-38C14-26 20-15 20-4C18 20 9 42 0 65C-9 42-18 20-20-4Z";

const Wing: Component<{ silhouette?: boolean }> = (props) => (
  <g data-wing>
    <g transform={WING_POSE}>
      <path d={WING} stroke="#000" stroke-width="3" stroke-linejoin="round" />
      {!props.silhouette && (
        <g fill="none" stroke="#fff">
          <path d={WING} stroke-width="1.5" stroke-linejoin="round" />
          <path d={FEATHERS} stroke-width="1.8" stroke-linecap="round" />
        </g>
      )}
    </g>
  </g>
);

const FalconArt: Component<{ silhouette?: boolean }> = (props) => (
  <g fill="#000">
    <Wing silhouette={props.silhouette} />
    <g transform="scale(-1 1)">
      <Wing silhouette={props.silhouette} />
    </g>
    <path d={BODY} />
    {!props.silhouette && (
      <g fill="#fff">
        {/* Slanted eye and cheek echo the school's falcon profile. */}
        <path d="M-2-48L18-46L9-42L2-43Z" />
        <path d="M12-35Q5-24-9-29C-6-14 2-5 12 0Q18-14 12-35Z" />
      </g>
    )}
  </g>
);

export const Falcon: Component<{ class?: string }> = (props) => (
  <svg class={props.class} viewBox="-100 -70 200 160" aria-hidden="true">
    <FalconArt />
  </svg>
);

export const FalconSilhouette: Component<{ class?: string }> = (props) => (
  <svg class={props.class} viewBox="-100 -70 200 160" aria-hidden="true">
    <FalconArt silhouette />
  </svg>
);
