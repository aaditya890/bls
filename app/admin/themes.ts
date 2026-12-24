export const adminThemes = [
  { id: "ivory", name: "Ivory", base: "#fbf5eb", accent: "#a3632d" },
  { id: "espresso", name: "Espresso", base: "#1c1715", accent: "#e3ae76" },
  { id: "dark", name: "Forest", base: "#101619", accent: "#9fe7d0" },
  { id: "light", name: "Sage", base: "#f5f6f3", accent: "#16614f" },
  { id: "midnight", name: "Midnight", base: "#101629", accent: "#b4c2ff" },
] as const;
export type AdminTheme = (typeof adminThemes)[number]["id"];
export const themeCookie = "bls-admin-theme";
export function adminTheme(value?: string) {
  return adminThemes.find((t) => t.id === value)?.id;
}
