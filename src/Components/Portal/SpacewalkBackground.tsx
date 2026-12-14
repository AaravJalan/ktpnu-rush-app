import { useEffect, useRef } from "react";
import { PLANETS } from "@portal/GroupInterviewContent";
import { Astronaut } from "@portal/NetworkingNightBackground";

const SPOTS = [
  ["6%", "24%"],
  ["80%", "62%"],
  ["12%", "74%"],
];
const SIZE = 72;

function Floater() {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const el = ref.current!;
    const box = el.parentElement!;
    const main = box.parentElement!.querySelector<HTMLElement>(".rush-main")!;
    let [x, y, vx, vy, angle, spin] = [box.clientWidth * 0.75, box.clientHeight * 0.3, -0.5, 0.3, 0, 0.3];
    let held = false;
    let last = [0, 0];
    let raf = 0;

    const tick = () => {
      if (!held) {
        const speed = Math.hypot(vx, vy);
        if (speed > 0.6) [vx, vy, spin] = [vx * 0.99, vy * 0.99, spin * 0.99];
        x += vx;
        y += vy;
        angle += spin;
        const [maxX, maxY] = [box.clientWidth - SIZE, box.clientHeight - SIZE];
        if (x < 0 || x > maxX) vx = -vx;
        if (y < main.offsetTop || y > maxY) vy = -vy;
        x = Math.min(Math.max(x, 0), maxX);
        y = Math.min(Math.max(y, main.offsetTop), maxY);
      }
      el.style.transform = `translate(${x}px, ${y}px) rotate(${angle}deg)`;
      raf = requestAnimationFrame(tick);
    };

    el.onpointerdown = (e) => {
      held = true;
      last = [e.clientX, e.clientY];
      el.setPointerCapture(e.pointerId);
    };
    el.onpointermove = (e) => {
      if (!held) return;
      vx = Math.max(-25, Math.min(25, e.clientX - last[0]));
      vy = Math.max(-25, Math.min(25, e.clientY - last[1]));
      x += e.clientX - last[0];
      y += e.clientY - last[1];
      last = [e.clientX, e.clientY];
    };
    el.onpointerup = () => {
      held = false;
      spin = vx * 0.4 || spin;
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <svg
      ref={ref}
      viewBox="-11 -20 22 22"
      width={SIZE}
      height={SIZE}
      shapeRendering="crispEdges"
      className="pointer-events-auto absolute top-0 left-0 cursor-grab touch-none"
    >
      <Astronaut />
    </svg>
  );
}

export default function SpacewalkBackground() {
  return (
    <div className="rush-starfield overflow-hidden bg-[#1b1132]" aria-hidden="true">
      {Array.from({ length: 90 }, (_, i) => (
        <span
          key={i}
          style={{
            left: `${(i * 37 + 7) % 97}%`,
            top: `${(i * 61 + 3) % 93}%`,
            animationDelay: `${-((i * 0.73) % 8)}s`,
          }}
        >
          +
        </span>
      ))}
      {PLANETS.map((planet, i) => (
        <pre
          key={planet.color}
          className="rush-planet absolute text-sm max-lg:hidden"
          style={{ left: SPOTS[i][0], top: SPOTS[i][1], color: planet.color, animationDelay: `${-i * 1.3}s` }}
        >
          {planet.art}
        </pre>
      ))}
      <Floater />
    </div>
  );
}
