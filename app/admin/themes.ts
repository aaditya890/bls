export const adminThemes = [
  { id: "lavender", name: "Lavender", base: "#f7f5fd", accent: "#6d4fcf" },
  { id: "blush", name: "Blush", base: "#fdf6f5", accent: "#b83c62" },
  { id: "amethyst", name: "Amethyst", base: "#141020", accent: "#c4a8ff" },
  { id: "ivory", name: "Ivory", base: "#fbf5eb", accent: "#a3632d" },
  { id: "espresso", name: "Espresso", base: "#1c1715", accent: "#e3ae76" },
  { id: "dark", name: "Forest", base: "#101619", accent: "#9fe7d0" },
  { id: "light", name: "Sage", base: "#f5f6f3", accent: "#16614f" },
  { id: "midnight", name: "Midnight", base: "#101629", accent: "#b4c2ff" },
] as const;
// What a browser gets before anyone picks.
export const defaultTheme = adminThemes[0].id;
export type AdminTheme = (typeof adminThemes)[number]["id"];
export const themeCookie = "bls-admin-theme";
export function adminTheme(value?: string) {
  return adminThemes.find((t) => t.id === value)?.id;
}
