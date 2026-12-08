import { Container } from "@/components/ui/container";

const steps = [
  { title: "The brief", description: "Your idea, your audience and what the project needs to achieve." },
  { title: "Creative direction", description: "A visual approach and a clear plan before production begins." },
  { title: "Production", description: "Design, filming and motion, shaped around the story and the platform." },
  { title: "Final delivery", description: "The finished work, prepared in the formats your project needs." },
];

export function WorkflowSection() {
  return (
    <section className="workflow-section" aria-labelledby="workflow-heading">
      <Container>
        <p className="portfolio-kicker">Working together</p>
        <h2 id="workflow-heading" className="portfolio-heading">From your idea<br />to the final frame.</h2>
        <ol className="workflow-steps">
          {steps.map((step) => (
            <li key={step.title}>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
