import { Container } from "@/components/ui/container";
import { contactContent } from "@/content/contact";
import CommunicationChannels from "./CommunicationChannels";
import type { PublicContactContent } from "@/lib/contact-content-normalizer";

interface ContactSectionProps {
  contactData?: PublicContactContent;
  headingLevel?: 1 | 2;
}

export default function ContactSection({ contactData, headingLevel = 2 }: ContactSectionProps) {
  const Heading = headingLevel === 1 ? "h1" : "h2";
  return (
    <section id="contact" className="mission-contact" aria-labelledby="mission-contact-heading">
      <Container>
        <div className="mission-contact-layout">
          <div className="mission-contact-intro">
            <Heading id="mission-contact-heading" className="mission-contact-title"><span>Start</span><span>Mission</span></Heading>
            <p>Tell me what you’re working on.</p>
          </div>
          <div id="project-inquiry" className="mission-contact-options">
            <CommunicationChannels
              email={contactData?.email}
              whatsappNumber={contactData?.whatsappNumber || contactContent.whatsapp.number}
              socials={contactData?.socials}
            />
          </div>
        </div>
      </Container>
    </section>
  );
}
