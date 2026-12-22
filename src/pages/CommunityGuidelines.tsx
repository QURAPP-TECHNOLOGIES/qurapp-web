import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import PageBreadcrumb from "@/components/PageBreadcrumb";
import { useSEO } from "@/hooks/useSEO";
import {
  LEGAL_EFFECTIVE_DATE,
  LEGAL_ENTITY,
  LEGAL_EMAILS,
  COMMUNITY_GUIDELINES_PILLARS,
} from "@/content/legalDocuments";

const CommunityGuidelines = () => {
  useSEO({
    title: "Community Guidelines",
    description:
      "Read QurApp's community etiquette, family-friendly safety standards, recording rules, and zero-tolerance moderation policy.",
    url: "/community-guidelines",
  });

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="pt-24 pb-16">
        <div className="container max-w-3xl">
          <PageBreadcrumb items={[{ label: "Community Guidelines" }]} />

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="space-y-8"
          >
            <div>
              <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-3">
                Community Guidelines
              </h1>
              <p className="text-sm text-muted-foreground mb-4">
                Effective {LEGAL_EFFECTIVE_DATE} · {LEGAL_ENTITY}
              </p>
              <p className="text-muted-foreground leading-relaxed">
                QurApp exists to foster sincere Quranic recitation, authentic Islamic knowledge, and respectful brotherhood and sisterhood. These guidelines apply to all profiles, live Halaqat, Majlis rooms, chats, comments, and replays.
              </p>
            </div>

            <div className="space-y-6">
              {COMMUNITY_GUIDELINES_PILLARS.map((pillar) => (
                <section
                  key={pillar.id}
                  id={pillar.id}
                  className="rounded-2xl border border-border bg-card/60 p-6 space-y-3"
                >
                  <h2 className="text-2xl font-semibold text-foreground">
                    {pillar.title}
                  </h2>
                  <p className="text-muted-foreground leading-relaxed">
                    {pillar.summary}
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-2 ps-1">
                    {pillar.rules.map((rule, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {rule}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>

            <div className="rounded-2xl border border-border bg-card/60 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-sm text-muted-foreground">
              <p>
                Report abuse in-app anytime, or email{" "}
                <a
                  href={`mailto:${LEGAL_EMAILS.support}`}
                  className="text-primary underline underline-offset-2"
                >
                  {LEGAL_EMAILS.support}
                </a>{" "}
                for appeals and safety escalations.
              </p>
              <div className="flex flex-wrap gap-3 font-medium shrink-0">
                <Link to="/terms" className="text-primary hover:underline underline-offset-2">
                  Terms
                </Link>
                <Link to="/privacy" className="text-primary hover:underline underline-offset-2">
                  Privacy
                </Link>
              </div>
            </div>
          </motion.div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default CommunityGuidelines;
