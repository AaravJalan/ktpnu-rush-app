import { useEffect, useReducer, useRef } from "react";
import { useRushConfig } from "@framework/RushConfigContext";

type Guest = {
  kind: "astronaut" | "alien";
  x: number;
  y: number;
  dur: number;
  face: 1 | -1;
  walking: boolean;
  say: string;
};

const SPOTS = [
  [150, 268],
  [240, 284],
  [320, 264],
  [410, 280],
];
const [X0, X1, Y0, Y1] = [50, 510, 260, 286];
const LINES = ["hi!", "...", "</>", "haha", "?!", "orz", "i love ktp!", "gm", "o7", "wow"];
const SPEED = 22;

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

const initialGuests = (): Guest[] =>
  Array.from({ length: 8 }, (_, i) => ({
    kind: i % 2 ? "alien" : "astronaut",
    x: X0 + 20 + i * 58,
    y: rand(Y0, Y1),
    dur: 0,
    face: i % 2 ? -1 : 1,
    walking: false,
    say: "",
  }));

export function Astronaut() {
  return (
    <>
      <rect x="-6" y="-13" width="2" height="7" fill="#9b84b8" />
      <rect x="-5" y="-9" width="10" height="4" fill="#f6f1fc" />
      <rect x="-4" y="-10" width="8" height="7" fill="#f6f1fc" />
      <rect x="0" y="-8" width="2" height="2" fill="#654095" />
      <rect x="-4" y="-18" width="8" height="8" fill="#f6f1fc" />
      <rect x="-1" y="-16" width="5" height="4" fill="#4e2a84" />
      <rect x="2" y="-16" width="1" height="1" fill="#d8c4ff" />
      <rect className="rush-leg-l" x="-3" y="-3" width="2" height="3" fill="#d3c6e4" />
      <rect className="rush-leg-r" x="1" y="-3" width="2" height="3" fill="#d3c6e4" />
    </>
  );
}

export function Alien() {
  return (
    <>
      <rect x="-3" y="-20" width="1" height="3" fill="#7ee08a" />
      <rect x="2" y="-20" width="1" height="3" fill="#7ee08a" />
      <rect x="-4" y="-22" width="2" height="2" fill="#c8ff9e" />
      <rect x="2" y="-22" width="2" height="2" fill="#c8ff9e" />
      <rect x="-4" y="-17" width="8" height="7" fill="#7ee08a" />
      <rect x="-1" y="-15" width="2" height="2" fill="#160e27" />
      <rect x="2" y="-15" width="2" height="2" fill="#160e27" />
      <rect x="-4" y="-9" width="8" height="4" fill="#7ee08a" />
      <rect x="-3" y="-10" width="6" height="7" fill="#654095" />
      <rect x="-1" y="-10" width="2" height="1" fill="#d8c4ff" />
      <rect className="rush-leg-l" x="-3" y="-3" width="2" height="3" fill="#4fb860" />
      <rect className="rush-leg-r" x="1" y="-3" width="2" height="3" fill="#4fb860" />
    </>
  );
}

const BULB_COLORS = ["#ff8fab", "#7ee08a", "#ffd36e", "#d8c4ff"];
const SWAGS = [[404, 472, 100], [472, 540, 100]];
const BULBS = SWAGS.flatMap(([x0, x1, y]) =>
  [1, 2, 3, 4, 5].map((k) => {
    const t = k / 6;
    return [Math.round(x0 + t * (x1 - x0)), Math.round(y + 64 * t * (1 - t) * 0.5)];
  })
);

function Lights() {
  return (
    <>
      <path
        d={SWAGS.map(([x0, x1, y]) => `M${x0} ${y}Q${(x0 + x1) / 2} ${y + 32} ${x1} ${y}`).join("")}
        fill="none"
        stroke="#211235"
        strokeWidth="1"
        shapeRendering="auto"
      />
      {BULBS.map(([x, y], i) => (
        <g
          key={i}
          className="rush-bulb"
          fill={BULB_COLORS[i % 4]}
          style={{ animationDelay: `${-(i % 3) * 0.6}s`, filter: `drop-shadow(0 0 2px ${BULB_COLORS[i % 4]})` }}
        >
          <rect x={x - 1} y={y} width="3" height="5" />
          <rect x={x} y={y - 1} width="1" height="1" fill="#211235" />
        </g>
      ))}
    </>
  );
}

