import { createContext } from "react";
import type { Treatment } from "../../config/content";
export type BookingOption = Pick<
  Treatment,
  "slug" | "title" | "minutes" | "price" | "extended" | "category" | "sessions"
>;
export type Overlay =
  | { treatment: BookingOption; minutes?: number }
  | "drawer"
  | "tour"
  | "treatments"
  | { appointment: string }
  | "appointment"
  | "booking"
  | null;
export const Playback = createContext<{
  covered: boolean;
  services: Pick<BookingOption, "slug" | "title">[];
  paused: boolean;
  pause: (value: boolean) => void;
  open: (value: Overlay) => void;
}>({
  services: [],
  covered: false,
  paused: false,
  pause: () => {},
  open: () => {},
});
