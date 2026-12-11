/** Arte do projeto linktree: SVGs originais, compartilhados pelo editor e pelo HTML publicado. */
const R = "var(--uv-red)",
  D = "var(--uv-red-dim)",
  F = "var(--uv-red-faint)";
export function OptionFrame() {
  const R = "var(--uv-red)";
  const D = "var(--uv-red-dim)";
  const F = "var(--uv-red-faint)";

  const corner = (t: string) => (
    <g
      fill="none"
      key={t}
      strokeLinecap="round"
      strokeLinejoin="round"
      transform={t}
    >
      <path
        d="M6,34 L34,6"
        stroke={R}
        strokeWidth="1.4"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d="M15,60 L15,24 L24,15 L60,15"
        stroke={D}
        strokeWidth="1.2"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d="M15,78 L15,70 M78,15 L70,15"
        stroke={D}
        strokeWidth="1.2"
        vectorEffect="non-scaling-stroke"
      />
      <rect
        fill="#0d0809"
        height="6.6"
        stroke={R}
        strokeWidth="1.2"
        transform="rotate(45 20 20)"
        vectorEffect="non-scaling-stroke"
        width="6.6"
        x="16.7"
        y="16.7"
      />
    </g>
  );

  return (
    <svg
      aria-hidden="true"
      className="uv-option-frame"
      preserveAspectRatio="none"
      viewBox="0 0 300 392"
    >
      <rect fill="#0c0809" height="380" rx="15" width="288" x="6" y="6" />
      <rect
        fill="none"
        height="380"
        rx="15"
        stroke={R}
        strokeWidth="1.6"
        vectorEffect="non-scaling-stroke"
        width="288"
        x="6"
        y="6"
      />
      <rect
        fill="none"
        height="370"
        rx="11"
        stroke={D}
        strokeWidth="1.1"
        vectorEffect="non-scaling-stroke"
        width="278"
        x="11"
        y="11"
      />
      <path
        d="M58,78 Q150,40 242,78"
        fill="none"
        stroke={F}
        strokeWidth="1.1"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d="M70,92 Q150,58 230,92"
        fill="none"
        stroke={F}
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d="M11,196 l9,-9 9,9 -9,9 z"
        fill="#0d0809"
        stroke={D}
        strokeWidth="1.1"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d="M289,196 l-9,-9 -9,9 9,9 z"
        fill="#0d0809"
        stroke={D}
        strokeWidth="1.1"
        vectorEffect="non-scaling-stroke"
      />
      {corner("translate(0,0)")}
      {corner("translate(300,0) scale(-1,1)")}
      {corner("translate(0,392) scale(1,-1)")}
      {corner("translate(300,392) scale(-1,-1)")}
    </svg>
  );
}

export function PageFrame() {
  const corner = (t: string) => (
    <g
      fill="none"
      key={t}
      strokeLinecap="round"
      strokeLinejoin="round"
      transform={t}
    >
      <path
        d="M6,34 L34,6"
        stroke={R}
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d="M16,62 L16,26 L26,16 L62,16"
        stroke={D}
        strokeWidth="1.2"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d="M16,82 L16,72 M82,16 L72,16"
        stroke={D}
        strokeWidth="1.2"
        vectorEffect="non-scaling-stroke"
      />
      <rect
        fill="#0d0809"
        height="6.6"
        stroke={R}
        strokeWidth="1.2"
        transform="rotate(45 21 21)"
        vectorEffect="non-scaling-stroke"
        width="6.6"
        x="17.7"
        y="17.7"
      />
    </g>
  );
  return (
    <svg
      aria-hidden="true"
      className="uv-frame"
      preserveAspectRatio="none"
      viewBox="0 0 414 826"
    >
      <rect
        fill="none"
        height="800"
        rx="24"
        stroke={R}
        strokeWidth="1.7"
        vectorEffect="non-scaling-stroke"
        width="388"
        x="13"
        y="13"
      />
      <rect
        fill="none"
        height="790"
        rx="20"
        stroke={D}
        strokeWidth="1.1"
        vectorEffect="non-scaling-stroke"
        width="378"
        x="18"
        y="18"
      />
      <path
        d="M70,84 Q207,52 344,84"
        fill="none"
        stroke={F}
        strokeWidth="1.1"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d="M40,150 L40,96 L94,96"
        fill="none"
        stroke={F}
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d="M374,150 L374,96 L320,96"
        fill="none"
        stroke={F}
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      {corner("translate(7,7)")}
      {corner("translate(407,7) scale(-1,1)")}
      {corner("translate(7,819) scale(1,-1)")}
      {corner("translate(407,819) scale(-1,-1)")}
    </svg>
  );
}

