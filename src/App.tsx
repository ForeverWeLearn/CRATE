import { HomePage } from "./pages/HomePage";
import { WorkspacePage } from "./pages/WorkspacePage";
import { useRoute } from "./router";

export default function App() {
  const route = useRoute();

  if (route.page === "workspace") {
    return <WorkspacePage key={route.id} workspaceId={route.id} />;
  }

  return <HomePage />;
}
