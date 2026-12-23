import { website } from "../../lib/site";
import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import { ArrowUpRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowUpRight";
import { EnvelopeSimpleIcon } from "@phosphor-icons/react/dist/ssr/EnvelopeSimple";
import { PhoneIcon } from "@phosphor-icons/react/dist/ssr/Phone";
import { WhatsappLogoIcon } from "@phosphor-icons/react/dist/ssr/WhatsappLogo";
import { ClockIcon } from "@phosphor-icons/react/dist/ssr/Clock";
import { MapPinIcon } from "@phosphor-icons/react/dist/ssr/MapPin";
import { FlowerLotusIcon } from "@phosphor-icons/react/dist/ssr/FlowerLotus";
import { AppointmentButton } from "../../components/site/Appointment";
import { FloatingChat } from "../../components/site/FloatingChat";
import {
  LocationMap,
  Questions,
  SiteFooter,
} from "../../components/site/Visit";
import { site, googleProfile } from "../../config/site";
import { TourLink } from "./TourLink";
import s from "./Details.module.css";

export async function InnerPage({
  children,
  chatHref,
}: {
  children: ReactNode;
  chatHref?: string;
}) {
  const { site } = await website();
  return (
    <>
      <main id="top" className={s.page}>
        {children}
        {site.whatsapp && <FloatingChat href={chatHref ?? site.bookingHref} />}
      </main>
      <SiteFooter inner />
    </>
  );
}

export function BookButton() {
  return (
    <AppointmentButton className={s.primary}>
      Book an appointment <ArrowUpRightIcon aria-hidden />
    </AppointmentButton>
  );
}

export function About() {
  return (
    <>
      <section className={s.story}>
        <div className={s.intro}>
          <div className={s.eyebrow}>About {site.name}</div>
          <h1 className={s.heading}>
            A quieter side
            <br />
            of <em>{site.city}.</em>
          </h1>
          <p className={s.lede}>
            Four floors above the bustle of {site.neighbourhood}, the light
            softens and the city feels a little further away.
          </p>
          <p>
            At {site.name}, your massage starts with a conversation. Tell us
            where you feel tension, how much pressure you like and whether you
            prefer a scented oil. We’ll help you choose a session that feels
            right.
          </p>
          <div className={s.actions}>
            <Link className={s.primary} href="/services">
              Explore treatments <ArrowRightIcon aria-hidden />
            </Link>
            <TourLink />
          </div>
        </div>
        <div className={s.collage}>
          <div className={s.arch}>
            <Image
              src="/bliss/suite.webp"
              alt="Warm timber walls and a softly lit massage table in the wood suite"
              fill
              sizes="(max-width: 760px) 65vw, 31vw"
              loading="eager"
            />
          </div>
          <div className={s.inset}>
            <Image
              src="/bliss/difference-hands.webp"
              alt="A therapist giving a gentle hand massage"
              fill
              sizes="(max-width: 760px) 41vw, 21vw"
            />
          </div>
          <span className={s.seal}>
            <FlowerLotusIcon aria-hidden weight="thin" />
          </span>
        </div>
      </section>
      <section className={s.visitGuide}>
        <div className={s.eyebrow}>Your first visit</div>
        <h2 className={s.subheading}>
          From the moment <em>you arrive</em>
        </h2>
        <ol className={s.steps}>
          <li>
            <h3>Settle in</h3>
            <p>
              Arrive ten minutes early. You’ll find reception on the fourth
              floor of Shriram Tower.
            </p>
          </li>
          <li>
            <h3>Choose your pace</h3>
            <p>
              Pick a full hour of massage or take more time with a package that
              includes steam.
            </p>
          </li>
          <li>
            <h3>Make it yours</h3>
            <p>
              Want a lighter touch or a little more time on your shoulders? Let
              your therapist know as you go.
            </p>
          </li>
        </ol>
        <BookButton />
      </section>
    </>
  );
}

export async function Contact() {
  const { site } = await website();
  return (
    <>
      <section className={s.contact}>
        <div className={s.intro}>
          <div className={s.eyebrow}>Contact {site.name}</div>
          <h1 className={s.heading}>
            Get in <em>touch.</em>
          </h1>
          <p className={s.lede}>
            Ask about a treatment, check a time or get help finding the spa.
          </p>
          <div className={s.channels}>
            {site.phone && (
              <a href={"tel:" + site.phone}>
                <PhoneIcon aria-hidden />
                <span>
                  Call us<strong>{site.phoneLabel}</strong>
                </span>
                <ArrowUpRightIcon aria-hidden />
              </a>
            )}
            {site.whatsapp && (
              <a
                href={site.bookingHref}
                target="_blank"
                rel="noopener noreferrer"
              >
                <WhatsappLogoIcon aria-hidden />
                <span>
                  WhatsApp<strong>Message the spa</strong>
                </span>
                <ArrowUpRightIcon aria-hidden />
              </a>
            )}
            {site.email && (
              <a href={"mailto:" + site.email}>
                <EnvelopeSimpleIcon aria-hidden />
                <span>
                  Email<strong>{site.email}</strong>
                </span>
                <ArrowUpRightIcon aria-hidden />
              </a>
            )}
          </div>
          <BookButton />
        </div>
        <div className={s.location}>
          <div className={s.eyebrow}>Find us in {site.city}</div>
          <address>
            <MapPinIcon aria-hidden />
            {site.address} {googleProfile.postalCode}
          </address>
          <p>
            <ClockIcon aria-hidden />
            {googleProfile.hours}
          </p>
          <LocationMap />
        </div>
      </section>
      <section className={s.faqBlock}>
        <div className={s.faqImage}>
          <Image
            src="/bliss/difference-linen.webp"
            alt=""
            fill
            sizes="(max-width:760px) 90vw,40vw"
          />
        </div>
        <Questions />
      </section>
    </>
  );
}
