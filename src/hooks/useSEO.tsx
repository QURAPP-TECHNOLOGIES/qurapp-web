import { useEffect } from "react";

export interface SEOProps {
  title?: string;
  description?: string;
  keywords?: string;
  image?: string;
  url?: string;
  type?: "website" | "article" | "profile" | "video.other" | "music.song";
  noindex?: boolean;
  audio?: string;
  audioType?: string;
  video?: string;
  videoType?: string;
  locale?: string;
  iosAppUrl?: string;
  androidAppUrl?: string;
  androidPackage?: string;
}

const SITE_URL = "https://qurapp.com";
const DEFAULT_TITLE = "QurApp - #1 Islamic Social Media App | Connect Through the Holy Quran";
const DEFAULT_DESCRIPTION = "Join millions of Muslims worldwide in live audio rooms. Recite, listen, and discuss the Holy Quran together in a beautiful spiritual community.";
const DEFAULT_IMAGE = `${SITE_URL}/og-image.png`;
const DEFAULT_KEYWORDS = "Islamic app, Quran app, Muslim social media, Islamic community, Quran recitation, Islamic audio rooms, Muslim networking, Quran study, Islamic learning";

export const useSEO = ({
  title,
  description,
  keywords,
  image,
  url,
  type = "website",
  noindex = false,
  audio,
  audioType,
  video,
  videoType,
  locale,
  iosAppUrl,
  androidAppUrl,
  androidPackage,
}: SEOProps = {}) => {
  useEffect(() => {
    const fullTitle = title ? `${title} | QurApp` : DEFAULT_TITLE;
    const finalDescription = description || DEFAULT_DESCRIPTION;
    const finalKeywords = keywords || DEFAULT_KEYWORDS;
    const finalImage = image
      ? (image.startsWith("http") ? image : `${SITE_URL}${image}`)
      : DEFAULT_IMAGE;
    const finalUrl = url
      ? (url.startsWith("http") ? url : `${SITE_URL}${url.startsWith("/") ? url : `/${url}`}`)
      : SITE_URL;

    // Update document title
    document.title = fullTitle;

    // Update or create meta tags
    const updateMetaTag = (name: string, content: string, property = false) => {
      const attribute = property ? "property" : "name";
      let element = document.querySelector(`meta[${attribute}="${name}"]`) as HTMLMetaElement | null;

      if (!element) {
        element = document.createElement("meta");
        element.setAttribute(attribute, name);
        document.head.appendChild(element);
      }

      element.setAttribute("content", content);
    };

    const setOrRemoveMetaTag = (
      name: string,
      content: string | undefined,
      property = true,
    ) => {
      const attribute = property ? "property" : "name";
      const element = document.querySelector(`meta[${attribute}="${name}"]`) as HTMLMetaElement | null;
      if (content && content.trim()) {
        updateMetaTag(name, content, property);
      } else if (element) {
        element.remove();
      }
    };

    // Primary meta tags
    updateMetaTag("title", fullTitle);
    updateMetaTag("description", finalDescription);
    updateMetaTag("keywords", finalKeywords);
    updateMetaTag("robots", noindex ? "noindex, nofollow" : "index, follow");

    // Open Graph tags
    updateMetaTag("og:title", fullTitle, true);
    updateMetaTag("og:description", finalDescription, true);
    updateMetaTag("og:image", finalImage, true);
    updateMetaTag("og:url", finalUrl, true);
    updateMetaTag("og:type", type, true);
    updateMetaTag("og:locale", locale || "en_US", true);
    setOrRemoveMetaTag("og:audio", audio, true);
    setOrRemoveMetaTag("og:audio:type", audio ? audioType : undefined, true);
    setOrRemoveMetaTag("og:video", video, true);
    setOrRemoveMetaTag("og:video:type", video ? videoType : undefined, true);

    // App Links meta tags
    setOrRemoveMetaTag("al:ios:url", iosAppUrl, true);
    setOrRemoveMetaTag("al:android:url", androidAppUrl, true);
    setOrRemoveMetaTag("al:android:package", androidPackage, true);

    // Twitter tags
    updateMetaTag("twitter:title", fullTitle);
    updateMetaTag("twitter:description", finalDescription);
    updateMetaTag("twitter:image", finalImage);
    updateMetaTag("twitter:card", "summary_large_image");

    // Canonical URL
    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
    }
    canonical.setAttribute("href", finalUrl);

    return () => {
      // Clear page-specific media/AppLink tags when leaving share/invite views
      for (const prop of ["og:audio", "og:audio:type", "og:video", "og:video:type", "al:ios:url", "al:android:url"]) {
        document.querySelector(`meta[property="${prop}"]`)?.remove();
      }
    };
  }, [
    title,
    description,
    keywords,
    image,
    url,
    type,
    noindex,
    audio,
    audioType,
    video,
    videoType,
    locale,
    iosAppUrl,
    androidAppUrl,
    androidPackage,
  ]);
};

