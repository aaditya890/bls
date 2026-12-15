import type { Business } from "../../config/site";
export function Brand({
  site,
  compact = false,
}: {
  site: Business;
  compact?: boolean;
}) {
  return (
    <div className="brand">
      {compact ? (
        <svg aria-hidden="true" viewBox="0 0 64 64" fill="currentColor">
          <use href="#bliss-mark" />
          <g mask="url(#mark-mask)">
            <rect
              className="shine"
              x="-50"
              width="34"
              height="64"
              fill="url(#glint)"
            />
          </g>
        </svg>
      ) : (
        <svg viewBox="0 0 64 64" aria-hidden="true" fill="currentColor">
          <g id="bliss-mark">
            <circle
              cx="32"
              cy="32"
              r="30"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
            />
            <path
              fillRule="evenodd"
              d="M24 11h11C51 11 54 26 42 30C59 34 53 53 34 52H22C44 46 42 32 24 11ZM31 13Q39 23 39 29C48 26 46 12 31 13ZM40 32Q43 44 31 50C51 50 51 34 40 32Z"
            />
            <path d="M31 45Q13 40 13 22Q30 26 31 45M30 48Q15 51 10 40Q21 38 30 48M32 39Q24 28 28 21Q36 30 32 39" />
          </g>
          <defs>
            <linearGradient id="glint" gradientTransform="rotate(20 .5 .5)">
              <stop stopColor="#fff3ba" stopOpacity="0" />
              <stop offset=".5" stopColor="#fff4cb" />
              <stop offset="1" stopColor="#fff3ba" stopOpacity="0" />
            </linearGradient>
            <mask id="mark-mask">
              <use href="#bliss-mark" color="white" />
            </mask>
          </defs>
          <g mask="url(#mark-mask)">
            <rect
              className="shine"
              x="-50"
              width="34"
              height="64"
              fill="url(#glint)"
            />
          </g>
        </svg>
      )}
      <div>
        {site.name}
        <small>{site.tagline}</small>
      </div>
    </div>
  );
}
export function ThemeIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <g className="moon">
        <path
          d="M20.7 13a9 9 0 1 1-9.8-9.8 7.6 7.6 0 0 0 9.8 9.8Z"
          fill="currentColor"
          fillOpacity=".13"
        />
        <path d="M17 3v5m-2.5-2.5h5" />
      </g>
      <g className="sun">
        <circle cx="12" cy="12" r="4" fill="currentColor" fillOpacity=".15" />
        <path d="M12 1v2.6m0 16.8V23M1 12h2.6m16.8 0H23M4.2 4.2 6 6m12 12 1.8 1.8m0-15.6L18 6M6 18l-1.8 1.8" />
      </g>
    </svg>
  );
}
export function MenuIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      strokeWidth="1.7"
      stroke="currentColor"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M2 8h20M8 16h14" />
    </svg>
  );
}
