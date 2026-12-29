import { useContext, useState } from "react";
import { ArrowUpRightIcon } from "@phosphor-icons/react/dist/csr/ArrowUpRight";
import { PhoneIcon } from "@phosphor-icons/react/dist/csr/Phone";
import { WhatsappLogoIcon } from "@phosphor-icons/react/dist/csr/WhatsappLogo";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import type { Session } from "../../config/content";
import type { Business } from "../../config/site";
import { Playback, type BookingOption } from "./Playback";
import { Duration } from "./Duration";
import { Dialog } from "./Dialog";
import { lengthOf } from "../../lib/length";

function details(item: Session & { sessions?: number }) {
  return (
    lengthOf(item) +
    (item.price == null ? "" : " · ₹" + item.price.toLocaleString("en-IN"))
  );
}
function focusTitle(el: HTMLHeadingElement | null) {
  if (!el) return;
  el.closest("dialog")!.scrollTop = 0;
  el.focus({ preventScroll: true });
}
export default function Booking({
  site,
  services,
  showMenu,
  initialTreatment,
  initialMinutes,
  close,
}: {
  site: Business;
  services: BookingOption[];
  initialTreatment?: BookingOption;
  initialMinutes?: number;
  showMenu: boolean;
  close: () => void;
}) {
  const { open } = useContext(Playback);
  const [selection, select] = useState<BookingOption | "menu" | null>(
    showMenu && services.length ? "menu" : (initialTreatment ?? null),
  );
  const [minutes, setMinutes] = useState(
    initialMinutes ?? initialTreatment?.minutes ?? 0,
  );
  const menu = selection === "menu";
  const item = selection && !menu ? selection : null;
  const title = menu ? "Find your ritual" : item?.title || "Plan your visit";
  const message =
    "Hello " +
    site.name +
    ", could you share available times for " +
    (item
      ? item.title +
        " (" +
        lengthOf({ minutes, sessions: item.sessions }, "minutes") +
        ")"
      : "a spa session") +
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
        <h2 key={title} tabIndex={-1} ref={focusTitle}>
          {title}
        </h2>
        {menu ? (
          <>
            <p>Choose a treatment to check availability.</p>
            <div className="serviceList">
              {services.map((s, i) => (
                <div key={s.slug}>
                  {s.category && services[i - 1]?.category !== s.category && (
                    <h3 className="groupLabel">{s.category}</h3>
                  )}
                  <button
                    className="row"
                    onClick={() => {
                      select(s);
                      setMinutes(s.minutes);
                    }}
                  >
                    {s.title}
                    <span>
                      {details(s)}
                      {s.extended && (
                        <>
                          <br />
                          {details(s.extended)}
                        </>
                      )}
                    </span>
                    <ArrowUpRightIcon aria-hidden />
                  </button>
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            {item && (
              <Duration item={item} minutes={minutes} onChange={setMinutes} />
            )}
            <p>
              {site.phone || site.email
                ? "Call or message the team to confirm your time."
                : "Booking details coming soon."}
            </p>
            <button
              type="button"
              className="row"
              onClick={() => open({ appointment: item?.slug ?? "" })}
            >
              Request an appointment <ArrowUpRightIcon aria-hidden />
            </button>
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
