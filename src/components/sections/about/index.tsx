import { Container } from "@/components/ui/container";
import { aboutContent as staticAboutContent } from "@/content/about";
import { normalizeAboutContent, type PublicAboutContent } from "@/lib/about-content-normalizer";
import ProfileDetails from "./ProfileDetails";
import CharacterSelector from "./CharacterSelector";

export default function AboutSection({ aboutData }: { aboutData?: PublicAboutContent }) {
  const normalized = normalizeAboutContent(aboutData, staticAboutContent);
  // The reviewed biography is versioned with this design; CMS facts and skills remain live.
  const content = { ...normalized, story: staticAboutContent.story.slice(0, 2) };

  return (
    <section id="about" className="player-profile" aria-labelledby="player-profile-heading">
      <Container>
        <header className="player-profile-header">
          <h2 id="player-profile-heading">Player profile</h2>
        </header>
        <div className="player-profile-layout">
          <ProfileDetails content={content} />
          <aside className="player-character-panel" aria-label="Choose Amr’s character appearance">
            <div className="player-character-heading"><span>Character select</span></div>
            <div className="player-character-stage"><CharacterSelector /></div>
          </aside>
        </div>
      </Container>
    </section>
  );
}
