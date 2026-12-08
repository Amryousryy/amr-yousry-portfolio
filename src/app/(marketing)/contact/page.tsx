import type { Metadata } from "next";
import ContactSection from "@/components/sections/contact";
import { getPublishedContactContent } from "@/lib/public-contact-content";

export const metadata: Metadata = {
  title: "Contact",
  alternates: {
    canonical: "https://amryousry.com/contact",
  },
};

export const revalidate = 60;

export default async function ContactPage() {
  const contactData = await getPublishedContactContent();
  return <ContactSection contactData={contactData} headingLevel={1} />;
}