export function HexBadge() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height="60"
      style={{ flexShrink: 0 }}
      viewBox="0 0 54 60"
      width="54"
    >
      <path
        d="M27,3 L49,15.5 L49,44.5 L27,57 L5,44.5 L5,15.5 Z"
        stroke={R}
        strokeWidth="1.6"
      />
      <path
        d="M27,9 L44,18.7 L44,41.3 L27,51 L10,41.3 L10,18.7 Z"
        stroke={D}
        strokeWidth="1"
      />
      <circle cx="27" cy="25" r="6" stroke={R} strokeWidth="1.6" />
      <path
        d="M19,44 C19,35 35,35 35,44"
        stroke={R}
        strokeLinecap="round"
        strokeWidth="1.6"
      />
    </svg>
  );
}

export function FanCard({ numeral }: { numeral: string }) {
  const stroke = "currentColor",
    glow = "var(--uv-card-glow)",
    cx = 50,
    cy = 74;
  return (
    <>
      <span className="uv-card-bloom" />
      <span className="uv-card-dome" />
      <span className="uv-card-vig" />
      <span className="uv-card-border a" />
      <span className="uv-card-border b" />
      {["tl", "tr", "bl", "br"].map(pos => (
        <i className={`uv-card-tick ${pos}`} key={pos} />
      ))}
      <span className="uv-card-num">
        <b>{numeral}</b>
      </span>
      <svg
        aria-hidden="true"
        height="100%"
        preserveAspectRatio="xMidYMid meet"
        viewBox="0 0 100 150"
        width="100%"
      >
        {/* Top dome arc behind the numeral */}
        <path
          d="M 10,42 A 46,46 0 0 1 90,42"
          fill="none"
          opacity="0.85"
          stroke={stroke}
          strokeWidth="0.5"
        />
        <path
          d="M 14,42 A 42,42 0 0 1 86,42"
          fill="none"
          opacity="0.4"
          stroke={stroke}
          strokeWidth="0.3"
        />

        {/* Vertical connector from the title notch with a small triangle */}
        <line
          stroke={stroke}
          strokeWidth="0.5"
          x1={cx}
          x2={cx}
          y1="11"
          y2="40"
        />
        <polygon fill={stroke} opacity="0.8" points="50,40 47,35 53,35" />

        {/* Ruler / comb bracket bar */}
        <line
          stroke={stroke}
          strokeWidth="0.6"
          x1="18"
          x2="82"
          y1="42"
          y2="42"
        />
        <line
          stroke={stroke}
          strokeWidth="0.5"
          x1="18"
          x2="18"
          y1="42"
          y2="48"
        />
        <line
          stroke={stroke}
          strokeWidth="0.5"
          x1="82"
          x2="82"
          y1="42"
          y2="48"
        />
        {Array.from({ length: 21 }).map((_, i) => {
          const x = 20 + i * 3;
          return (
            <line
              key={`tick-${i}`}
              opacity={i % 5 === 0 ? 0.7 : 0.45}
              stroke={stroke}
              strokeWidth="0.25"
              x1={x}
              x2={x}
              y1="42"
              y2={i % 5 === 0 ? 46.5 : 44.5}
            />
          );
        })}

        {/* Side technical panels */}
        {[true, false].map(isLeft => {
          const ox = isLeft ? 6 : 94;
          const dir = isLeft ? 1 : -1;
          return (
            <g key={isLeft ? "left" : "right"} opacity="0.7">
              <line
                stroke={stroke}
                strokeWidth="0.4"
                x1={ox}
                x2={ox}
                y1="40"
                y2="128"
              />
              <line
                opacity="0.5"
                stroke={stroke}
                strokeWidth="0.25"
                x1={ox + dir * 2.5}
                x2={ox + dir * 2.5}
                y1="46"
                y2="122"
              />
              {Array.from({ length: 6 }).map((_, i) => (
                <line
                  key={`pside-${i}`}
                  opacity="0.5"
                  stroke={stroke}
                  strokeWidth="0.25"
                  x1={ox}
                  x2={ox + dir * 4}
                  y1={56 + i * 12}
                  y2={56 + i * 12}
                />
              ))}
              <rect
                fill="none"
                height="6"
                opacity="0.6"
                stroke={stroke}
                strokeWidth="0.3"
                width="6"
                x={isLeft ? ox : ox - 6}
                y="116"
              />
            </g>
          );
        })}

        {/* Globe — outer circle */}
        <circle
          cx={cx}
          cy={cy}
          fill="none"
          r="18"
          stroke={stroke}
          strokeWidth="0.7"
        />
        <circle
          cx={cx}
          cy={cy}
          fill="none"
          opacity="0.3"
          r="18"
          stroke={stroke}
          strokeWidth="0.3"
        />

        {/* Globe — equator and prime meridian */}
        <line
          opacity="0.8"
          stroke={stroke}
          strokeWidth="0.5"
          x1={cx - 18}
          x2={cx + 18}
          y1={cy}
          y2={cy}
        />
        <line
          opacity="0.8"
          stroke={stroke}
          strokeWidth="0.5"
          x1={cx}
          x2={cx}
          y1={cy - 18}
          y2={cy + 18}
        />

        {/* Globe — latitude lines */}
        {[-10, -6, 6, 10].map((offset, i) => {
          const r = Math.sqrt(18 * 18 - offset * offset);
          return (
            <line
              key={`lat-${i}`}
              opacity="0.5"
              stroke={stroke}
              strokeWidth="0.35"
              x1={cx - r}
              x2={cx + r}
              y1={cy + offset}
              y2={cy + offset}
            />
          );
        })}

        {/* Globe — longitude curves */}
        <path
          d={`M ${cx},${cy - 18} Q ${cx + 10},${cy} ${cx},${cy + 18}`}
          fill="none"
          opacity="0.55"
          stroke={stroke}
          strokeWidth="0.4"
        />
        <path
          d={`M ${cx},${cy - 18} Q ${cx - 10},${cy} ${cx},${cy + 18}`}
          fill="none"
          opacity="0.55"
          stroke={stroke}
          strokeWidth="0.4"
        />
        <path
          d={`M ${cx},${cy - 18} Q ${cx + 18},${cy} ${cx},${cy + 18}`}
          fill="none"
          opacity="0.3"
          stroke={stroke}
          strokeWidth="0.3"
        />
        <path
          d={`M ${cx},${cy - 18} Q ${cx - 18},${cy} ${cx},${cy + 18}`}
          fill="none"
          opacity="0.3"
          stroke={stroke}
          strokeWidth="0.3"
        />

        {/* Globe — bright core with glow */}
        <circle
          cx={cx}
          cy={cy}
          fill={glow}
          opacity="0.95"
          r="2.4"
          style={{ filter: "drop-shadow(0 0 4px var(--uv-card-glow))" }}
        />

        {/* Lower fading bars */}
        <line
          opacity="0.6"
          stroke={stroke}
          strokeWidth="0.4"
          x1="14"
          x2="86"
          y1="118"
          y2="118"
        />
        <line
          opacity="0.4"
          stroke={stroke}
          strokeWidth="0.3"
          x1="20"
          x2="80"
          y1="123"
          y2="123"
        />
        <line
          opacity="0.25"
          stroke={stroke}
          strokeWidth="0.25"
          x1="26"
          x2="74"
          y1="128"
          y2="128"
        />
        <line
          opacity="0.15"
          stroke={stroke}
          strokeWidth="0.2"
          x1="32"
          x2="68"
          y1="133"
          y2="133"
        />
      </svg>
    </>
  );
}

