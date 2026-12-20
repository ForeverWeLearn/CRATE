import { useEffect, useState } from "react";

export type AppRoute = { page: "home" } | { page: "workspace"; id: string };

const ROUTE_CHANGE_EVENT = "crate:routechange";

export function parseRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, "") || "/";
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

export function navigate(path: string, replace = false): void {
  if (typeof window === "undefined") return;
  if (window.location.pathname === path) return;
  if (replace) {
    window.history.replaceState(null, "", path);
  } else {
    window.history.pushState(null, "", path);
  }
  window.dispatchEvent(new Event(ROUTE_CHANGE_EVENT));
}

export function useRoute(): AppRoute {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window === "undefined"
      ? { page: "home" }
      : parseRoute(window.location.pathname),
  );

  useEffect(() => {
    const sync = () => {
      setRoute(parseRoute(window.location.pathname));
    };
    window.addEventListener("popstate", sync);
    window.addEventListener(ROUTE_CHANGE_EVENT, sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener(ROUTE_CHANGE_EVENT, sync);
    };
  }, []);

  return route;
}
