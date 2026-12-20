import { ArrowRight, Box, Moon, Plus, Sun, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "../components/ui/Button";
import { navigate, workspacePath } from "../router";
import { usePackingStore } from "../store/usePackingStore";
import {
  createWorkspace,
  deleteWorkspace,
  listWorkspaces,
  renameWorkspace,
} from "../store/workspaceStorage";
import type { WorkspaceMeta } from "../types/packing";

function formatTimestamp(ts: number): string {
  try {
    return new Date(ts).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

interface WorkspaceCardProps {
  workspace: WorkspaceMeta;
  confirmDelete: boolean;
  onOpen: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onRequestDelete: (id: string) => void;
  onCancelDelete: () => void;
}

function WorkspaceCard({
  workspace,
  confirmDelete,
  onOpen,
  onRename,
  onRequestDelete,
  onCancelDelete,
}: WorkspaceCardProps) {
  const [draftName, setDraftName] = useState(workspace.name);

  useEffect(() => {
    setDraftName(workspace.name);
  }, [workspace.name]);

  const commitName = () => {
    const clean = draftName.trim().toUpperCase();
    if (clean && clean !== workspace.name) {
      onRename(workspace.id, clean);
    } else {
      setDraftName(workspace.name);
    }
  };

  return (
    <article className="bg-surface p-md gap-md flex flex-col justify-between border">
      <div className="gap-sm flex flex-col">
        <div className="gap-xs flex items-center justify-between">
          <input
            type="text"
            value={draftName}
            aria-label="WORKSPACE NAME"
            onChange={(e) => setDraftName(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                commitName();
                e.currentTarget.blur();
              }
              if (e.key === "Escape") {
                setDraftName(workspace.name);
                e.currentTarget.blur();
              }
            }}
            className="h-unit text-fg focus:border-border-strong hover:border-border min-w-0 flex-1 border border-transparent px-2 font-bold tracking-wider uppercase outline-none"
          />
          <span className="text-muted shrink-0">
            {formatTimestamp(workspace.updatedAt)}
          </span>
        </div>

        <div className="ui-divider-h" />

        <div className="text-muted gap-xs flex items-center justify-between">
          <span>
            CRATE {workspace.crate.l}×{workspace.crate.w}×{workspace.crate.h} MM
          </span>
          <span>
            {workspace.placedCount}/{workspace.totalRequired} BOXES
          </span>
        </div>
      </div>

      <div className="gap-xs flex items-center justify-between">
        {confirmDelete ? (
          <div className="gap-xs flex items-center">
            <Button
              label="CONFIRM DELETE"
              className="border-danger text-danger"
              onClick={() => onRequestDelete(workspace.id)}
            />
            <Button label="CANCEL" onClick={onCancelDelete} />
          </div>
        ) : (
          <Button
            icon={<Trash2 size={15} />}
            tooltip="DELETE WORKSPACE"
            onClick={() => onRequestDelete(workspace.id)}
          />
        )}

        <button
          type="button"
          onClick={() => onOpen(workspace.id)}
          className="ui-btn ui-btn-active gap-xs"
        >
          <span>OPEN</span>
          <ArrowRight size={15} />
        </button>
      </div>
    </article>
  );
}

export function HomePage() {
  const [workspaces, setWorkspaces] = useState<WorkspaceMeta[]>(() =>
    listWorkspaces(),
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const theme = usePackingStore((s) => s.preferences.theme);
  const toggleTheme = usePackingStore((s) => s.toggleTheme);

  const handleCreate = () => {
    const created = createWorkspace();
    navigate(workspacePath(created.id));
  };

  const handleOpen = (id: string) => {
    navigate(workspacePath(id));
  };

  const handleRename = (id: string, name: string) => {
    renameWorkspace(id, name);
    setWorkspaces(listWorkspaces());
  };

  const handleDelete = (id: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      return;
    }
    deleteWorkspace(id);
    setConfirmDeleteId(null);
    setWorkspaces(listWorkspaces());
  };

  return (
    <main className="bg-bg p-md gap-md flex h-screen w-screen flex-col overflow-hidden">
      <header className="bg-surface p-sm flex shrink-0 items-center justify-between border">
        <div className="gap-sm px-sm flex items-center">
          <Box size={16} />
          <h1 className="font-bold tracking-wider">CRATE</h1>
          <span className="text-muted">[{workspaces.length}]</span>
        </div>

        <div className="gap-xs flex items-center">
          <button
            type="button"
            onClick={handleCreate}
            className="ui-btn ui-btn-active gap-xs"
          >
            <Plus size={16} />
            <span>NEW WORKSPACE</span>
          </button>
          <Button
            icon={theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            tooltip={theme === "dark" ? "LIGHT MODE" : "DARK MODE"}
            onClick={toggleTheme}
          />
        </div>
      </header>

      <section className="min-h-0 flex-1 overflow-y-auto">
        {workspaces.length === 0 ? (
          <div className="bg-surface p-lg gap-md flex h-full flex-col items-center justify-center border">
            <p className="text-muted tracking-wider">NO WORKSPACES SAVED</p>
            <button
              type="button"
              onClick={handleCreate}
              className="ui-btn ui-btn-active gap-xs"
            >
              <Plus size={16} />
              <span>CREATE WORKSPACE</span>
            </button>
          </div>
        ) : (
          <div className="gap-md grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {workspaces.map((ws) => (
              <WorkspaceCard
                key={ws.id}
                workspace={ws}
                confirmDelete={confirmDeleteId === ws.id}
                onOpen={handleOpen}
                onRename={handleRename}
                onRequestDelete={handleDelete}
                onCancelDelete={() => setConfirmDeleteId(null)}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
