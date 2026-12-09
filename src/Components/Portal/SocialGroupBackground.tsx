import type { ReactNode } from "react";
import { Alien, Astronaut } from "@portal/NetworkingNightBackground";

function Half(props: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 280 315" className="block h-full w-1/2" preserveAspectRatio="xMidYMax slice" shapeRendering="crispEdges" aria-hidden="true">
      <rect width="280" height="250" fill="#30194d" />
      <g fill="#352052">
        <rect y="226" width="280" height="2" />
        <rect y="206" width="280" height="1" />
      </g>
      <rect y="250" width="280" height="3" fill="#4e2a84" />
      <rect y="253" width="280" height="62" fill="#211235" />
      <g fill="#30194d">
        <rect y="268" width="280" height="1" />
        <rect y="288" width="280" height="1" />
      </g>
      {props.children}
    </svg>
  );
}

export function PingPong() {
  return (
    <>
      <g transform="translate(-27 0)">
        <Astronaut />
        <rect x="5" y="-15" width="3" height="4" fill="#ff8fab" />
      </g>
      <g transform="translate(27 0) scale(-1 1)">
        <Alien />
        <rect x="5" y="-15" width="3" height="4" fill="#ff8fab" />
      </g>
      <rect x="-20" y="-10" width="40" height="3" fill="#4e2a84" />
      <rect x="-20" y="-10" width="40" height="1" fill="#9b84b8" />
      <rect x="-1" y="-14" width="2" height="4" fill="#f6f1fc" opacity=".8" />
      <rect x="-18" y="-7" width="2" height="7" fill="#654095" />
      <rect x="16" y="-7" width="2" height="7" fill="#654095" />
      <rect className="rush-pong" width="2" height="2" fill="#f6f1fc" />
    </>
  );
}

export function Couch() {
  return (
    <>
      <rect x="-20" y="-17" width="40" height="10" fill="#654095" />
      <g transform="translate(-9 -2)">
        <Astronaut />
      </g>
      <g transform="translate(9 -2) scale(-1 1)">
        <Alien />
      </g>
      <rect x="-22" y="-7" width="44" height="7" fill="#4e2a84" />
      <rect x="-22" y="-7" width="44" height="1" fill="#9b84b8" />
      <rect x="-25" y="-12" width="4" height="12" fill="#654095" />
      <rect x="21" y="-12" width="4" height="12" fill="#654095" />
    </>
  );
}

export function Vignette(props: { children: ReactNode }) {
  return (
    <svg viewBox="-40 -40 80 44" className="h-32 w-full md:hidden" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="-200" y="0" width="400" height="4" fill="#4e2a84" />
      {props.children}
    </svg>
  );
}

export default function SocialGroupBackground() {
  return (
    <div className="fixed inset-0 z-0 pointer-events-none flex bg-[#211235]">
      <Half>
        <rect x="30" y="236" width="12" height="14" fill="#654095" />
        <g fill="#4fb860">
          <rect x="32" y="222" width="3" height="14" />
          <rect x="36" y="216" width="3" height="20" />
          <rect x="26" y="226" width="6" height="3" />
          <rect x="39" y="220" width="6" height="3" />
        </g>
        <g className="max-md:hidden" transform="translate(140 252) scale(2.2)">
          <PingPong />
        </g>
      </Half>
      <Half>
        <rect x="226" y="212" width="22" height="38" fill="#4e2a84" />
        <rect x="224" y="206" width="26" height="8" fill="#654095" />
        <rect x="230" y="216" width="14" height="10" fill="#160e27" />
        <rect className="rush-room-stars" x="233" y="219" width="4" height="4" fill="#7ee08a" />
        <rect x="238" y="222" width="3" height="2" fill="#d8c4ff" />
        <rect x="229" y="230" width="16" height="3" fill="#9b84b8" />
        <g className="max-md:hidden" transform="translate(130 252) scale(2.2)">
          <Couch />
        </g>
      </Half>
    </div>
  );
}
