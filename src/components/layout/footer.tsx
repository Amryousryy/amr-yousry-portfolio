import Link from "next/link";
import Image from "next/image";
import { Container } from "@/components/ui/container";
import { footerContent } from "@/content/footer";

export function Footer() {
  return (
    <footer className="portfolio-footer">
      <Container>
        <div className="portfolio-footer-main">
          <Link href="/" className="portfolio-footer-brand"><Image src="/images/footer-logo.svg" alt="AMR YOUSRY" width={144} height={34} unoptimized /></Link>
          <nav aria-label="Footer navigation">{footerContent.links.map((link) => <Link key={link.label} href={link.href}>{link.label}</Link>)}</nav>
        </div>
        <div className="portfolio-footer-bottom">
          <p>{footerContent.copyright}</p>
          <a className="portfolio-icon-credit" href="/icons/contact/credits.txt" target="_blank" rel="noopener noreferrer" aria-label="Icon credits and licenses">Icons by HackerNoon</a>
        </div>
      </Container>
    </footer>
  );
}