export const FanGeometry = () => (
  <svg
    aria-hidden="true"
    className="uv-geometry"
    fill="none"
    preserveAspectRatio="none"
    viewBox="0 0 380 800"
  >
    <path
      d="M 50 0 L 50 800"
      opacity="0.6"
      strokeWidth="0.75"
      vectorEffect="non-scaling-stroke"
    />
    <path
      d="M 24 0 L 50 30"
      opacity="0.7"
      strokeWidth="0.75"
      vectorEffect="non-scaling-stroke"
    />
    <path
      d="M 0 60 L 50 100"
      opacity="0.7"
      strokeWidth="0.75"
      vectorEffect="non-scaling-stroke"
    />
    <path
      d="M 90 0 L 50 100"
      opacity="0.7"
      strokeWidth="0.75"
      vectorEffect="non-scaling-stroke"
    />
    <path
      d="M 50 100 L 190 300"
      opacity="0.6"
      strokeWidth="0.75"
      vectorEffect="non-scaling-stroke"
    />
    <path
      d="M 0 150 L 50 250"
      opacity="0.4"
      strokeWidth="0.75"
      vectorEffect="non-scaling-stroke"
    />
    <path
      d="M 330 0 L 330 800"
      opacity="0.6"
      strokeWidth="0.75"
      vectorEffect="non-scaling-stroke"
    />
    <path
      d="M 356 0 L 330 30"
      opacity="0.7"
      strokeWidth="0.75"
      vectorEffect="non-scaling-stroke"
    />
    <path
      d="M 380 60 L 330 100"
      opacity="0.7"
      strokeWidth="0.75"
      vectorEffect="non-scaling-stroke"
    />
    <path
      d="M 290 0 L 330 100"
      opacity="0.7"
      strokeWidth="0.75"
      vectorEffect="non-scaling-stroke"
    />
    <path
      d="M 330 100 L 190 300"
      opacity="0.6"
      strokeWidth="0.75"
      vectorEffect="non-scaling-stroke"
    />
    <path
      d="M 380 150 L 330 250"
      opacity="0.4"
      strokeWidth="0.75"
      vectorEffect="non-scaling-stroke"
    />
    <path
      d="M 190 0 L 190 800"
      opacity="0.3"
      strokeWidth="0.5"
      vectorEffect="non-scaling-stroke"
    />
    <path
      d="M 0 250 Q 190 380 380 250"
      opacity="0.4"
      strokeWidth="0.75"
      vectorEffect="non-scaling-stroke"
    />
    <path
      d="M 190 150 L 250 225 L 190 300 L 130 225 Z"
      opacity="0.3"
      strokeWidth="0.5"
      vectorEffect="non-scaling-stroke"
    />
  </svg>
);

