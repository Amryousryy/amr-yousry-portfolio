import { socialLinksArray } from "@/data/social-links";

export const contactContent = {
  heading: "START\nMISSION",
  subheading: "Tell me what you’re working on.",
  availability: "Usually responds within 24 hours — WhatsApp is the fastest route.",
  form: {
    labels: {
      name: "Name",
      email: "Email",
      service: "Service",
      message: "Project details",
      submit: "Start Project",
    },
    placeholders: {
      name: "Your name",
      email: "your@email.com",
      message: "Project overview, timeline and deliverables",
    },
    services: [
      "Creative Direction",
      "Brand Identity",
      "Video Editing",
      "Motion Graphics",
      "UX/UI Design",
      "AI Ads",
      "Other",
    ],
  },
  socials: socialLinksArray,
  whatsapp: {
    label: "DIRECT MESSAGE",
    number: "201021213533",
  },
};
