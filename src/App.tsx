import { useState } from "react";
import { TopToolbar } from "./components/hud/TopToolbar";
import { CsvImportModal } from "./components/modals/CsvImportModal";
import { NewBoxModal } from "./components/modals/NewBoxModal";
import { LeftSidebar } from "./components/sidebar/LeftSidebar";
import { RightSidebar } from "./components/sidebar/RightSidebar";
import { PackingCanvas } from "./components/viewport/PackingCanvas";
import { useWorkspaceHotkeys } from "./store/useWorkspaceHotkeys";

export default function App() {
  useWorkspaceHotkeys();
  const [newBoxOpen, setNewBoxOpen] = useState(false);
  const [csvOpen, setCsvOpen] = useState(false);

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