export const FanLabel = () => (
  <svg
    aria-hidden="true"
    fill="none"
    height="34"
    viewBox="0 0 200 34"
    width="200"
  >
    <path
      d="M 20 1 L 180 1 L 190 11 L 190 23 L 180 33 L 20 33 L 10 23 L 10 11 Z"
      fill="#0a0505"
      stroke="#e60026"
      strokeWidth="1.5"
    />
    <path
      d="M 10 12 L 15 17 L 10 22 L 5 17 Z"
      fill="#0a0505"
      stroke="#e60026"
      strokeWidth="1.5"
    />
    <path
      d="M 10 15 L 10 19 M 8 17 L 12 17"
      stroke="#e60026"
      strokeLinecap="round"
      strokeWidth="1"
    />
    <path
      d="M 190 12 L 195 17 L 190 22 L 185 17 Z"
      fill="#0a0505"
      stroke="#e60026"
      strokeWidth="1.5"
    />
    <path
      d="M 190 15 L 190 19 M 188 17 L 192 17"
      stroke="#e60026"
      strokeLinecap="round"
      strokeWidth="1"
    />
  </svg>
);

export const Heads = () => (
  <div aria-hidden="true" className="uv-heads">
    {[false, true].map(warning => (
      <svg
        aria-hidden="true"
        fill="none"
        height="22"
        key={String(warning)}
        stroke="#e60026"
        strokeWidth="1.5"
        viewBox="0 0 24 24"
        width="22"
      >
        <path d="M12 4C9 4 7 6 7 9c0 1.5.5 2.8 1.4 3.8L8 16h4l2 4 2-4h2l-.4-3.2C18.5 11.8 19 10.5 19 9c0-3-2-5-5-5z" />
        {warning ? (
          <path d="M14 8v3 M14 13v.01" strokeLinecap="round" strokeWidth="2" />
        ) : null}
      </svg>
    ))}
  </div>
);
