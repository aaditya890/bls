import { useState } from "react";
import { ArrowUpRightIcon } from "@phosphor-icons/react/dist/csr/ArrowUpRight";
import { PhoneIcon } from "@phosphor-icons/react/dist/csr/Phone";
import { WhatsappLogoIcon } from "@phosphor-icons/react/dist/csr/WhatsappLogo";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import type { Business } from "../../config/site";
import type { Treatment } from "../../config/content";
import { Dialog } from "./Dialog";

type Option = Pick<Treatment, "title" | "price" | "minutes">;
function details(item: Option) {
  return (
    item.minutes +
    " min" +
    (item.price == null ? "" : " · ₹" + item.price.toLocaleString("en-IN"))
  );
}
export default function Booking({
  site,
  services,
  showMenu,
  close,
}: {
  site: Business;
  services: Option[];
  showMenu: boolean;
  close: () => void;
}) {
  const [selection, select] = useState<Option | "menu" | null>(
    showMenu && services.length ? "menu" : null,
  );
  const menu = selection === "menu";
  const item = selection && !menu ? selection : null;
  const title = menu ? "Find your ritual" : item?.title || "Plan your visit";
  const message =
    "Hello " +
    site.name +
    ", could you share available times for " +
    (item ? item.title + " (" + item.minutes + " minutes)" : "a spa session") +
    "?";
  return (
    <Dialog id="panel" label={title} close={close}>
      <button className="close" aria-label="Close" onClick={close}>
        <XIcon aria-hidden />
      </button>
      <div id="contents">
        <small>
          {site.name} • {site.city}
        </small>
        <h2
          key={title}
          tabIndex={-1}
          ref={(el) => {
            if (el) {
              el.closest("dialog")!.scrollTop = 0;
              el.focus({ preventScroll: true });
            }
          }}
        >
          {title}
        </h2>
        {menu ? (
          <>
            <p>
              A selection from our spa menu. Choose a treatment to enquire about
              availability.
            </p>
            {services.map((s) => (
              <button className="row" key={s.title} onClick={() => select(s)}>
                {s.title}
                <span>{details(s)}</span>
                <ArrowUpRightIcon aria-hidden />
              </button>
            ))}
          </>
        ) : (
          <>
            <p>
              {item && (
                <>
                  {details(item)}
                  <br />
                  <br />
                </>
              )}
              {site.phone || site.email
                ? "Call or message the team to confirm your time."
                : "Booking details coming soon."}
            </p>
            {site.phone && (
              <>
                <a href={"tel:" + site.phone}>
                  {site.phoneLabel}
                  <PhoneIcon aria-hidden />
                </a>
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href={site.whatsapp + "?text=" + encodeURIComponent(message)}
                >
                  Enquire on WhatsApp <WhatsappLogoIcon aria-hidden />
                </a>
              </>
            )}
            {site.email && <a href={"mailto:" + site.email}>{site.email}</a>}
            {!!services.length && (
              <button id="more" onClick={() => select("menu")}>
                View treatments
              </button>
            )}
          </>
        )}
      </div>
    </Dialog>
  );
}
