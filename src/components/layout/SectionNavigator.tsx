"use client";

import { useEffect, useState } from "react";
import { Camera, Clapperboard, Layers, UserRound, Send } from "lucide-react";

const destinations = [
  { id: "studio", label: "Studio", icon: Camera },
  { id: "projects", label: "Work", icon: Clapperboard },
  { id: "services", label: "Services", icon: Layers },
  { id: "about", label: "Profile", icon: UserRound },
  { id: "contact", label: "Contact", icon: Send },
];

export function SectionNavigator() {
  const [active, setActive] = useState("studio");

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      const current = entries.find((entry) => entry.isIntersecting);
      if (current) setActive(current.target.id);
    }, { rootMargin: "-15% 0px -55% 0px", threshold: 0 });
    destinations.forEach(({ id }) => {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    });
    return () => observer.disconnect();
  }, []);

  return (
    <nav className="section-navigator" aria-label="Explore the portfolio">
      {destinations.map(({ id, label, icon: Icon }) => (
        <a key={id} href={`#${id}`} aria-current={active === id ? "location" : undefined}>
          <Icon size={16} aria-hidden="true" /><span>{label}</span>
        </a>
      ))}
    </nav>
  );
}
