import Image from "next/image";
import { BRAND_LOGOS } from "@/data/brands";
import { Container } from "./container";

export default function BrandMarquee() {
  if (!BRAND_LOGOS.length) return null;

  return (
    <section className="brand-showcase" aria-label="Trusted by">
      <Container>
        <div className="brand-showcase-heading">
          <p className="portfolio-kicker">Trusted by</p>
          <p>Good company. Great collaborations.</p>
        </div>
        <ul className="brand-showcase-grid">
          {BRAND_LOGOS.map((brand) => {
            const logo = brand.logoPath
              ? <Image src={brand.logoPath} alt={brand.name} width={160} height={64} unoptimized />
              : <span>{brand.name}</span>;
            return (
              <li key={brand.id}>
                {brand.website
                  ? <a href={brand.website} target="_blank" rel="noopener noreferrer" aria-label={`${brand.name} website`}>{logo}</a>
                  : logo}
              </li>
            );
          })}
        </ul>
      </Container>
    </section>
  );
}
