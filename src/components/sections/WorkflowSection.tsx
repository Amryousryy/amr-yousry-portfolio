"use client";

import { useState } from "react";
import { ArrowUpRight, Plus, Minus, Check } from "lucide-react";
import Link from "next/link";
import { Container } from "@/components/ui/container";

const steps = [
  { title: "Start with the right questions.", label: "The brief", description: "We define the audience, the message and the purpose of the project. The scope and deliverables grow from what the work needs to achieve.", output: "A shared brief and a clear scope" },
  { title: "Give the idea a visual direction.", label: "Creative direction", description: "References, concepts and a visual approach establish how the work should look and feel before production begins.", output: "An agreed creative approach" },
  { title: "Build it, frame by frame.", label: "Production", description: "Design, filming, editing and animation bring the direction to life. Feedback helps shape the work as it develops.", output: "Work in progress for review" },
  { title: "Ready for the real world.", label: "Final delivery", description: "The final work is prepared for the agreed platforms, with the formats and versions your project needs.", output: "Finished assets, ready to use" },
];

export function WorkflowSection() {
  const [active, setActive] = useState<number | null>(0);
  return (
    <section className="workflow-section workflow-experience" aria-labelledby="workflow-heading">
      <Container>
        <div className="workflow-layout">
          <div className="workflow-introduction"><p className="portfolio-kicker">How we get there</p><h2 id="workflow-heading">A clear path.<br /><span>A better result.</span></h2><p>Good collaboration gives ambitious ideas room to grow. Here is how we take yours from a conversation to the finished work.</p><Link href="/#contact">Start a conversation <ArrowUpRight size={17} aria-hidden="true" /></Link></div>
          <ol className="workflow-accordion">
            {steps.map((step, index) => <li key={step.label}>
              <button type="button" aria-expanded={active === index} aria-controls={`workflow-panel-${index}`} onClick={() => setActive(active === index ? null : index)}>
                <span className="workflow-step-number">0{index + 1}</span><span>{step.label}</span>{active === index ? <Minus size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
              </button>
              <div id={`workflow-panel-${index}`} hidden={active !== index} className="workflow-panel"><h3>{step.title}</h3><p>{step.description}</p><span><Check size={14} aria-hidden="true" />{step.output}</span></div>
            </li>)}
          </ol>
        </div>
      </Container>
    </section>
  );
}
