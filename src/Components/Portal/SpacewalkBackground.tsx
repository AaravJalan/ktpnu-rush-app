import { PLANETS } from "@portal/GroupInterviewContent";

const SPOTS = [
  ["6%", "24%"],
  ["80%", "62%"],
  ["12%", "74%"],
];

export default function SpacewalkBackground() {
  return (
    <div className="rush-starfield overflow-hidden bg-black" aria-hidden="true">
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
    </div>
  );
}
