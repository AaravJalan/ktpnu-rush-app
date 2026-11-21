import { useEffect, useState } from "react";

const STAR_CHARS = ["+", "·", "*", ".", "1", "0", "✦", "+", ".", "0", "1"];

function formatHexTime(date: Date) {
  const h = date.getHours().toString(16).padStart(2, "0");
  const m = date.getMinutes().toString(16).padStart(2, "0");
  const s = date.getSeconds().toString(16).padStart(2, "0");
  const unix = Math.floor(date.getTime() / 1000).toString(16);
  return { clock: `0x${h}${m}${s}`, unix: `0x${unix}` };
}

export default function SpaceshipBackground({
  variant = "panel",
  showShip = true,
}: {
  variant?: "panel" | "page";
  showShip?: boolean;
}) {
  const [hex, setHex] = useState(() => formatHexTime(new Date()));

  useEffect(() => {
    const id = window.setInterval(() => setHex(formatHexTime(new Date())), 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className={`rush-spaceship rush-spaceship--${variant}`} aria-hidden="true">
      <div className="rush-starfield">
        {Array.from({ length: variant === "page" ? 120 : 90 }, (_, i) => (
          <span
            key={i}
            style={{
              left: `${(i * 37 + 7) % 97}%`,
              top: `${(i * 61 + 3) % 93}%`,
              animationDelay: `${-((i * 0.73) % 8)}s`,
              animationDuration: `${3.5 + (i % 6) * 0.7}s`,
            }}
          >
            {STAR_CHARS[i % STAR_CHARS.length]}
          </span>
        ))}
        <i className="rush-comet rush-comet--one">· . + *</i>
        <i className="rush-comet rush-comet--two">· . + *</i>
        <i className="rush-comet rush-comet--three">* + . ·</i>
        <i className="rush-signal">(( + ))</i>
        <i className="rush-signal rush-signal--two">[ · * · ]</i>
        <span className="rush-hex-time rush-hex-time--clock">{hex.clock}</span>
        <span className="rush-hex-time rush-hex-time--unix">{hex.unix}</span>
        <span className="rush-hex-time rush-hex-time--bin">
          {Number.parseInt(hex.clock.slice(2), 16).toString(2).padStart(24, "0")}
        </span>
      </div>
      {showShip && (
        <svg
          className="rush-spaceship-art"
          viewBox="0 0 360 180"
          focusable="false"
          shapeRendering="crispEdges"
        >
          <g fill="#836eaa" opacity=".2">
            <rect x="24" y="28" width="4" height="4" />
            <rect x="300" y="40" width="4" height="4" />
            <rect x="80" y="120" width="2" height="2" />
            <rect x="260" y="130" width="2" height="2" />
          </g>
          <g fill="#a18aba" opacity=".4">
            <rect x="36" y="148" width="14" height="2" />
            <rect x="70" y="156" width="20" height="2" />
            <rect x="200" y="150" width="24" height="2" />
            <rect x="260" y="160" width="16" height="2" />
            <rect x="120" y="164" width="10" height="2" />
          </g>
          <g className="rush-ship">
            <path fill="#160e27" d="M58 90h190v22H58zM78 72h150v18H78zM108 56h90v16H108zM128 44h50v12h-50z" />
            <path fill="#4e2a84" d="M68 94h170v14H68zM88 76h130v14H88zM116 58h74v12h-74zM134 46h38v10h-38z" />
            <path fill="#d8c4ff" d="M126 62h18v6h-18zM152 62h18v6h-18zM178 62h18v6h-18z" />
            <path fill="#654095" d="M238 98h36v10h-36zM262 88h30v10h-30z" />
            <path fill="#cab0f3" d="M284 90h10v6h-10z" />
            <path fill="#7955a3" d="M48 98h20v10H48z" />
            <path className="rush-ship-flame" fill="#d8c4ff" d="M32 100h16v6H32zM20 100h12v6H20zM12 101h8v4h-8z" />
            <path fill="#30194d" d="M140 114h60v8h-60z" />
            <path fill="#352052" d="M150 122h40v4h-40z" />
          </g>
          <text
            x="180"
            y="172"
            textAnchor="middle"
            fill="#d3c6e4"
            fontFamily="JetBrains Mono, monospace"
            fontSize="11"
          >
            KTP // WINTER RUSH 2027
          </text>
        </svg>
      )}
    </div>
  );
}
