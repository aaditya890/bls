import { notFound } from "next/navigation";
import { pages, policies } from "../../../config/content";
import { meta } from "../../../lib/site";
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

export async function generateMetadata({ params }: Props) {
  const { section } = await params;
  if (!Object.prototype.hasOwnProperty.call(sections, section)) notFound();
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
  return <InnerPage>{content()}</InnerPage>;
}
