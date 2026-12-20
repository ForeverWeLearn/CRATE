import { useEffect } from "react";
import { HomePage } from "./pages/HomePage";
import { WorkspacePage } from "./pages/WorkspacePage";
import { navigate, useRoute } from "./router";

export default function App() {
  const route = useRoute();

  useEffect(() => {
    if (
      route.page === "home" &&
      typeof window !== "undefined" &&
      window.location.pathname !== "/"
    ) {
      navigate("/", true);
    }
  }, [route]);

  if (route.page === "workspace") {
    return <WorkspacePage key={route.id} workspaceId={route.id} />;
  }

  return <HomePage />;
}
