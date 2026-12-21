import { describe, expect, it, beforeEach, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { LanguageProvider } from "@/i18n/LanguageContext";
import { SharePageShell } from "@/components/AppConversionBanner";
import { buildSocialMeta, type SharePreviewData } from "../../api/_lib/sharePreview";

function mockMatchMedia(prefersDark: boolean) {
  const listeners = new Set<() => void>();
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes("dark") ? prefersDark : !prefersDark,
      media: query,
      addEventListener: (_: string, cb: () => void) => listeners.add(cb),
      removeEventListener: (_: string, cb: () => void) => listeners.delete(cb),
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })),
  });
}

describe("Clip OG video & alternate thumbnail metadata", () => {
  const baseClip: SharePreviewData = {
    entityType: "clip",
    id: "clip-1",
    shareSlug: "-JIJ6aev",
    roomType: "MAJLIS",
    title: "Chapter 8 Clip",
    subtitle: "From Shatibiyyah Session",
    durationMs: 60000,
    photoUrl: "https://media.qurapp.com/thumbs/-JIJ6aev/thumb.jpg?k=abc&exp=1000&pub=1&sig=sig1",
    thumbnailUrl: "https://media.qurapp.com/thumbs/-JIJ6aev/thumb.jpg?k=abc&exp=1000&pub=1&sig=sig1",
    thumbnailContentType: "image/jpeg",
    thumbnailWidth: 540,
    thumbnailHeight: 960,
    videoUrl: "https://media.qurapp.com/clips/-JIJ6aev/QurApp.mp4?k=vid&exp=1000&pub=1&sig=sig1",
    videoContentType: "video/mp4",
    videoWidth: 1080,
    videoHeight: 1920,
    host: { name: "QurApp Clip", avatarUrl: null },
    status: "READY",
    isPrivate: false,
    isLiveNow: false,
    canonicalPath: "/clips/-JIJ6aev",
    deepLinkPath: "/clips/-JIJ6aev",
  };

  it("emits video.other, og:video, and alternate og:image with cache-stable versionHash", () => {
    const m1 = buildSocialMeta(baseClip, "clip", "-JIJ6aev");
    expect(m1.ogType).toBe("video.other");
    expect(m1.badgeLabel).toBe("VIDEO CLIP");
    expect(m1.ogImageUrl).toContain("https://qurapp.com/api/og?");
    expect(m1.ogAlternateImageUrl).toBe(baseClip.thumbnailUrl);
    expect(m1.ogAlternateImageType).toBe("image/jpeg");
    expect(m1.ogAlternateImageWidth).toBe(540);
    expect(m1.ogAlternateImageHeight).toBe(960);
    expect(m1.ogVideoUrl).toBe(baseClip.videoUrl);
    expect(m1.ogVideoType).toBe("video/mp4");
    expect(m1.ogVideoWidth).toBe(1080);
    expect(m1.ogVideoHeight).toBe(1920);
    expect(m1.ogVideoDurationSec).toBe(60);

    // Rotating signed query params must NOT churn the /api/og version hash
    const rotated: SharePreviewData = {
      ...baseClip,
      photoUrl: "https://media.qurapp.com/thumbs/-JIJ6aev/thumb.jpg?k=abc&exp=9999&pub=1&sig=sig2",
      thumbnailUrl: "https://media.qurapp.com/thumbs/-JIJ6aev/thumb.jpg?k=abc&exp=9999&pub=1&sig=sig2",
    };
    const m2 = buildSocialMeta(rotated, "clip", "-JIJ6aev");
    expect(m2.versionHash).toBe(m1.versionHash);
  });

  it("withholds og:video and alternate og:image for private clips", () => {
    const meta = buildSocialMeta({ ...baseClip, isPrivate: true }, "clip", "-JIJ6aev");
    expect(meta.ogType).toBe("music.song");
    expect(meta.badgeLabel).toBe("PRIVATE CLIP");
    expect(meta.ogVideoUrl).toBeNull();
    expect(meta.ogAlternateImageUrl).toBeNull();
  });
});

describe("SharePageShell responsive layout & Light/Dark toggle", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.head.innerHTML = '<meta name="color-scheme" content="light dark" />';
    document.documentElement.classList.remove("light", "dark");
    mockMatchMedia(false); // OS light
  });

  it("renders responsive main + aside grid and toggles color-scheme cleanly", () => {
    render(
      <MemoryRouter>
        <LanguageProvider>
          <SharePageShell aside={<div data-testid="conversion-aside">CTA Rail</div>}>
            <h1>Book Title</h1>
          </SharePageShell>
        </LanguageProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText("Book Title")).toBeInTheDocument();
    expect(screen.getByTestId("conversion-aside")).toBeInTheDocument();

    const meta = document.querySelector('meta[name="color-scheme"]');
    expect(meta?.getAttribute("content")).toBe("light dark");
    expect(document.documentElement.classList.contains("light")).toBe(true);

    const toggle = screen.getByRole("button", { name: /Change color theme/i });
    fireEvent.click(toggle);

    // Opposite of OS light -> pins explicit dark override
    expect(meta?.getAttribute("content")).toBe("dark");
    expect(window.localStorage.getItem("theme")).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    // Clicking again reverts to system (removes stored override!)
    fireEvent.click(toggle);
    expect(meta?.getAttribute("content")).toBe("light dark");
    expect(window.localStorage.getItem("theme")).toBeNull();
    expect(document.documentElement.classList.contains("light")).toBe(true);
  });
});
