import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { TopToolbar } from "../components/hud/TopToolbar";
import { CsvImportModal } from "../components/modals/CsvImportModal";
import { NewBoxModal } from "../components/modals/NewBoxModal";
import { LeftSidebar } from "../components/sidebar/LeftSidebar";
import { RightSidebar } from "../components/sidebar/RightSidebar";
import { PackingCanvas } from "../components/viewport/PackingCanvas";
import { navigate } from "../router";
import { usePackingStore } from "../store/usePackingStore";
import { useWorkspaceHotkeys } from "../store/useWorkspaceHotkeys";

interface WorkspacePageProps {
  workspaceId: string;
}

export function WorkspacePage({ workspaceId }: WorkspacePageProps) {
  useWorkspaceHotkeys();

  const activeWorkspaceId = usePackingStore((s) => s.activeWorkspaceId);
  const loadWorkspace = usePackingStore((s) => s.loadWorkspace);
  const unloadWorkspace = usePackingStore((s) => s.unloadWorkspace);

  const [notFound, setNotFound] = useState(false);
  const [newBoxOpen, setNewBoxOpen] = useState(false);
  const [csvOpen, setCsvOpen] = useState(false);

  useEffect(() => {
    const ok = loadWorkspace(workspaceId);
    setNotFound(!ok);
    setNewBoxOpen(false);
    setCsvOpen(false);
  }, [workspaceId, loadWorkspace]);

  useEffect(() => {
    return () => {
      unloadWorkspace();
    };
  }, [unloadWorkspace]);

  if (notFound) {
    return (
      <main className="bg-bg p-md flex h-screen w-screen items-center justify-center">
        <div className="bg-surface p-lg gap-md flex max-w-96 flex-col items-center border text-center">
          <h1 className="font-bold tracking-wider">WORKSPACE NOT FOUND</h1>
          <p className="text-muted">
            THIS WORKSPACE MAY HAVE BEEN DELETED OR DOES NOT EXIST.
          </p>
          <button
            type="button"
            onClick={() => navigate("/")}
            className="ui-btn ui-btn-active gap-xs"
          >
            <ArrowLeft size={16} />
            <span>BACK TO WORKSPACES</span>
          </button>
        </div>
      </main>
    );
  }

  if (activeWorkspaceId !== workspaceId) {
    return <main className="bg-bg h-screen w-screen overflow-hidden" />;
  }

  return (
    <main className="bg-bg relative h-screen w-screen overflow-hidden">
      <PackingCanvas />
      <TopToolbar />
      <LeftSidebar />
      <RightSidebar
        onOpenNewBox={() => setNewBoxOpen(true)}
        onOpenCsv={() => setCsvOpen(true)}
      />
      <NewBoxModal open={newBoxOpen} onClose={() => setNewBoxOpen(false)} />
      <CsvImportModal open={csvOpen} onClose={() => setCsvOpen(false)} />
    </main>
  );
}
