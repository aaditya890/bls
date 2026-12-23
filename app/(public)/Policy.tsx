import Link from "next/link";
import { ArrowRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import { website } from "../../lib/site";
import { live } from "../../config/site";
import { policies } from "../../config/content";
import s from "./Details.module.css";

export async function Policy({ kind }: { kind: "privacy" | "terms" }) {
  const { site } = await website();
  const privacy = kind === "privacy";
  const other = privacy ? "terms" : "privacy";
  const analytics =
    live && /^G-[A-Z0-9]+$/.test(process.env.GA4_MEASUREMENT_ID?.trim() || "");
  return (
    <article className={s.policy}>
      <div className={s.policyIntro}>
        <div className={s.eyebrow}>
          {site.name} · {site.city}
        </div>
        <h1 className={s.heading}>
          {privacy ? (
            <>
              Privacy <em>policy</em>
            </>
          ) : (
            <>
              Terms &amp; <em>conditions</em>
            </>
          )}
        </h1>
        <Link href={"/" + other} className={s.textLink}>
          {policies[other].label} <ArrowRightIcon aria-hidden />
        </Link>
      </div>
      <div className={s.policyCopy}>
        {privacy ? (
          <>
            <h2>When you request a visit</h2>
            <p>
              We ask for your name, mobile number, preferred date and time, and
              any optional service choice so we can call you and arrange your
              visit. The form does not ask for medical information or payment
              details.
            </p>
            <h2>Appointment records</h2>
            <p>
              We store requests in Supabase. Our team can see when and how you
              booked and the status of your request. When a visit is confirmed,
              we link your contact details to the treatment, duration and price.
            </p>
            <h2>Website preferences</h2>
            <p>
              Your browser remembers your choice of the Ivory or Espresso theme
              on this device. You can remove that preference by clearing site
              data in your browser.
            </p>
            {analytics && (
              <p>
                We use Google Analytics to understand visits to our pages. It
                may use cookies and collect information about your browser,
                device and interactions with this website.
              </p>
            )}
            <h2>Maps and messaging</h2>
            <p>
              Loading a Google map sends your browser’s request to Google. If
              you follow a WhatsApp link, you can review the message before
              sending it. These providers have their own privacy policies.
            </p>
            <h2>Questions about your details</h2>
            <p>
              Contact us to ask what information we hold, correct your booking
              details, withdraw a request or ask us to delete your information.
            </p>
          </>
        ) : (
          <>
            <h2>Appointment requests</h2>
            <p>
              Sending a request does not reserve a time. We’ll contact you to
              confirm the treatment, session length and available time. Please
              use a phone number where we can reach you.
            </p>
            <h2>Menu and prices</h2>
            <p>
              All menu prices are in Indian rupees and include taxes. Check the
              duration and price for your preferred session on the{" "}
              <Link href="/services">spa menu</Link>. You do not need to pay
              online to request a visit.
            </p>
            <h2>Arriving at the spa</h2>
            <p>
              Appointment times are in Indian Standard Time. Please arrive 10
              minutes early so you can settle in before your session.
            </p>
            <h2>Changes and unused sessions</h2>
            <p>
              If you need to change or cancel your appointment, contact us as
              soon as possible. A new time depends on availability. Our menu
              states that unused sessions are non-refundable.
            </p>
            <h2>Your comfort</h2>
            <p>
              Please tell your therapist about any fragrance or product
              sensitivities before your session. You can ask to change the
              pressure, take a break or stop at any time.
            </p>
          </>
        )}
        <address>
          <strong>{site.name}</strong>
          {site.address}
          {site.email && <a href={"mailto:" + site.email}>{site.email}</a>}
          {site.phone && <a href={"tel:" + site.phone}>{site.phoneLabel}</a>}
        </address>
      </div>
    </article>
  );
}