function PlanetSign() {
  return (
    <g>
      <rect x="472" y="118" width="54" height="40" fill="#654095" />
      <rect x="475" y="121" width="48" height="34" fill="#160e27" />
      <g fill="#d8c4ff">
        <rect x="479" y="125" width="1" height="1" />
        <rect x="517" y="128" width="1" height="1" />
        <rect x="485" y="149" width="1" height="1" />
        <rect x="514" y="146" width="2" height="2" />
      </g>
      <g className="rush-planet">
        <rect x="493" y="130" width="12" height="16" fill="#b695e3" />
        <rect x="491" y="132" width="16" height="12" fill="#b695e3" />
        <rect x="495" y="132" width="4" height="3" fill="#d8c4ff" />
        <rect x="501" y="139" width="6" height="5" fill="#9b84b8" />
        <rect x="483" y="138" width="32" height="2" fill="#7ee08a" />
        <rect x="481" y="137" width="3" height="2" fill="#7ee08a" />
        <rect x="514" y="139" width="3" height="2" fill="#7ee08a" />
      </g>
    </g>
  );
}

function Clock() {
  return (
    <g fill="#211235">
      <rect x="442" y="150" width="16" height="16" />
      <rect x="444" y="152" width="12" height="12" fill="#d8c4ff" />
      <rect x="449" y="153" width="2" height="6" />
      <rect x="447" y="159" width="2" height="2" />
      <rect x="446" y="161" width="2" height="2" />
    </g>
  );
}

