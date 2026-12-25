// Staff pick a drawn portrait instead of uploading a photo: nobody has to
// chase a therapist for a headshot, and the directory stays even and light.
// Each one is the same head and shoulders under a different cut and palette.

const cuts = {
  // Each cut has to read at 40px, so they differ in silhouette, not detail.
  bun: (hair: string) => (
    <>
      <circle cx="24" cy="5" r="5" fill={hair} />
      <path
        d="M14 21a10 10 0 0 1 20 0c1-9-3-13-10-13s-11 4-10 13z"
        fill={hair}
      />
    </>
  ),
  bob: (hair: string) => (
    <path
      d="M12.5 34c-1.5-7-1-14 1-19 2-5 6-7 10.5-7s8.5 2 10.5 7c2 5 2.5 12 1 19h-4c1.5-7 1-12 0-15-2 2-4 3-7.5 3s-5.5-1-7.5-3c-1 3-1.5 8 0 15z"
      fill={hair}
    />
  ),
  wave: (hair: string) => (
    <path
      d="M11 40c-2-16-1-26 3-31 2.5-3 6-5 10-5s7.5 2 10 5c4 5 5 15 3 31h-5c1.5-13 1-21-1-25-2.5 3-5.5 4.5-9 4.5S14.5 18 12 15c-2 4-2.5 12-1 25z"
      fill={hair}
    />
  ),
  crop: (hair: string) => (
    <path
      d="M14.5 19C14 11.5 18 8 24 8s10 3.5 9.5 11c-1.5-4-5-6-9.5-6s-8 2-9.5 6z"
      fill={hair}
    />
  ),
  braid: (hair: string) => (
    <>
      <path
        d="M14 21c0-9 4-13 10-13s10 4 10 13c0-4-1-6-3-6-3 0-4 2-7 2s-4-2-7-2c-2 0-3 2-3 6z"
        fill={hair}
      />
      <path d="M31 18c5 5 7 13 6 22h-6c2-8 1-16 0-22z" fill={hair} />
      <circle cx="34" cy="42" r="3" fill={hair} />
    </>
  ),
} as const;

// Ring, skin and hair are fixed per portrait, so a profile looks the same
// to everyone and in every theme.
const portraits = [
  {
    id: "lotus",
    cut: "bun",
    ring: "#ece0fb",
    skin: "#eab993",
    hair: "#3b2b26",
  },
  {
    id: "jasmine",
    cut: "wave",
    ring: "#fde1e6",
    skin: "#d79a73",
    hair: "#241b18",
  },
  {
    id: "willow",
    cut: "bob",
    ring: "#dcefe6",
    skin: "#f0c8a8",
    hair: "#53372a",
  },
  {
    id: "cedar",
    cut: "crop",
    ring: "#dde7fa",
    skin: "#c8865c",
    hair: "#1f1713",
  },
  {
    id: "amber",
    cut: "braid",
    ring: "#fbe9d4",
    skin: "#a9693f",
    hair: "#2b1d17",
  },
  {
    id: "indigo",
    cut: "crop",
    ring: "#e2e0f7",
    skin: "#eec4a4",
    hair: "#423026",
  },
  {
    id: "coral",
    cut: "bun",
    ring: "#fde5db",
    skin: "#b87a4e",
    hair: "#191210",
  },
  {
    id: "fern",
    cut: "wave",
    ring: "#e3f0d9",
    skin: "#f2d2b6",
    hair: "#6b4426",
  },
] as const;

export const avatarKeys = portraits.map((p) => p.id) as readonly string[];
export type AvatarKey = (typeof portraits)[number]["id"];

export function avatarKey(value?: string | null) {
  return portraits.find((p) => p.id === value)?.id;
}

// Without a portrait a profile falls back to its initials, so the directory
// never shows an empty hole.
export function Avatar({
  name,
  person,
  size = 40,
}: {
  name?: string | null;
  person: string;
  size?: number;
}) {
  const picked = portraits.find((p) => p.id === name);
  const initials = person
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0] ?? "")
    .join("")
    .toUpperCase();
  if (!picked)
    return (
      <span className="avatar initials" style={{ width: size, height: size }}>
        {initials}
      </span>
    );
  return (
    <svg
      className="avatar"
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role="img"
      aria-label={person}
    >
      <circle cx="24" cy="24" r="24" fill={picked.ring} />
      <clipPath id={"av-" + picked.id}>
        <circle cx="24" cy="24" r="24" />
      </clipPath>
      <g clipPath={`url(#av-${picked.id})`}>
        <path
          d="M6 50c0-10 8-16 18-16s18 6 18 16z"
          fill={picked.skin}
          opacity=".55"
        />
        <circle cx="24" cy="21" r="9.5" fill={picked.skin} />
        {cuts[picked.cut](picked.hair)}
      </g>
    </svg>
  );
}

// The picker: one radio per portrait, so it posts with the rest of the form
// and works from the keyboard without any script.
export function AvatarField({ value }: { value?: string | null }) {
  return (
    <fieldset className="avatarPick">
      <legend>Profile picture</legend>
      <div>
        <label>
          <input
            type="radio"
            name="avatar"
            value=""
            defaultChecked={!avatarKey(value)}
          />
          <span className="avatar initials">Aa</span>
        </label>
        {portraits.map((p) => (
          <label key={p.id}>
            <input
              type="radio"
              name="avatar"
              value={p.id}
              defaultChecked={value === p.id}
            />
            <Avatar name={p.id} person={p.id} size={44} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
