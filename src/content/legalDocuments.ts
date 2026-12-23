export const LEGAL_EFFECTIVE_DATE = "December 23, 2026";
export const LEGAL_ENTITY = "QURAPP TECHNOLOGIES LTD";
export const LEGAL_JURISDICTION = "Federal Republic of Nigeria";

export const LEGAL_EMAILS = {
  legal: "legal@qurapp.com",
  privacy: "privacy@qurapp.com",
  support: "support@qurapp.com",
  safety: "safety@qurapp.com",
} as const;

export const LEGAL_URLS = {
  home: "https://qurapp.com",
  terms: "https://qurapp.com/terms",
  privacy: "https://qurapp.com/privacy",
  communityGuidelines: "https://qurapp.com/community-guidelines",
  deleteAccount: "https://qurapp.com/delete-account",
  donate: "https://qurapp.com/donate",
} as const;

export interface LegalSection {
  id: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface SubprocessorEntry {
  provider: string;
  purpose: string;
  dataCategories: string;
}

export interface RetentionEntry {
  category: string;
  retention: string;
  notes: string;
}

export interface GuidelinePillar {
  id: string;
  title: string;
  summary: string;
  rules: string[];
}

export const TERMS_SECTIONS: LegalSection[] = [
  {
    id: "agreement",
    title: "1. Agreement to Terms & Entity Identity",
    paragraphs: [
      `These Terms of Service ("Terms") form a legally binding agreement between you and ${LEGAL_ENTITY}, a company registered in the ${LEGAL_JURISDICTION} ("QurApp", "we", "us", or "our"), governing your access to and use of the QurApp mobile, desktop, and web applications, live audio rooms, digital library, QurAI companion, and related websites including ${LEGAL_URLS.home} (collectively, the "Service").`,
      "By creating an account, accessing, or using the Service, you agree to be bound by these Terms and our Privacy Policy. If you do not agree, do not use the Service. Where translated versions of these Terms are displayed for convenience, the English version is the legally authoritative text.",
    ],
  },
  {
    id: "eligibility",
    title: "2. Family-Friendly Access (3+) & Parental or Guardian Consent",
    paragraphs: [
      "QurApp is designed as a family-friendly Islamic learning and Quranic companion suitable for learners aged 3+. However, children and minors require appropriate adult involvement:",
    ],
    bullets: [
      "If you are under 13 years of age (or under the applicable digital age of consent in your country, such as 13–16 in the EEA/UK, or under 18 where parental consent is required under Nigeria's Data Protection Act (NDPA)), you may only create an account or use interactive social, chat, or live audio room features with the verifiable permission and active supervision of a parent or legal guardian.",
      "Parents and legal guardians who allow a minor to use QurApp are responsible for supervising the minor's activity and agree to these Terms on the minor's behalf.",
      "QurApp never displays third-party behavioral advertising, never sells personal data, and sets tracking off across our platform.",
    ],
  },
  {
    id: "accounts",
    title: "3. User Accounts & Passwordless Security",
    paragraphs: [
      "To access personalized sync, community rooms, or Premium features, you must maintain an account using accurate and up-to-date information. QurApp uses passwordless authentication—such as one-time email verification codes (OTP), Google Sign-In, or Sign in with Apple.",
    ],
    bullets: [
      "You are responsible for safeguarding access to your email inbox, connected Google or Apple accounts, and any signed-in devices or active sessions.",
      "Do not share one-time verification codes or transfer your account to another person. You may review and revoke active sessions or permanently delete your account at any time in Profile Settings.",
      "Notify us promptly at support@qurapp.com if you suspect unauthorized access to your account.",
    ],
  },
  {
    id: "spiritual-purpose",
    title: "4. Core Free Access & Educational Purpose",
    paragraphs: [
      "All core spiritual elements of QurApp—including Quranic texts, translations, recitation audio playback, and public Khatmah circles—remain free of charge and 100% free of commercial advertisements.",
      "Quranic texts, translations, tafsir excerpts, hadith collections, and classical books are provided for educational and spiritual study. While we strive for scholarly accuracy and source integrity, QurApp does not issue formal religious rulings (fatwas). Please consult qualified, certified Islamic scholars for personal religious guidance.",
    ],
  },
  {
    id: "qurai-and-scholars",
    title: "5. QurAI (AI Companion) & Scholar Verification Disclaimers",
    paragraphs: [
      "QurAI is an automated artificial intelligence study assistant grounded in curated Islamic reference materials to help users explore concepts, recitation, and reading plans.",
    ],
    bullets: [
      "AI-generated outputs may occasionally contain inaccuracies, omissions, or outdated context. QurAI does not issue binding fatwas, nor does it provide legal, medical, psychological, or financial advice. Always verify important rulings with qualified scholars.",
      "Verified Scholar badges indicate that an account completed QurApp's credential and identity review process. Verification does not make the scholar an employee, agent, or official spokesperson of QurApp, and opinions expressed in live sessions belong solely to the speaker.",
    ],
  },
  {
    id: "ugc-and-recordings",
    title: "6. User-Generated Content, Live Audio & Cloud Recordings",
    paragraphs: [
      "You retain ownership of content you submit—including profile details, comments, chat messages, reflections, and audio spoken during live Halaqat or Majlis rooms (\"User Content\").",
    ],
    bullets: [
      "By posting or broadcasting User Content publicly or within shared rooms, you grant QurApp a non-exclusive, worldwide, royalty-free license solely to host, store, stream, transcode, index, display, and distribute that content as needed to operate, moderate, and improve the Service.",
      "Room hosts who enable Cloud Session Recording must inform participants before recording begins and respect participant privacy. Replays may remain accessible to eligible viewers until deleted by the host, removed upon account closure, or taken down by moderation.",
      "Private journals and personal notes remain private to your account unless you explicitly choose to share them.",
    ],
  },
  {
    id: "community-conduct",
    title: "7. Community Conduct, Zero-Tolerance Abuse & Moderation",
    paragraphs: [
      `By using interactive features, you agree to comply with our Community Guidelines at ${LEGAL_URLS.communityGuidelines}. We maintain a zero-tolerance policy for objectionable content and abusive behavior.`,
    ],
    bullets: [
      "Prohibited conduct includes harassment, bullying, hate speech, sectarian incitement, sexual or explicit content, extremist promotion, defamation, spam, fraud, impersonation of scholars or staff, unauthorized recording, or unlawful material.",
      "Users can mute, block, or report objectionable content and abusive participants directly in-app. Our moderation team reviews reports promptly and targets initial action within 24 hours.",
      "We may remove content, revoke room privileges, or suspend or terminate accounts that violate these Terms or endanger community safety.",
    ],
  },
  {
    id: "intellectual-property",
    title: "8. App License, Intellectual Property & Copyright Notices",
    paragraphs: [
      `Subject to these Terms, ${LEGAL_ENTITY} grants you a limited, personal, non-exclusive, non-transferable, revocable license to install and use QurApp for personal, non-commercial purposes. The QurApp software, trademarks, visual assets, and original editorial compilations remain the property of ${LEGAL_ENTITY} or its licensors.`,
    ],
    bullets: [
      "You may not copy, modify, resell, rent, scrape, reverse engineer, decompile, or attempt to extract source code from the Service, except where expressly permitted by applicable law.",
      "If you believe content hosted on QurApp infringes your copyright, send a written takedown notice identifying the work, location on the Service, and your contact details to legal@qurapp.com.",
    ],
  },
  {
    id: "subscriptions",
    title: "9. QurApp Premium Subscriptions, Free Trials & Auto-Renewal",
    paragraphs: [
      "QurApp Premium is an optional monthly or yearly patron membership that unlocks enhanced productivity tools and helps fund global audio infrastructure, cloud hosting, and scholarly digitization.",
    ],
    bullets: [
      "Free Trials: Eligible first-time subscribers may receive a 7-day free trial on applicable annual plans. Any unused portion of a free trial is forfeited when you purchase a subscription before the trial ends, where applicable.",
      "Auto-Renewal & Billing: Subscriptions automatically renew at the end of each billing cycle unless canceled at least 24 hours before the renewal date. Your payment method (Apple ID, Google Play, or authorized web payment checkout) will be charged for renewal within 24 hours prior to the end of the current period.",
      "Cancellation: Manage or cancel anytime via Apple ID Subscription Settings (iOS), Google Play Subscriptions (Android), or your web billing portal. Deleting your QurApp account does not automatically cancel an active Apple App Store or Google Play subscription.",
      "Price Changes & Refunds: We provide advance notice of subscription price changes in accordance with platform rules. Refunds are handled directly by Apple App Store, Google Play, or our authorized web payment processor under their respective policies and applicable consumer law.",
    ],
  },
  {
    id: "donations",
    title: "10. Voluntary Donations & Community Support",
    paragraphs: [
      `Optional support contributions made via ${LEGAL_URLS.donate} (via our authorized payment processors or official company bank accounts) directly support cloud servers, live audio streaming, and engineering operations to keep QurApp ad-free.`,
      `Unless expressly stated in writing for a specific registered campaign, donations and support contributions are voluntary, non-refundable payments to ${LEGAL_ENTITY} and are not tax-deductible charitable donations or formal Zakat distribution.`,
    ],
  },
  {
    id: "platform-terms",
    title: "11. Apple App Store & Third-Party Platform Terms",
    paragraphs: [
      `These Terms are concluded solely between you and ${LEGAL_ENTITY}, not with Apple Inc. or Google LLC. ${LEGAL_ENTITY} is solely responsible for the Service and its content.`,
    ],
    bullets: [
      "Apple has no obligation to provide maintenance, support, warranty fulfillment, or product-liability claim handling for the iOS app. If the app fails to conform to an applicable warranty, you may notify Apple for a refund of any purchase price paid through the App Store; to the maximum extent permitted by law, Apple has no other warranty obligation.",
      "For iOS users, Apple Inc. and its subsidiaries are third-party beneficiaries of these Terms and may enforce these Terms against you upon your acceptance.",
    ],
  },
  {
    id: "liability",
    title: "12. Disclaimers & Limitation of Liability",
    paragraphs: [
      "To the maximum extent permitted by applicable law, the Service is provided \"as is\" and \"as available\" without warranties of any kind, whether express, implied, or statutory, including implied warranties of merchantability, fitness for a particular purpose, or uninterrupted availability.",
      `To the extent permitted by law, ${LEGAL_ENTITY} will not be liable for indirect, incidental, special, consequential, or punitive damages, or loss of profits, data, or goodwill. Our aggregate liability for claims arising out of or relating to the Service will not exceed the greater of (a) the total amounts you paid to ${LEGAL_ENTITY} in the 12 months preceding the claim, or (b) USD $100 (or equivalent local currency). Nothing in these Terms limits liability for fraud, gross negligence, death or personal injury caused by negligence, or mandatory consumer rights that cannot legally be excluded.`,
    ],
  },
  {
    id: "termination",
    title: "13. Termination & Changes to Terms",
    paragraphs: [
      `You may stop using QurApp and permanently delete your account at any time via Profile Settings → Delete Account or by visiting ${LEGAL_URLS.deleteAccount}. We may suspend or terminate access for material violations of these Terms, fraud, legal compliance, or community safety.`,
      "We may update these Terms periodically. Material changes will be communicated via in-app notice, email, or an updated Effective Date on this page. Continued use after updated Terms take effect constitutes acceptance.",
    ],
  },
  {
    id: "governing-law",
    title: "14. Governing Law, Dispute Resolution & Contact",
    paragraphs: [
      `These Terms are governed by the laws of the ${LEGAL_JURISDICTION}, without prejudice to any mandatory consumer protection laws that apply in your country of residence. Before initiating formal proceedings, you agree to contact us at ${LEGAL_EMAILS.legal} so both parties can seek an amicable resolution within 30 days.`,
      `If any provision of these Terms is held unenforceable, the remaining provisions remain in full force. These Terms, together with our Privacy Policy and Community Guidelines, constitute the entire agreement regarding the Service. Contact: ${LEGAL_EMAILS.legal} (legal) or ${LEGAL_EMAILS.support} (general support).`,
    ],
  },
];

export const PRIVACY_SECTIONS: LegalSection[] = [
  {
    id: "commitment",
    title: "1. Data Controller & Ethical Privacy Commitment",
    paragraphs: [
      `${LEGAL_ENTITY}, registered in the ${LEGAL_JURISDICTION}, is the data controller responsible for personal data processed through QurApp, ${LEGAL_URLS.home}, and related services.`,
      "QurApp is built on ethical data governance and spiritual serenity. We never sell your personal data, never share it for cross-context behavioral advertising, and never embed third-party ad networks. App tracking is disabled (NSPrivacyTracking = false).",
    ],
  },
  {
    id: "data-collected",
    title: "2. Data We Collect & Optional Permissions",
    paragraphs: [
      "We collect only the minimum data needed to operate, secure, and synchronize your learning and community experience:",
    ],
    bullets: [
      "Account & Identity Data: Email address, phone number (if provided), display name, username, optional date of birth, optional gender, profile image, preferred language, country/region code, and authentication identifiers (Email OTP, Google Sign-In, Sign in with Apple).",
      "Spiritual Learning & Religious Data (Special Category Data): Quran reading progress, bookmarks, memorization goals, streak metrics, recitation preferences, Islamic affiliation (if provided), and private reflection journals. Under GDPR Art. 9, UK GDPR, Nigeria's NDPA, and similar laws, religious-related data may constitute sensitive/special-category personal data and is processed only with your explicit consent to provide the features you request.",
      "Social, Live Audio & Recording Data: Room memberships, follows, public chat messages, moderation reports, real-time audio streams in live audio and video rooms, and cloud session replays when a room host enables recording.",
      "QurAI Prompts & Voice Input: Text questions or speech-to-text transcripts you submit to QurAI or recitation/voice tools.",
      "Camera & On-Device AR Digital Niqab: Camera access is strictly optional for 1-on-1 private study sessions with Digital Niqab AR privacy protection. Facial mesh and AR overlay rendering run strictly on-device; we do not extract, store, transmit, or sell biometric templates or use camera feeds for biometric identification.",
      "Location & Regional Country Detection: Optional GPS/coarse location for Prayer Times, Qibla direction, and nearby recommendations. To provide accurate default region and purchasing-power pricing without prompting for GPS, we read an approximate country code from network edge headers via our API (and an optional HTTPS IP geolocation fallback for Prayer Times if you decline GPS).",
      "Contacts (Optional): If you opt in to find friends, contacts are queried solely to match existing QurApp users and raw address books are not stored or shared with third parties.",
      "Billing & Support Records: Subscription plan status, store transaction tokens/receipts, donation confirmation references, and support correspondence. Payment card numbers are processed solely by Apple, Google, or our authorized payment processors and never touch QurApp servers.",
      "Diagnostics & Web Telemetry: Device type, OS/app version, crash reports, performance traces, and privacy-preserving aggregate web analytics.",
    ],
  },
  {
    id: "legal-bases",
    title: "3. How We Use Data & Legal Bases (GDPR / UK GDPR / NDPA)",
    paragraphs: [
      "Where data protection laws require a lawful basis, we rely on:",
    ],
    bullets: [
      "Performance of a Contract: Creating your account, syncing reading progress, delivering live audio rooms, managing Premium subscriptions, and sending OTP sign-in codes.",
      "Explicit Consent: Processing optional religious/spiritual profile attributes, private journal reflections, microphone/camera/location/contacts permissions, push notifications, and QurAI voice inputs. You may withdraw consent at any time in device settings or Profile Settings.",
      "Legitimate Interests: Securing accounts, enforcing Community Guidelines, preventing spam/abuse, diagnosing crashes, and improving reliability.",
      "Legal Obligation: Retaining required tax, payment, accounting, and compliance records or responding to lawful court orders.",
    ],
  },
  {
    id: "ai-processing",
    title: "4. AI Processing (QurAI & Transcription)",
    paragraphs: [
      "When you ask QurAI a question or trigger voice transcription, your prompt and minimal conversational context are securely transmitted to vetted third-party AI language processing and speech-to-text providers bound by strict data-protection commitments solely to generate your response.",
      "Please avoid sharing sensitive personal identifiers (such as full addresses, government IDs, or financial numbers) inside AI chats. We do not sell QurAI conversations or use them to serve advertisements.",
    ],
  },
  {
    id: "subprocessors",
    title: "5. Third-Party Subprocessors & Infrastructure",
    paragraphs: [
      "We share personal data only with vetted third-party service providers across the categories below, each bound by confidentiality, data-processing, and security obligations. Where required by applicable law, a current list of specific subprocessors is available upon request at privacy@qurapp.com.",
    ],
  },
  {
    id: "cookies-storage",
    title: "6. Cookies & Local Device Storage",
    paragraphs: [
      "QurApp does not use third-party advertising or cross-site tracking cookies.",
    ],
    bullets: [
      "Mobile & Desktop Apps: We store encrypted authentication tokens in OS-level secure storage (OS Keychain / Keystore), local offline Quran and bookmark caches, and device preference storage for language, theme, and font size.",
      "Website (qurapp.com): We use essential browser localStorage for language and session preferences, plus privacy-preserving, cookieless aggregate web analytics.",
    ],
  },
  {
    id: "security",
    title: "7. Cloud Synchronization & Security",
    paragraphs: [
      "All network communication is encrypted in transit using HTTPS/TLS. Authentication uses short-lived JWTs and rotating refresh tokens, billing notifications are cryptographically verified (payment webhooks and store transaction signatures), and administrative tools enforce role-based access controls.",
      "No internet service is 100% immune to risk; if a security breach affecting your personal data occurs, we will notify affected users and relevant regulators as required by applicable law.",
    ],
  },
  {
    id: "retention",
    title: "8. Data Retention Schedule",
    paragraphs: [
      "We retain personal data only for as long as necessary for the purposes described in this Policy or to meet legal obligations:",
    ],
  },
  {
    id: "international-transfers",
    title: "9. International Data Transfers",
    paragraphs: [
      "QurApp serves a global community across 16 languages. Your data may be processed on servers outside your country of residence (including the EU, United States, and other regions where our authorized service providers operate).",
      "Where required by law (including GDPR, UK GDPR, and Nigeria's NDPA), we rely on recognized cross-border safeguards such as European Commission Standard Contractual Clauses (SCCs), adequacy frameworks, and strong technical encryption.",
    ],
  },
  {
    id: "children",
    title: "10. Children's & Family Privacy (3+ with Guardian Consent)",
    paragraphs: [
      "QurApp is family-friendly and suitable for learners aged 3+ with appropriate adult oversight. We do not serve behavioral ads, sell personal data, or track minors across apps or websites.",
      `If a child is under 13 (or the local digital age of consent, such as 13–16 in the EEA/UK, or requires guardian consent under the NDPA), a parent or legal guardian should oversee account creation and supervise interactive live rooms. Parents or guardians may review or request immediate deletion of a child's account and data via ${LEGAL_EMAILS.privacy} or ${LEGAL_URLS.deleteAccount}.`,
    ],
  },
  {
    id: "rights",
    title: "11. Your Privacy Rights (Global, GDPR, CCPA/CPRA, NDPA & PDPL)",
    paragraphs: [
      "Depending on where you live, you have the right to access, correct, delete, restrict, or object to the processing of your personal data, and to withdraw consent without affecting prior lawful processing.",
    ],
    bullets: [
      `Permanent Account Deletion: Delete your account and associated personal data anytime in-app via Profile Settings → Delete Account, or online via ${LEGAL_URLS.deleteAccount}.`,
      `Data Export (Portability): Request a portable copy of your personal data by emailing ${LEGAL_EMAILS.privacy} from your registered account email. We verify identity and fulfill requests within statutory timelines (typically within 30 days).`,
      "California (CCPA/CPRA) Notice: We do not \"sell\" or \"share\" personal information for cross-context behavioral advertising and will never discriminate against you for exercising your privacy rights.",
      "Supervisory Authority Complaints: EEA/UK, Nigerian, Saudi, and other residents may lodge a complaint with their local data protection authority (such as the Nigeria Data Protection Commission (NDPC), UK ICO, or relevant EU DPA).",
    ],
  },
  {
    id: "updates",
    title: "12. Changes to This Privacy Policy",
    paragraphs: [
      "We may update this Privacy Policy as features evolve or legal requirements change. Material updates will be communicated in-app or by email, with the Effective Date updated at the top of this page.",
    ],
  },
  {
    id: "contact",
    title: "13. Contacting Our Privacy Team",
    paragraphs: [
      `For privacy questions, data exports, guardian deletion requests, or regulatory inquiries, contact ${LEGAL_ENTITY} at ${LEGAL_EMAILS.privacy}. For legal/DMCA matters use ${LEGAL_EMAILS.legal}, and for general app help use ${LEGAL_EMAILS.support}.`,
    ],
  },
];

export const SUBPROCESSORS: SubprocessorEntry[] = [
  {
    provider: "Cloud Infrastructure, Storage & Content Delivery",
    purpose: "Content delivery, book/audio object storage, network security, approximate edge country detection",
    dataCategories: "IP address (network edge), approximate country code, media requests",
  },
  {
    provider: "Real-Time Audio & Video Streaming",
    purpose: "Live audio/video rooms (Halaqat, Majlis, 1-on-1 study)",
    dataCategories: "Room participant IDs, real-time audio/video streams, connection quality metrics",
  },
  {
    provider: "Apple App Store & Google Play",
    purpose: "Mobile in-app subscription billing & receipt verification",
    dataCategories: "Subscription status, store transaction tokens",
  },
  {
    provider: "Authorized Web Payment & Contribution Processors",
    purpose: "Web subscriptions & voluntary mission support (card, bank transfer, digital payment methods)",
    dataCategories: "Customer email, amount, currency, billing status (no raw card storage on QurApp)",
  },
  {
    provider: "AI Language Processing & Speech Transcription",
    purpose: "QurAI educational assistant & optional voice transcription",
    dataCategories: "Submitted prompts, minimal chat context, voice transcripts",
  },
  {
    provider: "Push Notification & Transactional Messaging Delivery",
    purpose: "Optional push alerts (prayer reminders, live sessions) and OTP/transactional emails",
    dataCategories: "Device push tokens, email address, user ID, notification preferences",
  },
  {
    provider: "Sign in with Apple & Google Sign-In",
    purpose: "Optional third-party OAuth authentication",
    dataCategories: "Verified email address, display name, OAuth subject ID",
  },
  {
    provider: "Crash Diagnostics, Web Hosting & Cookieless Analytics",
    purpose: "Application crash reporting, web hosting, and aggregate privacy-preserving web metrics",
    dataCategories: "Error stack traces, device/OS version, anonymized aggregate performance metrics",
  },
  {
    provider: "HTTPS Approximate Geolocation Services",
    purpose: "Optional approximate Prayer Times lookup when GPS is declined",
    dataCategories: "IP address (transient lookup), approximate city/country/timezone",
  },
];

export const RETENTION_SCHEDULE: RetentionEntry[] = [
  {
    category: "Active Account & Learning Progress",
    retention: "Duration of account",
    notes: "Accessible and editable until you remove content or delete your account.",
  },
  {
    category: "Deleted Account & Personal Data",
    retention: "Immediate purge; backups ≤ 30 days",
    notes: "Primary profile, journals, goals, bookmarks, and auth tokens deleted upon confirmation.",
  },
  {
    category: "Cloud Session Recordings & Replays",
    retention: "Until deleted or closed",
    notes: "Removed when deleted by the room host, upon host account deletion, or via moderation.",
  },
  {
    category: "Billing, Tax & Donation Records",
    retention: "5–7 years (statutory)",
    notes: "Minimum financial audit records retained strictly to comply with tax and accounting law.",
  },
  {
    category: "Security, Moderation & Crash Logs",
    retention: "30–90 days",
    notes: "Short-lived diagnostics and abuse-prevention logs rotated automatically.",
  },
];

export const COMMUNITY_GUIDELINES_PILLARS: GuidelinePillar[] = [
  {
    id: "respect",
    title: "1. Respectful Engagement (Adab)",
    summary:
      "QurApp is a sanctuary for Quranic recitation, reflection, and learning across cultures and schools of thought.",
    rules: [
      "Speak with courtesy, humility, and patience in live audio rooms, chat, and comments.",
      "Disagree respectfully on scholarly matters—zero sectarian attacks, mockery, or insults.",
      "Do not harass, intimidate, bully, or target any member or scholar.",
    ],
  },
  {
    id: "safety-privacy",
    title: "2. Safety, Privacy & Minors",
    summary:
      "Protect the privacy, dignity, and safety of every learner—including children and families using QurApp (3+).",
    rules: [
      "Never share someone else's private contact details, images, voice clips, or personal information without permission.",
      "Room hosts enabling Cloud Session Recording must notify participants before recording starts.",
      "Respect the mutual no-screenshot and no-recording pledge in private 1-on-1 study sessions, including sessions using on-device AR Digital Niqab privacy protection.",
      "Keep all content family-friendly; sexual, violent, exploitative, or unsafe behavior results in immediate removal.",
    ],
  },
  {
    id: "integrity",
    title: "3. Authentic Knowledge & Integrity",
    summary:
      "Preserve trust in Quranic texts, verified scholarship, and community circles.",
    rules: [
      "Do not impersonate verified scholars, QurApp moderators, or other community members.",
      "Avoid sharing deliberately fabricated quotes, misleading religious claims, scams, or spam.",
      "Use QurAI respectfully for study and reflection; do not attempt to generate abusive, hateful, or deceptive content, and use the in-app Report button to flag inaccurate citations or unsafe outputs.",
      "Attribute classical works and quotations accurately and respect copyright.",
    ],
  },
  {
    id: "zero-tolerance",
    title: "4. Zero-Tolerance Enforcement & Appeals",
    summary:
      "We enforce a strict zero-tolerance policy against objectionable content and abusive conduct.",
    rules: [
      "Use built-in Mute, Block, and Report tools inside any profile, chat, or live room.",
      "Our moderation team reviews reports promptly and targets initial action within 24 hours.",
      "Violations may lead to content removal, room bans, or permanent account termination. For urgent safety or abuse escalations, email safety@qurapp.com; to appeal a moderation decision, email support@qurapp.com.",
    ],
  },
];
