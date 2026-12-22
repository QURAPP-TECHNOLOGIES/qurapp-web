import { useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { AlertTriangle, CheckCircle2, Mail, ShieldCheck, Trash2 } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import PageBreadcrumb from "@/components/PageBreadcrumb";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { useSEO } from "@/hooks/useSEO";
import {
  LEGAL_EFFECTIVE_DATE,
  LEGAL_ENTITY,
  LEGAL_EMAILS,
} from "@/content/legalDocuments";

const DeleteAccount = () => {
  const { toast } = useToast();
  const [identifier, setIdentifier] = useState("");
  const [notes, setNotes] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useSEO({
    title: "Account & Data Deletion",
    description:
      "Learn how to permanently delete your QurApp account and personal data in-app or submit a web deletion request.",
    url: "/delete-account",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedIdentifier = identifier.trim();
    if (!trimmedIdentifier || !confirmed) return;

    setIsSubmitting(true);
    try {
      const apiGatewayUrl =
        import.meta.env.VITE_API_URL || "https://api.qurapp.com";
      const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedIdentifier);
      const res = await fetch(`${apiGatewayUrl}/api/v1/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: isEmail ? trimmedIdentifier.split("@")[0] : trimmedIdentifier,
          email: isEmail ? trimmedIdentifier : LEGAL_EMAILS.privacy,
          subject: "Account & Data Deletion Request",
          message: [
            `Account identifier: ${trimmedIdentifier}`,
            notes.trim() ? `Notes: ${notes.trim()}` : null,
            "User confirmed permanent account & data deletion request.",
          ]
            .filter(Boolean)
            .join("\n"),
        }),
      });

      if (!res.ok) {
        throw new Error("Request failed");
      }

      setSubmitted(true);
      setIdentifier("");
      setNotes("");
      setConfirmed(false);
      toast({
        title: "Deletion request submitted",
        description: `Our privacy team will verify ownership and process your request via ${LEGAL_EMAILS.privacy}.`,
      });
    } catch {
      toast({
        variant: "destructive",
        title: "Could not submit online",
        description: `Please email ${LEGAL_EMAILS.privacy} directly from your registered account email.`,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="pt-24 pb-16">
        <div className="container max-w-3xl">
          <PageBreadcrumb items={[{ label: "Account & Data Deletion" }]} />

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="space-y-8"
          >
            <div>
              <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-3">
                Account & Data Deletion
              </h1>
              <p className="text-sm text-muted-foreground">
                Updated {LEGAL_EFFECTIVE_DATE} · {LEGAL_ENTITY}
              </p>
            </div>

            <section className="rounded-2xl border border-border bg-card/60 p-6 space-y-3">
              <div className="flex items-center gap-2.5 text-foreground">
                <Trash2 className="w-5 h-5 text-destructive shrink-0" />
                <h2 className="text-xl font-semibold">
                  Option 1: Instant In-App Deletion (Recommended)
                </h2>
              </div>
              <ol className="list-decimal list-inside text-muted-foreground space-y-2 leading-relaxed">
                <li>Open QurApp and sign in to your account.</li>
                <li>Go to <strong>Profile → Settings → Delete Account</strong>.</li>
                <li>Complete identity verification (Email OTP, Google, or Apple).</li>
                <li>Confirm permanent deletion to immediately remove your account.</li>
              </ol>
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 flex items-start gap-3 text-sm text-foreground">
                <AlertTriangle className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
                <p className="leading-relaxed">
                  <strong>Active subscriptions:</strong> Deleting your QurApp account does not automatically cancel an active Apple App Store or Google Play subscription. Please cancel your subscription in your store settings first to avoid future renewals.
                </p>
              </div>
            </section>

            <section className="rounded-2xl border border-border bg-card/60 p-6 space-y-4">
              <div className="flex items-center gap-2.5 text-foreground">
                <Mail className="w-5 h-5 text-primary shrink-0" />
                <h2 className="text-xl font-semibold">
                  Option 2: Request Deletion on the Web
                </h2>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                If you can no longer access the QurApp app, submit a deletion request below or email{" "}
                <a
                  href={`mailto:${LEGAL_EMAILS.privacy}?subject=Account%20%26%20Data%20Deletion%20Request`}
                  className="text-primary underline underline-offset-2"
                >
                  {LEGAL_EMAILS.privacy}
                </a>{" "}
                from your registered account email. For child/minor accounts, a parent or legal guardian may submit the request.
              </p>

              {submitted ? (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 flex items-start gap-3 text-sm text-foreground">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 mt-0.5 shrink-0" />
                  <p className="leading-relaxed">
                    Your deletion request has been logged. Our privacy team will verify account ownership and follow up promptly (typically within 30 days).
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="delete-identifier"
                      className="text-sm font-medium text-foreground"
                    >
                      Registered Email Address or Username
                    </label>
                    <Input
                      id="delete-identifier"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="you@example.com or @username"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="delete-notes"
                      className="text-sm font-medium text-foreground"
                    >
                      Additional Details (Optional)
                    </label>
                    <Textarea
                      id="delete-notes"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Include details if requesting deletion on behalf of a minor or for a linked account."
                      rows={3}
                    />
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Checkbox
                      id="delete-confirm"
                      checked={confirmed}
                      onCheckedChange={(value) => setConfirmed(value === true)}
                    />
                    <label
                      htmlFor="delete-confirm"
                      className="text-sm text-muted-foreground leading-relaxed cursor-pointer"
                    >
                      I understand that account and personal data deletion is permanent and cannot be undone once verified and processed.
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <Button
                      type="submit"
                      variant="destructive"
                      disabled={!identifier.trim() || !confirmed || isSubmitting}
                    >
                      {isSubmitting ? "Submitting..." : "Submit Deletion Request"}
                    </Button>
                    <Button asChild variant="outline">
                      <a
                        href={`mailto:${LEGAL_EMAILS.privacy}?subject=Account%20%26%20Data%20Deletion%20Request`}
                      >
                        Email {LEGAL_EMAILS.privacy}
                      </a>
                    </Button>
                  </div>
                </form>
              )}
            </section>

            <section className="space-y-4">
              <div className="flex items-center gap-2.5 text-foreground">
                <ShieldCheck className="w-5 h-5 text-primary shrink-0" />
                <h2 className="text-2xl font-semibold">
                  What Is Deleted vs. Retained
                </h2>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-border bg-card/50 p-5 space-y-2">
                  <h3 className="font-semibold text-foreground">Permanently Deleted</h3>
                  <ul className="list-disc list-inside text-sm text-muted-foreground space-y-1.5 leading-relaxed">
                    <li>Profile details, email, phone, and username</li>
                    <li>Bookmarks, reading history, streaks, and goals</li>
                    <li>Private journal reflections and custom folders</li>
                    <li>Authentication sessions, push tokens, and room memberships</li>
                  </ul>
                </div>
                <div className="rounded-xl border border-border bg-card/50 p-5 space-y-2">
                  <h3 className="font-semibold text-foreground">Temporarily or Legally Retained</h3>
                  <ul className="list-disc list-inside text-sm text-muted-foreground space-y-1.5 leading-relaxed">
                    <li>Encrypted infrastructure backups expire within up to 30 days</li>
                    <li>Statutory billing, tax, and donation records (5–7 years)</li>
                    <li>Anonymized/rotated security and abuse-prevention logs (30–90 days)</li>
                  </ul>
                </div>
              </div>
              <p className="text-sm text-muted-foreground">
                For full details, see our{" "}
                <Link to="/privacy" className="text-primary underline underline-offset-2">
                  Privacy Policy
                </Link>{" "}
                and{" "}
                <Link to="/terms" className="text-primary underline underline-offset-2">
                  Terms of Service
                </Link>
                .
              </p>
            </section>
          </motion.div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default DeleteAccount;
