import { useEffect, useRef, useState } from "react";
import { Astronaut } from "@portal/NetworkingNightBackground";
import { formatDate, useRushConfig } from "@framework/RushConfigContext";

const HOME = { x: 0, y: -11, tilt: 0, dur: 0.35 };
const CUPS = [-9, 9];

function Room() {
  const { dates, contactEmail = "ktpnorthwestern@gmail.com" } = useRushConfig();
  return (
    <>
      <rect width="560" height="250" fill="#30194d" />
      <g fill="#352052">
        <rect y="226" width="560" height="2" />
        <rect y="206" width="560" height="1" />
      </g>
      <g className="hidden xl:block" transform="translate(30 120)">
        <rect x="11" y="-32" width="98" height="60" fill="#4e2a84" />
        <rect x="14" y="-29" width="92" height="54" fill="#160e27" />
        <g fill="#d8c4ff" fontFamily="JetBrains Mono, monospace">
          <text x="60" y="-16" fontSize="5.5" fontWeight="700" fill="#7ee08a" textAnchor="middle">
            ALL TIMES ON {formatDate(dates.coffeeChats).toUpperCase()}
          </text>
          <rect x="22" y="-11" width="76" height="1" fill="#654095" />
          <g fontSize="4.6" textAnchor="start">
            <text x="18" y="0">→ Dress Code: Business Casual</text>
            <text x="18" y="9">→ No laptop required</text>
            <text x="18" y="18">→ Chat with 1-2 brothers</text>
          </g>
        </g>
        <rect x="20" y="104" width="90" height="26" fill="#4e2a84" />
        <rect x="20" y="102" width="90" height="3" fill="#9b84b8" />
        <rect x="32" y="84" width="20" height="18" fill="#654095" />
        <rect x="35" y="88" width="14" height="4" fill="#160e27" />
        <rect x="36" y="89" width="2" height="2" fill="#7ee08a" />
        <rect x="40" y="94" width="4" height="4" fill="#211235" />
        <g fill="#f6f1fc">
          <rect x="64" y="97" width="4" height="5" />
          <rect x="72" y="97" width="4" height="5" />
          <rect x="80" y="97" width="4" height="5" />
        </g>
      </g>
      <g className="hidden xl:block" fill="#d8c4ff" fontFamily="JetBrains Mono, monospace" fontSize="5.5" textAnchor="middle">
        <rect x="448" y="68" width="98" height="54" fill="#4e2a84" />
        <rect x="451" y="71" width="92" height="48" fill="#160e27" />
        <text x="497" y="84" fontWeight="700" fill="#7ee08a">
          HAVE ANY QUESTIONS?
        </text>
        <rect x="459" y="89" width="76" height="1" fill="#654095" />
        <text x="497" y="101">Please reach out to</text>
        <text x="497" y="110">{contactEmail}!</text>
      </g>
      <rect x="456" y="140" width="64" height="56" fill="#4e2a84" />
      <rect x="460" y="144" width="56" height="48" fill="#160e27" />
      <rect x="487" y="144" width="2" height="48" fill="#4e2a84" />
      <g className="rush-room-stars" fill="#d8c4ff">
        <rect x="466" y="152" width="2" height="2" />
        <rect x="478" y="176" width="1" height="1" />
        <rect x="496" y="156" width="1" height="1" />
        <rect x="508" y="180" width="2" height="2" />
        <rect x="472" y="166" width="1" height="1" />
      </g>
      <rect x="498" y="168" width="8" height="8" fill="#654095" />
      <rect y="250" width="560" height="3" fill="#4e2a84" />
      <rect y="253" width="560" height="62" fill="#211235" />
      <g fill="#30194d">
        <rect y="268" width="560" height="1" />
        <rect y="288" width="560" height="1" />
      </g>
      <rect x="439" y="0" width="1" height="192" fill="#654095" />
      <rect x="433" y="192" width="13" height="4" fill="#9b84b8" />
      <polygon points="433,196 446,196 472,254 408,254" fill="#d8c4ff" opacity=".06" />
    </>
  );
}