function Room() {
  const { rooms } = useRushConfig();
  return (
    <>
      <rect width="560" height="250" fill="#30194d" />
      <g fill="#352052">
        <rect y="226" width="560" height="2" />
        <rect y="206" width="560" height="1" />
      </g>
      <g transform="translate(80 72)">
        <g transform="translate(-80 -72)">
          <rect x="50" y="84" width="88" height="122" fill="#4e2a84" />
          <rect x="54" y="88" width="80" height="114" fill="#160e27" />
          <rect x="93" y="88" width="2" height="114" fill="#4e2a84" />
          <rect x="54" y="144" width="80" height="2" fill="#4e2a84" />
          <rect x="46" y="206" width="96" height="4" fill="#654095" />
          <g className="rush-room-stars" fill="#d8c4ff">
            <rect x="59" y="93" width="2" height="2" />
            <rect x="86" y="130" width="1" height="1" />
            <rect x="62" y="136" width="1" height="1" />
            <rect x="100" y="96" width="1" height="1" />
            <rect x="126" y="122" width="2" height="2" />
            <rect x="60" y="190" width="1" height="1" />
            <rect x="84" y="160" width="2" height="2" />
            <rect x="128" y="196" width="1" height="1" />
            <rect x="104" y="186" width="1" height="1" />
          </g>
          <g fill="#7ee08a">
            <rect x="67" y="102" width="10" height="16" />
            <rect x="64" y="105" width="16" height="10" />
            <rect x="69" y="105" width="4" height="3" fill="#c8ff9e" />
            <rect x="74" y="112" width="6" height="3" fill="#4fb860" />
            <rect x="71" y="115" width="6" height="3" fill="#4fb860" />
          </g>
          <g fill="#ff8fab">
            <rect x="112" y="108" width="8" height="8" />
            <rect x="111" y="109" width="10" height="6" />
            <rect x="116" y="111" width="2" height="2" fill="#c96b85" />
          </g>
          <g fill="#b695e3">
            <rect x="106" y="164" width="10" height="14" />
            <rect x="104" y="166" width="14" height="10" />
            <rect x="108" y="166" width="3" height="3" fill="#d8c4ff" />
            <rect x="98" y="170" width="26" height="2" fill="#ff8fab" />
          </g>
          <g fill="#d8c4ff">
            <rect x="68" y="172" width="5" height="5" />
            <rect x="69" y="173" width="2" height="2" fill="#9b84b8" />
          </g>
        </g>
        <g className="rush-wb">
          <rect x="144" y="50" width="112" height="62" fill="#654095" />
          <rect x="147" y="53" width="106" height="56" fill="#b695e3" />
          <rect x="160" y="112" width="80" height="2" fill="#654095" />
          <rect x="214" y="110" width="8" height="2" fill="#4e2a84" />
          <rect x="226" y="110" width="8" height="2" fill="#7ee08a" />
          <rect x="151" y="55" width="2" height="2" fill="#ff8fab" />
          <rect x="155" y="55" width="2" height="2" fill="#ffd36e" />
          <rect x="159" y="55" width="2" height="2" fill="#7ee08a" />
          <rect x="147" y="59" width="106" height="1" fill="#654095" opacity="0.45" />
          <g fill="#211235" fontFamily="JetBrains Mono, monospace">
            <text x="164" y="57.2" fill="#30194d" fontSize="3.1" fontWeight="600">invite.log</text>
            <text x="150.5" y="64" fontSize="2.5" fill="#4e2a84" opacity="0.9">
              <tspan fill="#1b6b33" fontWeight="700">$</tspan> check-status
            </text>
            <text x="150.5" y="69.3" fontSize="3.6" fontWeight="700">
              Congrats, you&apos;re invited to Networking Night!
            </text>
            <text x="150.5" y="76" fontSize="2.5" fill="#4e2a84" opacity="0.9">
              <tspan fill="#1b6b33" fontWeight="700">$</tspan> cat event_details.txt
            </text>
            <text x="150.5" y="81.3" fontSize="3.9" fontWeight="600" fill="#211235">
              LOCATION<tspan x="176">{rooms?.networkingNight || "Tech L211"}</tspan>
            </text>
            <text x="150.5" y="86.7" fontSize="3.9" fontWeight="600" fill="#211235">
              TIME<tspan x="176">7:00 PM</tspan>
            </text>
            <text x="150.5" y="92.1" fontSize="3.9" fontWeight="600" fill="#211235">
              DRESS<tspan x="176">Business Casual</tspan>
            </text>
            <text x="150.5" y="98.8" fontSize="2.5" fill="#4e2a84" opacity="0.9">
              <tspan fill="#1b6b33" fontWeight="700">$</tspan> ./requirements.sh
            </text>
            <text x="150.5" y="104.2" fontSize="3.9" fontWeight="600">
              → No laptop required
            </text>
          </g>
        </g>
      </g>
      <Lights />
      <Clock />
      <PlanetSign />
      <g transform="translate(80 120)">
        <rect x="356" y="80" width="28" height="50" fill="#211235" />
        <rect x="378" y="104" width="2" height="2" fill="#d8c4ff" />
        <rect x="282" y="114" width="48" height="4" fill="#9b84b8" />
        <rect x="286" y="118" width="3" height="16" fill="#654095" />
        <rect x="323" y="118" width="3" height="16" fill="#654095" />
        <g fill="#f6f1fc">
          <rect x="290" y="109" width="4" height="5" />
          <rect x="298" y="109" width="4" height="5" />
          <rect x="318" y="109" width="4" height="5" />
        </g>
        <rect x="306" y="110" width="9" height="4" fill="#d8c4ff" />
      </g>
      <rect y="250" width="560" height="3" fill="#4e2a84" />
      <rect y="253" width="560" height="62" fill="#211235" />
      <g fill="#30194d">
        <rect y="268" width="560" height="1" />
        <rect y="288" width="560" height="1" />
      </g>
    </>
  );
}

