import { website } from "../../lib/site";
import { maintenance } from "../../config/site";
import s from "./Maintenance.module.css";
export default async function Maintenance() {
  const { site } = await website();
  return (
    <section
      className={maintenance ? s.stage : s.notice}
      aria-labelledby="maintenance-title"
    >
      <svg
        className={s.waves}
        viewBox="0 0 1440 300"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {Array.from({ length: 28 }, (_, i) => (
          <path
            key={i}
            d={`M-50 ${12 + i * 10} C390 ${40 + i * 14} 430 ${432 - i * 7} 820 ${237 + i * 4} S1250 ${22 + i * 13} 1500 ${100 + i * 5}`}
          />
        ))}
      </svg>
      <div className={s.art} aria-hidden="true">
        <svg viewBox="0 0 360 240" fill="none">
          <defs>
            <linearGradient id="petal" x2="0" y2="1">
              <stop stopColor="var(--petal)" />
              <stop offset="1" stopColor="var(--bronze)" />
            </linearGradient>
          </defs>
          <circle
            cx="180"
            cy="123"
            r="99"
            stroke="currentColor"
            strokeDasharray="1 6"
            opacity=".7"
          />
          <path
            d="M91 123a89 89 0 1 1 178 0"
            stroke="currentColor"
            opacity=".55"
          />
          {[0, 1, 2].map((i) => (
            <ellipse
              key={i}
              cx="180"
              cy="185"
              rx="116"
              ry="16"
              stroke="currentColor"
              className={s.ripple}
              style={{ animationDelay: -2 * i + "s" }}
            />
          ))}
          <g className={s.flower}>
            {[-71, 71, -46, 46, -24, 24, 0].map((angle) => (
              <g key={angle} transform={`rotate(${angle} 180 174)`}>
                <path
                  d="M180 174Q129 126 180 61Q231 126 180 174Z"
                  fill="url(#petal)"
                  stroke="var(--paper)"
                  strokeWidth="2.4"
                />
                <path
                  d="M180 169Q163 124 180 77Q197 124 180 169"
                  stroke="var(--paper)"
                  opacity=".66"
                />
              </g>
            ))}
          </g>
          {[
            [180, 25],
            [62, 123],
            [298, 123],
            [105, 60],
            [255, 60],
          ].map(([x, y], i) => (
            <g key={x} transform={`translate(${x} ${y})`}>
              <path
                className={s.star}
                style={{ animationDelay: -i * 0.6 + "s" }}
                fill="currentColor"
                d="M0 -10Q1 -1 8 0Q1 1 0 10Q-1 1 -8 0Q-1 -1 0 -10"
              />
            </g>
          ))}
        </svg>
      </div>
      <div className={s.copy}>
        <div className={s.label}>
          {site.name} · {site.city}
        </div>
        <h2 id="maintenance-title">
          Website under <em>maintenance</em>
        </h2>
        <p>
          We’re updating the site one section at a time.{" "}
          {maintenance && site.phone && (
            <>
              You can still book a session by{" "}
              <a href={"tel:" + site.phone}>phone</a> or{" "}
              <a href={site.whatsapp}>WhatsApp</a>.
            </>
          )}
        </p>
      </div>
    </section>
  );
}
