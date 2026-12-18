import "@testing-library/jest-dom/vitest";
import { afterAll, afterEach, beforeAll } from "vitest";
import { cleanup } from "@testing-library/react";
import { server } from "./mswServer";

if (typeof window !== "undefined" && typeof window.matchMedia !== "function") {
  window.matchMedia = (query: string): MediaQueryList => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });
}

class ResizeObserverMock implements ResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = ResizeObserverMock;
}

if (typeof Element !== "undefined" && typeof Element.prototype.scrollIntoView !== "function") {
  Element.prototype.scrollIntoView = () => {};
}

if (typeof HTMLElement !== "undefined") {
  if (typeof HTMLElement.prototype.hasPointerCapture !== "function") {
    HTMLElement.prototype.hasPointerCapture = () => false;
  }
  if (typeof HTMLElement.prototype.releasePointerCapture !== "function") {
    HTMLElement.prototype.releasePointerCapture = () => {};
  }
  if (typeof HTMLElement.prototype.setPointerCapture !== "function") {
    HTMLElement.prototype.setPointerCapture = () => {};
  }
}

beforeAll(() => {
  server.listen({ onUnhandledRequest: "bypass" });

  // JSDOM v29 supplies its own AbortSignal class, which Node's native undici fetch
  // rejects inside MSW's Request constructor (used by TanStack Query `signal`).
  if (typeof globalThis.fetch === "function" && typeof Request !== "undefined") {
    const mswFetch = globalThis.fetch.bind(globalThis);
    globalThis.fetch = (
      input: RequestInfo | URL,
      init?: RequestInit,
    ): Promise<Response> => {
      if (init?.signal) {
        try {
          new Request("http://localhost/", { signal: init.signal });
        } catch {
          const { signal: foreignSignal, ...rest } = init;
          if (foreignSignal.aborted) {
            return Promise.reject(
              new DOMException("The operation was aborted.", "AbortError"),
            );
          }
          return mswFetch(input, rest);
        }
      }
      return mswFetch(input, init);
    };
  }
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
  localStorage.clear();
  document.documentElement.dir = "ltr";
  document.documentElement.lang = "en";
});

afterAll(() => {
  server.close();
});
