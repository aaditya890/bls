import { notFound } from "next/navigation";
import { pages, policies } from "../../../config/content";
import { live } from "../../../config/site";
import { meta } from "../../../lib/site";
import { SectionSchema } from "../StructuredData";
import { About, Contact, InnerPage } from "../Studio";
import { Gallery } from "../Gallery";
import { Policy } from "../Policy";
import Menu from "../menu";

type Props = { params: Promise<{ section: string }> };
const sections = { ...pages, ...policies };

export function generateStaticParams() {
  return Object.keys(sections)
    .filter(Boolean)
    .map((section) => ({ section }));
}

// An unknown section falls through to the page, which renders the themed
// not-found. Calling notFound() here instead leaves the 404 to the browser,
// so crawlers and anyone without JavaScript would receive an empty body.
export async function generateMetadata({ params }: Props) {
  const { section } = await params;
  if (!Object.prototype.hasOwnProperty.call(sections, section)) return {};
  const { title, description } = sections[section];
  return meta(section, title, description);
}

export default async function Page({ params }: Props) {
  const { section } = await params;
  function content() {
    switch (section) {
      case "about":
        return <About />;
      case "services":
        return <Menu />;
      case "gallery":
        return <Gallery />;
      case "contact":
        return <Contact />;
      case "terms":
      case "privacy":
        return <Policy kind={section} />;
      default:
        notFound();
    }
  }
  return (
    <InnerPage>
      {live && <SectionSchema section={section} />}
      {content()}
    </InnerPage>
  );
}
