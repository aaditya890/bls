"use client";

import { useContext } from "react";
import { PlayIcon } from "@phosphor-icons/react/dist/csr/Play";
import { Playback } from "../../components/site/Playback";
import s from "./Details.module.css";

export function TourLink() {
  const { open } = useContext(Playback);
  return (
    <button
      type="button"
      className={s.tourLink}
      onClick={() => open("tour")}
      aria-haspopup="dialog"
    >
      <span>
        <PlayIcon weight="fill" aria-hidden />
      </span>
      Watch tour
    </button>
  );
}
