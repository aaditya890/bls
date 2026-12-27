import Image from "next/image";
import Link from "next/link";
import { spaces } from "../../config/content";
import { site } from "../../config/site";
import { TourLink } from "./TourLink";
import s from "./Details.module.css";

function Photo({
  photo,
  eager = false,
}: {
  photo: (typeof spaces)[number];
  eager?: boolean;
}) {
  const { image, alt, wide } = photo;
  return (
    <picture className={wide ? s.landscape : undefined}>
      <source
        media="(max-width: 540px)"
        srcSet={"/bliss/" + image.replace(".webp", "-preview.webp")}
      />
      <Image
        src={"/bliss/" + image}
        alt={alt}
        width={wide ? 1200 : 640}
        height={wide ? 750 : 800}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={photo === spaces[0] ? "high" : "auto"}
        unoptimized
      />
    </picture>
  );
}

export function Gallery() {
  const [reception, hallway, suite, ...collection] = spaces;
  return (
    <section className={s.gallery}>
      <h1 className={s.heading}>
        <span>
          Spa <em>gallery</em>
        </span>
      </h1>
      <div className={s.opening}>
        <div className={s.reception}>
          <Photo photo={reception} eager />
          <TourLink />
        </div>
        <Photo photo={hallway} eager />
        <Photo photo={suite} eager />
      </div>
      <div className={s.collection}>
        {collection.map((photo) => (
          <Photo key={photo.image} photo={photo} />
        ))}
      </div>
      <p className={s.galleryNote}>
        The reception, corridor, treatment rooms and shower area at {site.name}{" "}
        in {site.neighbourhood}, {site.city}. See{" "}
        <Link href="/services">massages and prices</Link> or{" "}
        <Link href="/contact">find your way here</Link>.
      </p>
    </section>
  );
}
