import type { Component } from "solid-js";

const WING = "M-14-4C-40-14-74-8-92 10C-70 16-40 18-14 14Z";

const PlaceholderWing = () => (
  <g data-wing>
    <path d={WING} fill="#dfe6f2" stroke="var(--ink)" stroke-width="3" stroke-dasharray="7 5" stroke-linejoin="round" />
  </g>
);

export const Falcon: Component<{ class?: string }> = (props) => (
  <svg class={props.class} viewBox="-100 -70 200 160" aria-hidden="true">
    <PlaceholderWing />
    <g transform="scale(-1 1)">
      <PlaceholderWing />
    </g>
    <circle r="30" fill="#f4f6fb" stroke="var(--ink)" stroke-width="3" stroke-dasharray="8 6" />
    <path d="M0-58L13-34H-13Z" fill="var(--red)" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round" />
    <path d="M-12-6H12M0-18V6" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" opacity="0.35" />
  </svg>
);

export const FalconSilhouette: Component<{ class?: string }> = (props) => (
  <svg class={props.class} viewBox="-100 -70 200 160" aria-hidden="true">
    <g fill="#13304f">
      <g data-wing>
        <path d={WING} />
      </g>
      <g transform="scale(-1 1)">
        <g data-wing>
          <path d={WING} />
        </g>
      </g>
      <circle r="30" />
    </g>
  </svg>
);