export default function NetworkingNightBackground() {
  const guests = useRef(initialGuests());
  const [, render] = useReducer((n: number) => n + 1, 0);
  const svg = useRef<SVGSVGElement>(null);
  const held = useRef<number | null>(null);

  const toSvg = (e: React.PointerEvent) =>
    new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse());

  const drag = (e: React.PointerEvent, i: number) => {
    if (held.current !== i) return;
    const p = toSvg(e);
    Object.assign(guests.current[i], { x: p.x, y: p.y + 10, dur: 0 });
    render();
  };

  const drop = (i: number) => {
    const g = guests.current[i];
    const y = Math.min(Math.max(g.y, Y0), Y1);
    Object.assign(g, { x: Math.min(Math.max(g.x, X0), X1), y, dur: Math.max(y - g.y, 0) / 150 });
    held.current = null;
    render();
  };

  useEffect(() => {
    const timers: number[] = [];
    const later = (s: number, fn: () => void) => timers.push(window.setTimeout(fn, s * 1000));
    const busy = new Set<number>();
    const usedSpots = new Set<number>();

    const move = (i: number, x: number, y: number) => {
      const g = guests.current[i];
      g.dur = Math.hypot(x - g.x, y - g.y) / SPEED;
      g.face = x < g.x ? -1 : 1;
      Object.assign(g, { x, y, walking: true, say: "" });
      later(g.dur, () => {
        g.walking = false;
        render();
      });
      return g.dur;
    };

    const meet = (a: number, b: number, s: number) => {
      busy.add(a).add(b);
      usedSpots.add(s);
      const [sx, sy] = SPOTS[s];
      const t = Math.max(move(a, sx - 8, sy), move(b, sx + 8, sy));
      later(t, () => {
        Object.assign(guests.current[a], { face: 1, say: pick(LINES) });
        Object.assign(guests.current[b], { face: -1, say: pick(LINES) });
        render();
      });
      later(t + rand(4, 7), () => {
        guests.current[a].say = guests.current[b].say = "";
        busy.delete(a);
        busy.delete(b);
        usedSpots.delete(s);
        render();
      });
    };

    const wander = (i: number) => {
      busy.add(i);
      later(move(i, rand(X0, X1), rand(Y0, Y1)) + rand(0.5, 2), () => busy.delete(i));
    };

    const tick = () => {
      const free = guests.current.map((_, i) => i).filter((i) => !busy.has(i) && i !== held.current).sort(() => Math.random() - 0.5);
      const spot = SPOTS.findIndex((_, s) => !usedSpots.has(s));
      if (free.length >= 2 && spot >= 0 && Math.random() < 0.7) meet(free[0], free[1], spot);
      else if (free.length) wander(free[0]);
      render();
    };

    tick();
    const id = window.setInterval(tick, 1200);
    return () => {
      window.clearInterval(id);
      timers.forEach(window.clearTimeout);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-0 pointer-events-none bg-[#211235]">
      <svg ref={svg} viewBox="0 0 560 315" className="block h-full w-full" preserveAspectRatio="xMidYMax slice" shapeRendering="crispEdges" aria-hidden="true">
        <Room />
        {guests.current.map((g, i) => (
          <g
            key={i}
            className={`rush-guest${g.walking || held.current === i ? " rush-guest--walking" : ""}`}
            style={{
              transform: `translate(${g.x}px, ${g.y}px)`,
              transition: `transform ${g.dur}s linear`,
              pointerEvents: "auto",
              touchAction: "none",
              cursor: held.current === i ? "grabbing" : "grab",
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              held.current = i;
              guests.current[i].say = "";
              drag(e, i);
            }}
            onPointerMove={(e) => drag(e, i)}
            onPointerUp={() => drop(i)}
            onPointerCancel={() => drop(i)}
          >
            <rect x="-5" y="0" width="10" height="1" fill="#000" opacity=".35" />
            <g className="rush-guest-body">
              <g transform={g.face === -1 ? "scale(-1 1)" : undefined}>
                {g.kind === "astronaut" ? <Astronaut /> : <Alien />}
              </g>
            </g>
            {g.say && held.current !== i && (
              <g className="rush-bubble" style={{ animationDelay: g.face === 1 ? "0s" : "-1.3s" }}>
                <rect x={-(g.say.length * 2.2 + 3)} y="-34" width={g.say.length * 4.4 + 6} height="9" fill="#f6f1fc" />
                <rect x={g.face === 1 ? 0 : -2} y="-25" width="2" height="2" fill="#f6f1fc" />
                <text y="-27.5" textAnchor="middle" fill="#211235" fontFamily="JetBrains Mono, monospace" fontSize="6">
                  {g.say}
                </text>
              </g>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

