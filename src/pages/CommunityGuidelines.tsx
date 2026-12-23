import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import PageBreadcrumb from "@/components/PageBreadcrumb";
import { useLanguage } from "@/i18n/LanguageContext";
import { useSEO } from "@/hooks/useSEO";
import {
  LEGAL_EFFECTIVE_DATE,
  LEGAL_ENTITY,
  LEGAL_JURISDICTION,
  LEGAL_EMAILS,
  COMMUNITY_GUIDELINES_PILLARS,
} from "@/content/legalDocuments";

const CommunityGuidelines = () => {
  const { language } = useLanguage();

  useSEO({
    title: "Community Guidelines",
    description:
      "Read QurApp's community etiquette, family-friendly safety standards, AR Digital Niqab privacy pledge, QurAI responsible-use rules, and zero-tolerance moderation policy.",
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
              <p className="text-sm text-muted-foreground mb-2">
                Effective {LEGAL_EFFECTIVE_DATE}
              </p>
              <p className="text-sm text-muted-foreground mb-4">
                {LEGAL_ENTITY} · {LEGAL_JURISDICTION}
              </p>
              <p className="text-muted-foreground leading-relaxed">
                QurApp exists to foster sincere Quranic recitation, authentic Islamic knowledge, and respectful brotherhood and sisterhood. These guidelines apply to all profiles, live Halaqat, Majlis rooms, chats, comments, replays, and QurAI interactions.
              </p>
            </div>

            {language !== "en" && (
              <div className="rounded-xl border border-border bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
                The English text below is the governing version of these Community Guidelines.
              </div>
            )}

            <nav
              aria-label="Table of contents"
              className="rounded-2xl border border-border bg-card/60 p-5"
            >
              <h2 className="text-sm font-semibold uppercase tracking-wider text-foreground mb-3">
                Contents
              </h2>
              <ol className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-sm text-muted-foreground">
                {COMMUNITY_GUIDELINES_PILLARS.map((pillar) => (
                  <li key={pillar.id}>
                    <a
                      href={`#${pillar.id}`}
                      className="hover:text-primary transition-colors"
                    >
                      {pillar.title}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>

            <div className="space-y-6">
              {COMMUNITY_GUIDELINES_PILLARS.map((pillar) => (
                <section
                  key={pillar.id}
                  id={pillar.id}
                  className="scroll-mt-28 rounded-2xl border border-border bg-card/60 p-6 space-y-3"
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
              <p className="leading-relaxed">
                Report abuse in-app anytime. For urgent safety escalations email{" "}
                <a
                  href={`mailto:${LEGAL_EMAILS.safety}`}
                  className="text-primary underline underline-offset-2"
                >
                  {LEGAL_EMAILS.safety}
                </a>
                ; for appeals email{" "}
                <a
                  href={`mailto:${LEGAL_EMAILS.support}`}
                  className="text-primary underline underline-offset-2"
                >
                  {LEGAL_EMAILS.support}
                </a>
                .
              </p>
              <div className="flex flex-wrap gap-3 font-medium shrink-0">
                <Link to="/terms" className="text-primary hover:underline underline-offset-2">
                  Terms of Service
                </Link>
                <Link to="/privacy" className="text-primary hover:underline underline-offset-2">
                  Privacy Policy
                </Link>
                <Link to="/delete-account" className="text-primary hover:underline underline-offset-2">
                  Delete Account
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
