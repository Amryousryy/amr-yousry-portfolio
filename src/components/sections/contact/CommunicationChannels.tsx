"use client";

import { ContactPixelIcon, type ContactIconName } from "@/components/ui/ContactPixelIcon";
import { contactContent } from "@/content/contact";
import type { SocialLinkItem } from "@/lib/contact-content-normalizer";
import { trackEvent } from "@/lib/tracker";
import { event } from "@/lib/analytics";

interface CommunicationChannelsProps {
  email?: string;
  whatsappNumber?: string;
  socials?: SocialLinkItem[];
}

const socialIconNames = new Set<ContactIconName>(["ig", "be", "fb", "in"]);

export default function CommunicationChannels({ email, whatsappNumber, socials }: CommunicationChannelsProps) {
  const contactEmail = email || "amryousryy@gmail.com";
  const whatsapp = whatsappNumber || contactContent.whatsapp.number;
  const channels = [
    { label: "WhatsApp", description: "Discuss your project", href: `https://wa.me/${whatsapp}`, icon: "whatsapp", event: "whatsapp_click", external: true },
    { label: "Email", description: contactEmail, href: `mailto:${contactEmail}`, icon: "email", event: "email_click", external: false },
  ] as const;

  return (
    <div className="mission-channels">
      <div className="mission-direct-channels">
        {channels.map((channel) => (
          <a key={channel.label} href={channel.href} className="mission-channel-card"
            target={channel.external ? "_blank" : undefined} rel={channel.external ? "noopener noreferrer" : undefined}
            onClick={() => { trackEvent(channel.event, { path: window.location.pathname }); event(channel.event, { path: window.location.pathname }); }}>
            <span className="mission-channel-icon"><ContactPixelIcon name={channel.icon} /></span>
            <span className="mission-channel-copy"><span>{channel.label}</span><small>{channel.description}</small></span>
          </a>
        ))}
      </div>
      <div className="mission-social-channels" aria-label="Social profiles">
        {(socials || contactContent.socials).map((social) => (
          <a key={social.label} href={social.href} target="_blank" rel="noopener noreferrer" className="mission-social-link">
            {socialIconNames.has(social.icon as ContactIconName) && <span className="mission-social-icon"><ContactPixelIcon name={social.icon as ContactIconName} /></span>}
            <span>{social.label}</span>
          </a>
        ))}
      </div>
    </div>
  );
}
