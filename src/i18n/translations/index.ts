import { en } from "./en";
import { ar } from "./ar";
import { fr } from "./fr";
import { id } from "./id";
import { ur } from "./ur";
import { tr } from "./tr";
import { ms } from "./ms";
import { bn } from "./bn";
import { fa } from "./fa";
import { es } from "./es";
import { de } from "./de";
import { ru } from "./ru";
import { zh } from "./zh";
import { ja } from "./ja";
import { hi } from "./hi";
import type { Language } from "../types";
import {
  dashboardTranslations,
  type DashboardTranslations,
} from "../dashboardTranslations";

export type TranslationKeys = typeof en & {
  dashboard: DashboardTranslations;
};

export const translations: Record<Language, TranslationKeys> = {
  en: { ...en, dashboard: dashboardTranslations.en },
  ar: { ...ar, dashboard: dashboardTranslations.ar },
  fr: { ...fr, dashboard: dashboardTranslations.fr },
  id: { ...id, dashboard: dashboardTranslations.id },
  ur: { ...ur, dashboard: dashboardTranslations.ur },
  tr: { ...tr, dashboard: dashboardTranslations.tr },
  ms: { ...ms, dashboard: dashboardTranslations.ms },
  bn: { ...bn, dashboard: dashboardTranslations.bn },
  fa: { ...fa, dashboard: dashboardTranslations.fa },
  es: { ...es, dashboard: dashboardTranslations.es },
  de: { ...de, dashboard: dashboardTranslations.de },
  ru: { ...ru, dashboard: dashboardTranslations.ru },
  zh: { ...zh, dashboard: dashboardTranslations.zh },
  ja: { ...ja, dashboard: dashboardTranslations.ja },
  hi: { ...hi, dashboard: dashboardTranslations.hi },
};