function Pot() {
  return (
    <>
      <rect x="-5" y="-6" width="1" height="4" fill="#654095" />
      <rect x="-4" y="-6" width="1" height="1" fill="#654095" />
      <rect x="-4" y="-3" width="1" height="1" fill="#654095" />
      <rect x="-3" y="-7" width="6" height="7" fill="#d8c4ff" />
      <rect x="-2" y="-4" width="4" height="3" fill="#6b3f22" />
      <rect x="-2" y="-9" width="4" height="2" fill="#654095" />
      <rect x="3" y="-7" width="2" height="1" fill="#d8c4ff" />
      <rect x="-3" y="0" width="6" height="1" fill="#654095" />
    </>
  );
}

function Cup(props: { x: number; full: boolean; flip: boolean }) {
  return (
    <g transform={`translate(${props.x} -11)`}>
      <rect x={props.flip ? -3 : 2} y="-3" width="1" height="2" fill="#f6f1fc" />
      <rect x="-2" y="-4" width="4" height="4" fill="#f6f1fc" />
      <rect
        x="-2"
        y="-4"
        width="4"
        height="1"
        fill="#6b3f22"
        style={{ opacity: props.full ? 1 : 0, transition: `opacity ${props.full ? 0.6 : 3}s` }}
      />
      {props.full && (
        <g className="rush-steam" fill="#d8c4ff" opacity=".7">
          <rect x="-1" y="-7" width="1" height="1" />
          <rect x="1" y="-9" width="1" height="1" />
        </g>
      )}
    </g>
  );
}

export default function CoffeeChatBackground() {
  const scene = useRef<SVGGElement>(null);
  const timers = useRef<number[]>([]);
  const [pot, setPot] = useState(HOME);
  const [held, setHeld] = useState(false);
  const [pouring, setPouring] = useState<number | null>(null);
  const [full, setFull] = useState([false, false]);

  useEffect(() => () => timers.current.forEach(window.clearTimeout), []);
  const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
  const setCup = (c: number, v: boolean) => setFull((f) => f.map((x, i) => (i === c ? v : x)));

  const pour = (c: number) => {
    setHeld(false);
    setPouring(c);
    setPot({ x: CUPS[c] - 8, y: -17, tilt: 45, dur: 0.15 });
    later(250, () => setCup(c, true));
    later(800, () => {
      setPouring(null);
      setPot(HOME);
    });
    later(6000 + Math.random() * 6000, () => setCup(c, false));
  };

  const move = (e: React.PointerEvent) => {
    if (!held) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(scene.current!.getScreenCTM()!.inverse());
    const c = CUPS.findIndex((x, i) => !full[i] && Math.hypot(p.x - x, p.y + 15) < 6);
    if (c >= 0) pour(c);
    else setPot({ x: p.x, y: p.y + 4, tilt: 0, dur: 0 });
  };

  const drop = () => {
    if (!held) return;
    setHeld(false);
    setPot(HOME);
  };

  return (
    <div className="fixed inset-0 z-0 pointer-events-none bg-[#30194d]">
      <svg viewBox="0 0 560 315" className="absolute bottom-0 h-full w-full xl:max-h-[56.25vw]" preserveAspectRatio="xMidYMax slice" shapeRendering="crispEdges" aria-hidden="true">
        <Room />
        <g transform="translate(486 254) scale(2)">
          <g ref={scene}>
            <g transform="translate(-20 0)">
              <Astronaut />
            </g>
            <g transform="translate(20 0) scale(-1 1)">
              <Astronaut />
            </g>
            <rect x="-16" y="-11" width="32" height="2" fill="#9b84b8" />
            <rect x="-15" y="-9" width="30" height="1" fill="#654095" />
            <rect x="-13" y="-9" width="2" height="9" fill="#654095" />
            <rect x="11" y="-9" width="2" height="9" fill="#654095" />
            {CUPS.map((x, i) => (
              <Cup key={i} x={x} full={full[i]} flip={i === 1} />
            ))}
            {pouring !== null && <rect x={CUPS[pouring]} y="-18" width="1" height="3" fill="#6b3f22" />}
            <g
              style={{
                transform: `translate(${pot.x}px, ${pot.y}px) rotate(${pot.tilt}deg)`,
                transition: `transform ${pot.dur}s ease-out`,
                pointerEvents: pouring === null ? "auto" : "none",
                touchAction: "none",
                cursor: held ? "grabbing" : "grab",
              }}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setHeld(true);
              }}
              onPointerMove={move}
              onPointerUp={drop}
              onPointerCancel={drop}
            >
              <rect x="-6" y="-11" width="12" height="12" fill="transparent" />
              <Pot />
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
}
