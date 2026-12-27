import { catalogue, questions, website } from "../../lib/site";
import { AppointmentButton } from "./Appointment";
import Image from "next/image";
import { EnvelopeSimpleIcon } from "@phosphor-icons/react/dist/ssr/EnvelopeSimple";
import { ClockIcon } from "@phosphor-icons/react/dist/ssr/Clock";
import { MapPinIcon } from "@phosphor-icons/react/dist/ssr/MapPin";
import { PhoneIcon } from "@phosphor-icons/react/dist/ssr/Phone";
import { WhatsappLogoIcon } from "@phosphor-icons/react/dist/ssr/WhatsappLogo";
import { ArrowUpIcon } from "@phosphor-icons/react/dist/ssr/ArrowUp";
import { ArrowUpRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowUpRight";
import Link from "next/link";
import { maintenance, site, googleProfile } from "../../config/site";
import { policies } from "../../config/content";
import { Brand } from "./Brand";
import { GuestReview, GuestSection } from "./GuestReview";
import s from "./Visit.module.css";

export async function Questions() {
  const list = await questions();
  return (
    <div id="faq" className={s.faq} data-reveal="title">
      <div>
        <div className={s.label}>FAQs</div>
        <h2 id="faq-title" className={s.title}>
          Before <em>you arrive</em>
        </h2>
      </div>
      <div>
        {list.map(([question, answer], index) => (
          <details key={question} name="visit-questions" open={index === 0}>
            <summary>
              {question}
              <span aria-hidden="true" />
            </summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </div>
  );
}

export async function GuestGuide() {
  const { reviews } = await website();
  if (!reviews.length)
    return (
      <GuestSection>
        <Questions />
      </GuestSection>
    );
  return (
    <GuestSection>
      <GuestReview
        reviews={reviews}
        profile={googleProfile.url}
        score={googleProfile.score}
        count={googleProfile.reviewCount}
      />
      <Questions />
    </GuestSection>
  );
}

export function LocationMap() {
  return (
    <div className={s.mapBox}>
      <iframe
        title={site.name + " in " + site.city + " on Google Maps"}
        src={googleProfile.embed}
        width="600"
        height="360"
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
      />
      <a
        className={s.map}
        href={googleProfile.map}
        target="_blank"
        rel="noopener noreferrer"
      >
        Get directions <ArrowUpRightIcon aria-hidden />
      </a>
    </div>
  );
}

export async function Visit() {
  const { site } = await website();
  const reachable = site.whatsapp || site.email;
  return (
    <section id="visit" aria-labelledby="visit-title" className={s.visit}>
      <div className={s.banner}>
        <div className={s.artwork} aria-hidden="true">
          <Image
            src="/bliss/visit-lotus.webp"
            alt=""
            fill
            sizes="(max-width: 820px) 100vw, 60vw"
          />
        </div>
        <div className={s.invite}>
          <div className={s.label}>{site.location}</div>
          <h2 className={s.title} id="visit-title">
            Visit <em>{site.name}</em>
          </h2>
          <address>
            <MapPinIcon aria-hidden />
            <span>
              {site.street}
              <br />
              {site.location} {googleProfile.postalCode}
            </span>
          </address>
          <p>
            <ClockIcon aria-hidden />
            {googleProfile.hours}
          </p>
          <div className={s.actions}>
            <AppointmentButton className={s.book}>
              Book now <ArrowUpRightIcon aria-hidden />
            </AppointmentButton>
            {reachable && (
              <a
                aria-label={
                  site.whatsapp ? "Book on WhatsApp" : "Book by email"
                }
                href={site.bookingHref}
                target="_blank"
                rel="noopener noreferrer"
              >
                {site.whatsapp && <WhatsappLogoIcon aria-hidden />}{" "}
                {site.whatsapp ? "WhatsApp" : "Book by email"}
              </a>
            )}
            {site.phone && (
              <a href={"tel:" + site.phone}>
                <PhoneIcon aria-hidden />
                {site.phoneLabel}
              </a>
            )}
          </div>
        </div>
        <LocationMap />
      </div>
    </section>
  );
}

export async function SiteFooter({
  treatments = false,
  packages = false,
  inner = false,
}: {
  treatments?: boolean;
  packages?: boolean;
  inner?: boolean;
}) {
  const [{ site }, menu] = await Promise.all([website(), catalogue()]);
  const home = inner ? "/" : "";
  return (
    <footer className={s.footer}>
      <div className={s.footRow}>
        <div className={s.signature}>
          <Brand site={site} compact />
          <address>
            <a
              href={googleProfile.map}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MapPinIcon aria-hidden />
              {site.address} {googleProfile.postalCode}
            </a>
          </address>
        </div>
        <div role="navigation" aria-label="Footer" className={s.links}>
          <div>
            <span>Explore</span>
            {!maintenance && (
              <Link href="/services">Services &amp; prices</Link>
            )}
            {inner && !maintenance && (
              <>
                <Link href="/about">About us</Link>
                <Link href="/gallery" prefetch={false}>
                  Gallery
                </Link>
              </>
            )}
            {treatments && <a href="#therapies">Treatments</a>}
            {packages && <a href="#packages">Spa packages</a>}
            <a href={home + "#difference"}>Why Bliss</a>
          </div>
          <div>
            <span>Plan a visit</span>
            <AppointmentButton className={s.reserve}>
              Book an appointment
            </AppointmentButton>
            <a href={home + "#reviews"}>Guest reviews</a>
            <a href={home + "#faq"}>FAQs</a>
            {inner && !maintenance ? (
              <Link href="/contact">Contact us</Link>
            ) : (
              <a href={home + "#visit"}>Visit us</a>
            )}
          </div>
        </div>
        <div className={s.reservations}>
          <span>Reservations</span>
          <small>{googleProfile.hours}</small>
          {site.phone && (
            <a href={"tel:" + site.phone}>
              <PhoneIcon aria-hidden />
              {site.phoneLabel}
            </a>
          )}
          {site.whatsapp && (
            <a
              href={site.bookingHref}
              target="_blank"
              rel="noopener noreferrer"
            >
              <WhatsappLogoIcon aria-hidden />
              WhatsApp
            </a>
          )}
          {site.email && (
            <a href={"mailto:" + site.email}>
              <EnvelopeSimpleIcon aria-hidden />
              {site.email}
            </a>
          )}
        </div>
        <a href="#top" aria-label="Back to top" className={s.top}>
          <span>
            <ArrowUpIcon aria-hidden weight="light" />
          </span>
          Back to top
        </a>
      </div>
      {!maintenance && menu.length > 0 && (
        <div role="navigation" aria-label="Treatments" className={s.index}>
          <span>Treatments in {site.city}</span>
          {menu.map(({ slug, title }) => (
            <Link key={slug} href={"/services/" + slug} prefetch={false}>
              {title}
            </Link>
          ))}
        </div>
      )}
      <div className={s.fine}>
        <div className={s.policies}>
          {Object.entries(policies).map(([path, info]) => (
            <Link key={path} href={"/" + path}>
              {info.label}
            </Link>
          ))}
        </div>
        <span>
          © {new Date().getFullYear()} {site.name}
        </span>
      </div>
    </footer>
  );
}
