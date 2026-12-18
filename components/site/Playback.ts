import { createContext } from "react";
import type { Treatment } from "../../config/content";
export type BookingOption = Pick<
  Treatment,
  "title" | "minutes" | "price" | "extended" | "category"
>;
export type Overlay =
  | { treatment: BookingOption; minutes?: number }
  | "drawer"
  | "tour"
  | "treatments"
  | "booking"
  | null;
export const Playback = createContext<{
  covered: boolean;
  paused: boolean;
  pause: (value: boolean) => void;
  open: (value: Overlay) => void;
}>({ covered: false, paused: false, pause: () => {}, open: () => {} });
