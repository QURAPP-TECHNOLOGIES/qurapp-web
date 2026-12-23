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
  PRIVACY_SECTIONS,
  SUBPROCESSORS,
  RETENTION_SCHEDULE,
} from "@/content/legalDocuments";

const Privacy = () => {
  const { t, language } = useLanguage();

  useSEO({
    title: "Privacy Policy",
    description:
      "Read QurApp's Privacy Policy covering GDPR/UK GDPR/NDPA/CCPA rights, special-category religious data, live audio & on-device AR Digital Niqab privacy, subprocessors, and retention.",
    url: "/privacy",
  });

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="pt-24 pb-16">
        <div className="container max-w-3xl">
          <PageBreadcrumb items={[{ label: t.privacy.title }]} />

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-3">
              {t.privacy.title}
            </h1>
            <p className="text-sm text-muted-foreground mb-2">
              {t.privacy.lastUpdated} {LEGAL_EFFECTIVE_DATE}
            </p>
            <p className="text-sm text-muted-foreground mb-6">
              {LEGAL_ENTITY} · {LEGAL_JURISDICTION}
            </p>

            {language !== "en" && (
              <div className="rounded-xl border border-border bg-muted/50 px-4 py-3 text-sm text-muted-foreground mb-8">
                The English text below is the legally governing version of this Privacy Policy.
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
                {PRIVACY_SECTIONS.map((section) => (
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
              {PRIVACY_SECTIONS.map((section) => (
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

                  {section.id === "subprocessors" && (
                    <div className="overflow-x-auto rounded-xl border border-border mt-4">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-muted/60 text-foreground">
                          <tr>
                            <th className="px-4 py-3 font-semibold">Service Category</th>
                            <th className="px-4 py-3 font-semibold">Purpose</th>
                            <th className="px-4 py-3 font-semibold">Data Categories</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border text-muted-foreground">
                          {SUBPROCESSORS.map((entry) => (
                            <tr key={entry.provider}>
                              <td className="px-4 py-3 font-medium text-foreground align-top">
                                {entry.provider}
                              </td>
                              <td className="px-4 py-3 align-top">{entry.purpose}</td>
                              <td className="px-4 py-3 align-top">{entry.dataCategories}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {section.id === "retention" && (
                    <div className="overflow-x-auto rounded-xl border border-border mt-4">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-muted/60 text-foreground">
                          <tr>
                            <th className="px-4 py-3 font-semibold">Data Category</th>
                            <th className="px-4 py-3 font-semibold">Retention Period</th>
                            <th className="px-4 py-3 font-semibold">Notes</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border text-muted-foreground">
                          {RETENTION_SCHEDULE.map((entry) => (
                            <tr key={entry.category}>
                              <td className="px-4 py-3 font-medium text-foreground align-top">
                                {entry.category}
                              </td>
                              <td className="px-4 py-3 align-top">{entry.retention}</td>
                              <td className="px-4 py-3 align-top">{entry.notes}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              ))}
            </div>

            <div className="mt-12 rounded-2xl border border-border bg-card/60 p-5 space-y-3">
              <p className="font-semibold text-foreground">
                Account Deletion & Data Export
              </p>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Delete your account directly in-app or submit a web deletion request on our{" "}
                <Link
                  to="/delete-account"
                  className="text-primary underline underline-offset-2"
                >
                  Account & Data Deletion page
                </Link>
                . To request a portable copy of your personal data, email{" "}
                <a
                  href={`mailto:${LEGAL_EMAILS.privacy}?subject=Data%20Export%20Request`}
                  className="text-primary underline underline-offset-2"
                >
                  {LEGAL_EMAILS.privacy}
                </a>
                .
              </p>
              <div className="flex flex-wrap gap-4 pt-2 border-t border-border/60 text-sm font-medium">
                <Link
                  to="/terms"
                  className="text-primary hover:underline underline-offset-2"
                >
                  Terms of Service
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

export default Privacy;
