import { useState } from "react";
import { money } from "@/lib/format";
import { Change } from "./Change";
const colors = ["#5fe3e0", "#9688ff", "#ffac65", "#70a7ff", "#91a4c1"];
export function Flow({ values, focus }: { values: number[]; focus: number }) {
  const total = values.reduce((s, v) => s + Math.abs(v), 0);
  return (
    <svg
      viewBox="0 0 420 240"
      role="img"
      aria-label="Cost change by component"
    >
      <defs>
        {colors.map((c, i) => (
          <linearGradient key={c} id={"flow" + i} gradientUnits="userSpaceOnUse" x1="12" x2="402">
            <stop stopColor="#3477fc" />
            <stop offset="1" stopColor={c} />
          </linearGradient>
        ))}
      </defs>
      {values.map((v, i) => {
        const width = total ? (Math.abs(v) / total) * 150 : 0;
        const y =
          45 +
          (total
            ? (values.slice(0, i).reduce((sum, x) => sum + Math.abs(x), 0) *
                150) /
              total
            : 0) +
          width / 2;

        const end = y + (i - 2) * 18;
        const d = {
          d: "M12 " + y + " C210 " + y + " 195 " + end + " 402 " + end,
        };
        return (
          <g key={i} className={i === focus ? "focused-stream" : undefined}>
            <path
              {...d}
              stroke={"url(#flow" + i + ")"}
              strokeWidth={width}
              opacity={i === focus ? 1 : 0.72}
              fill="none"
            />
            {width > 0 && (
              <path
                {...d}
                stroke="#fff"
                opacity={i === focus ? 0.95 : 0.55}
                strokeWidth={i === focus ? 2.5 : 1.4}
                fill="none"
                strokeDasharray="2 13"
                className="stream"
              />
            )}
            <rect
              x="402"
              y={end - width / 2}
              width="7"
              height={width}
              rx="2"
              fill={colors[i]}
            />
          </g>
        );
      })}
      <rect x="5" y="45" width="7" height="150" rx="2" fill="#95baff" />
    </svg>
  );
}

export function DriverGraphic({
  drivers,
  values,
  focus,
  historyMode,
  duration,
  delta,
  choose,
}: {
  drivers: { id: string; name: string }[];
  values: number[];
  focus: number;
  historyMode: boolean;
  duration: number;
  delta: number;
  choose: (id: string) => void;
}) {
  const [ring, setRing] = useState(false);
  const magnitude = values.reduce((sum, v) => sum + Math.abs(v), 0) || 1;
  return (
    <>
      <div className={ring ? "variance" : "flow-view"}>
        <div className="graphic-stage">
          {ring ? (
            <svg
              viewBox="0 0 260 260"
              role="img"
              aria-label="Cost change by driver. Arc lengths show absolute amounts. Negative values offset increases."
            >
              <circle
                cx="130"
                cy="130"
                r="123"
                fill="none"
                stroke="#a5ceff"
                opacity=".5"
                strokeWidth="5"
                strokeDasharray="1 5.44"
              />
              <circle
                cx="130"
                cy="130"
                r="84"
                fill="#071b36"
                stroke="#ffffff26"
              />
              {values.map((v, i) => {
                const size = (Math.abs(v) / magnitude) * 100;
                const start =
                  (values.slice(0, i).reduce((a, b) => a + Math.abs(b), 0) /
                    magnitude) *
                  100;
                const active = i === focus;
                return (
                  <circle
                    key={i}
                    transform="rotate(-90 130 130)"
                    cx="130"
                    cy="130"
                    r="101"
                    pathLength="100"
                    fill="none"
                    stroke={colors[i]}
                    strokeWidth={active ? 28 : 18}
                    opacity={active ? 1 : 0.8}
                    strokeDasharray={Math.max(size * 0.8, size - 0.9) + " 100"}
                    strokeDashoffset={-start}
                    style={{
                      filter: active
                        ? "drop-shadow(0 0 6px " + colors[i] + "66)"
                        : undefined,
                    }}
                  />
                );
              })}
              <text
                x="130"
                y="120"
                textAnchor="middle"
                fill="#b7cee9"
                fontSize="11"
                letterSpacing="1.8"
              >
                COST CHANGE
              </text>
              <text
                x="130"
                y="151"
                textAnchor="middle"
                fill="white"
                fontSize="25"
                fontWeight="750"
              >
                <Change as="tspan" value={delta * duration} />
              </text>
            </svg>
          ) : (
            <Flow values={values} focus={focus} />
          )}
        </div>
        <div className="graphic-toggle" role="group" aria-label="Driver chart">
          <button aria-pressed={!ring} onClick={() => setRing(false)}>
            Flow
          </button>
          <button aria-pressed={ring} onClick={() => setRing(true)}>
            Ring
          </button>
        </div>
      </div>
      <div>
        <div className="cost-key">
          <span className="delta--positive">↑ Higher cost</span>
          <span className="delta--negative">↓ Lower cost</span>
        </div>
        {[
          ...drivers.map((x) => x.name),
          ...(historyMode ? [] : ["Unallocated"]),
        ].map((label, i) => (
          <button
            key={label}
            aria-pressed={i === focus}
            disabled={i === drivers.length}
            onClick={() => choose(drivers[i].id)}
          >
            <i style={{ background: colors[i] }} />
            {label}
            <b title={money(values[i] * duration, 2) + " cost change"}>
              <Change value={values[i] * duration} />
            </b>
          </button>
        ))}
        <small>
          {ring ? "Arc size" : "Flow width"} = absolute cost change
          <br />
          Avg. monthly change · <Change value={delta} />
        </small>
      </div>
    </>
  );
}
