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
  TERMS_SECTIONS,
} from "@/content/legalDocuments";

const Terms = () => {
  const { t, language } = useLanguage();

  useSEO({
    title: "Terms of Service",
    description:
      "Read QurApp's Terms of Service covering family-friendly 3+ access, subscriptions, free trials, donations, QurAI disclaimers, community conduct, and governing law.",
    url: "/terms",
  });

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="pt-24 pb-16">
        <div className="container max-w-3xl">
          <PageBreadcrumb items={[{ label: t.terms.title }]} />

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-3">
              {t.terms.title}
            </h1>
            <p className="text-sm text-muted-foreground mb-2">
              {t.terms.lastUpdated} {LEGAL_EFFECTIVE_DATE}
            </p>
            <p className="text-sm text-muted-foreground mb-6">
              {LEGAL_ENTITY} · {LEGAL_JURISDICTION}
            </p>

            {language !== "en" && (
              <div className="rounded-xl border border-border bg-muted/50 px-4 py-3 text-sm text-muted-foreground mb-8">
                The English text below is the legally governing version of these Terms of Service.
              </div>
            )}

            <nav
              aria-label="Table of contents"
              className="rounded-2xl border border-border bg-card/60 p-5 mb-10"
            >
              <h2 className="text-sm font-semibold uppercase tracking-wider text-foreground mb-3">
                Contents
              </h2>
              <ol className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-sm text-muted-foreground">
                {TERMS_SECTIONS.map((section) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className="hover:text-primary transition-colors"
                    >
                      {section.title}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>

            <div className="space-y-9">
              {TERMS_SECTIONS.map((section) => (
                <section
                  key={section.id}
                  id={section.id}
                  className="scroll-mt-28 space-y-3"
                >
                  <h2 className="text-2xl font-semibold text-foreground">
                    {section.title}
                  </h2>
                  {section.paragraphs.map((paragraph, idx) => (
                    <p
                      key={idx}
                      className="text-muted-foreground leading-relaxed"
                    >
                      {paragraph}
                    </p>
                  ))}
                  {section.bullets && section.bullets.length > 0 && (
                    <ul className="list-disc list-inside text-muted-foreground space-y-2 ps-1">
                      {section.bullets.map((bullet, idx) => (
                        <li key={idx} className="leading-relaxed">
                          {bullet}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}
            </div>

            <div className="mt-12 rounded-2xl border border-border bg-card/60 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="text-sm text-muted-foreground space-y-1">
                <p className="font-semibold text-foreground">Related Policies</p>
                <p>
                  Questions? Email{" "}
                  <a
                    href={`mailto:${LEGAL_EMAILS.legal}`}
                    className="text-primary underline underline-offset-2"
                  >
                    {LEGAL_EMAILS.legal}
                  </a>
                  .
                </p>
              </div>
              <div className="flex flex-wrap gap-3 text-sm font-medium">
                <Link
                  to="/privacy"
                  className="text-primary hover:underline underline-offset-2"
                >
                  Privacy Policy
                </Link>
                <Link
                  to="/community-guidelines"
                  className="text-primary hover:underline underline-offset-2"
                >
                  Community Guidelines
                </Link>
                <Link
                  to="/delete-account"
                  className="text-primary hover:underline underline-offset-2"
                >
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

export default Terms;
