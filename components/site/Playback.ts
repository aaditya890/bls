import { createContext } from "react";
export type Overlay = "drawer" | "tour" | "treatments" | "booking" | null;
export const Playback = createContext<{
  covered: boolean;
  paused: boolean;
  pause: (value: boolean) => void;
  open: (value: Overlay) => void;
}>({ covered: false, paused: false, pause: () => {}, open: () => {} });
