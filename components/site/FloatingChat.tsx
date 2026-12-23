"use client";

import { useContext } from "react";
import { WhatsappLogoIcon } from "@phosphor-icons/react/dist/csr/WhatsappLogo";
import { Playback } from "./Playback";
import s from "./FloatingChat.module.css";

export function FloatingChat({ href }: { href: string }) {
  const { covered } = useContext(Playback);
  return (
    <a
      className={s.chat}
      href={href}
      aria-label="Chat with Bliss Spa on WhatsApp"
      target="_blank"
      rel="noopener noreferrer"
      data-visible={!covered}
      inert={covered}
    >
      <WhatsappLogoIcon aria-hidden />
    </a>
  );
}
