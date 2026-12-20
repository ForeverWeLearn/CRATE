import { useEffect, useState } from "react";

export type AppRoute = { page: "home" } | { page: "workspace"; id: string };

export function parseRoute(hash: string): AppRoute {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  const withLeadingSlash = raw.startsWith("/") ? raw : `/${raw}`;
  const clean = withLeadingSlash.replace(/\/+$/, "") || "/";
  if (clean === "/") {
    return { page: "home" };
  }
  const match = clean.match(/^\/workspace\/([^/]+)$/);
  if (match) {
    return { page: "workspace", id: decodeURIComponent(match[1]) };
  }
  return { page: "home" };
}

export function workspacePath(id: string): string {
  return `/workspace/${encodeURIComponent(id)}`;
}

export function navigate(path: string): void {
  if (typeof window === "undefined") return;
  const targetHash = `#${path.startsWith("/") ? path : `/${path}`}`;
  if (window.location.hash === targetHash) return;
  window.location.hash = targetHash;
}

export function useRoute(): AppRoute {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window === "undefined"
      ? { page: "home" }
      : parseRoute(window.location.hash),
  );

  useEffect(() => {
    const sync = () => {
      setRoute(parseRoute(window.location.hash));
    };
    window.addEventListener("hashchange", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
    };
  }, []);

  return route;
}
