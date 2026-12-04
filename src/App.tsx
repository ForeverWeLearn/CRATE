import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ControlDock } from "./components/ControlDock";
import { TopBar } from "./components/TopBar";
import { Viewport3D } from "./components/Viewport3D";
import {
  type BinInstance,
  type BinType,
  type BoxDims,
  type CameraPreset,
  type CameraProjection,
  type CrateSpec,
  type GridPos,
  INITIAL_SNAPSHOT,
  type ThemeMode,
  type WorkspaceSnapshot,
} from "./types/packing";
import {
  computePackingStats,
  pickNextAutoColor,
  settleAndValidateCrate,
} from "./utils/packingMath";

const STORAGE_KEY = "cratepack_3d_workspace_v1";
const THEME_STORAGE_KEY = "cratepack_3d_theme_v1";
const MAX_HISTORY = 40;

function loadInitialWorkspace(): WorkspaceSnapshot {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_SNAPSHOT;
    const parsed = JSON.parse(raw) as WorkspaceSnapshot;
    if (
      parsed?.crate &&
      typeof parsed.crate.length === "number" &&
      typeof parsed.crate.width === "number" &&
      typeof parsed.crate.height === "number" &&
      Array.isArray(parsed.binTypes) &&
      Array.isArray(parsed.bins)
    ) {
      return parsed;
    }
  } catch {
    // Fallback to default starter workspace
  }
  return INITIAL_SNAPSHOT;
}

function loadInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // Ignore storage access errors
  }
  return "dark";
}

export default function App() {
  const [workspace, setWorkspace] =
    useState<WorkspaceSnapshot>(loadInitialWorkspace);
  const [past, setPast] = useState<WorkspaceSnapshot[]>([]);
  const [future, setFuture] = useState<WorkspaceSnapshot[]>([]);

  const [theme, setTheme] = useState<ThemeMode>(loadInitialTheme);
  const [projection, setProjection] = useState<CameraProjection>("orthogonal");
  const [cameraPresetTrigger, setCameraPresetTrigger] = useState<{
    preset: CameraPreset;
    seq: number;
  }>({ preset: "iso", seq: 0 });
  const [dockOpen, setDockOpen] = useState(true);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [activeTypeId, setActiveTypeId] = useState<string | null>(
    () => loadInitialWorkspace().binTypes[0]?.id ?? null,
  );
  const [placeholderRotatedY, setPlaceholderRotatedY] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const snapStep = snapEnabled ? 10 : 1;

  const statusTimerRef = useRef<number | null>(null);

  const showStatus = useCallback((msg: string | null) => {
    if (statusTimerRef.current) {
      window.clearTimeout(statusTimerRef.current);
      statusTimerRef.current = null;
    }
    setStatusMessage(msg);
    if (msg) {
      statusTimerRef.current = window.setTimeout(() => {
        setStatusMessage(null);
      }, 2800);
    }
  }, []);

  // Sync theme to <html> class & localStorage
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  // Persist workspace to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // Ignore
    }
  }, [workspace]);

  // Keep activeTypeId pointing to an existing bin type
  useEffect(() => {
    if (workspace.binTypes.length === 0) {
      if (activeTypeId !== null) setActiveTypeId(null);
      return;
    }
    if (
      !activeTypeId ||
      !workspace.binTypes.some((t) => t.id === activeTypeId)
    ) {
      setActiveTypeId(workspace.binTypes[0].id);
    }
  }, [workspace.binTypes, activeTypeId]);

  const commitWorkspace = useCallback((next: WorkspaceSnapshot) => {
    setWorkspace((prev) => {
      setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), prev]);
      setFuture([]);
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setPast((p) => {
      if (p.length === 0) return p;
      const previous = p[p.length - 1];
      setWorkspace((curr) => {
        setFuture((f) => [curr, ...f.slice(0, MAX_HISTORY - 1)]);
        return previous;
      });
      return p.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      setWorkspace((curr) => {
        setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), curr]);
        return next;
      });
      return f.slice(1);
    });
  }, []);

  const stats = useMemo(
    () => computePackingStats(workspace.crate, workspace.bins),
    [workspace.crate, workspace.bins],
  );

  const activeType = useMemo(
    () => workspace.binTypes.find((t) => t.id === activeTypeId) ?? null,
    [workspace.binTypes, activeTypeId],
  );

  const queuedCountByType = useMemo(() => {
    const counts = new Map<string, number>();
    for (const b of workspace.bins) {
      if (!b.placed) {
        counts.set(b.typeId, (counts.get(b.typeId) ?? 0) + 1);
      }
    }
    return counts;
  }, [workspace.bins]);

  const activeQueuedCount = activeType
    ? (queuedCountByType.get(activeType.id) ?? 0)
    : 0;

  const handleUpdateCrate = useCallback(
    (nextCrate: CrateSpec) => {
      const sanitized: CrateSpec = {
        length: Math.max(1, Math.round(nextCrate.length)),
        width: Math.max(1, Math.round(nextCrate.width)),
        height: Math.max(1, Math.round(nextCrate.height)),
      };
      const { bins: settledBins, unpackedCount } = settleAndValidateCrate(
        sanitized,
        workspace.bins,
      );
      commitWorkspace({
        ...workspace,
        crate: sanitized,
        bins: settledBins,
      });
      if (unpackedCount > 0) {
        showStatus(
          `${unpackedCount} bin${unpackedCount > 1 ? "s" : ""} returned to queue to fit crate`,
        );
      }
    },
    [workspace, commitWorkspace, showStatus],
  );

  const handleUnpackAll = useCallback(() => {
    const nextBins = workspace.bins.map((b) => ({
      ...b,
      placed: false,
      position: { x: 0, y: 0, z: 0 },
    }));
    commitWorkspace({ ...workspace, bins: nextBins });
    showStatus("All bins unpacked to queue");
  }, [workspace, commitWorkspace, showStatus]);

  const handleCreateBinType = useCallback(
    (name: string, length: number, width: number, height: number) => {
      const id = `type-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
      const color = pickNextAutoColor(workspace.binTypes);
      const newType: BinType = { id, name, length, width, height, color };
      const newBin: BinInstance = {
        id: `bin-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        typeId: id,
        placed: false,
        position: { x: 0, y: 0, z: 0 },
        dimensions: { l: length, h: height, w: width },
      };
      commitWorkspace({
        ...workspace,
        binTypes: [...workspace.binTypes, newType],
        bins: [...workspace.bins, newBin],
      });
      setActiveTypeId(id);
      setPlaceholderRotatedY(false);
    },
    [workspace, commitWorkspace],
  );

  const handleUpdateBinType = useCallback(
    (
      typeId: string,
      name: string,
      length: number,
      width: number,
      height: number,
    ) => {
      const nextTypes = workspace.binTypes.map((t) =>
        t.id === typeId ? { ...t, name, length, width, height } : t,
      );
      const updatedBins = workspace.bins.map((b) => {
        if (b.typeId !== typeId) return b;
        // Preserve whether the placed bin was rotated 90° on Y
        const wasRotatedY =
          b.placed &&
          b.dimensions.l !== b.dimensions.w &&
          b.dimensions.l ===
            workspace.binTypes.find((t) => t.id === typeId)?.width;
        return {
          ...b,
          dimensions: wasRotatedY
            ? { l: width, h: height, w: length }
            : { l: length, h: height, w: width },
        };
      });
      const { bins: settledBins, unpackedCount } = settleAndValidateCrate(
        workspace.crate,
        updatedBins,
      );
      commitWorkspace({
        ...workspace,
        binTypes: nextTypes,
        bins: settledBins,
      });
      if (unpackedCount > 0) {
        showStatus(
          `${unpackedCount} resized bin${unpackedCount > 1 ? "s" : ""} returned to queue`,
        );
      }
    },
    [workspace, commitWorkspace, showStatus],
  );

  const handleDeleteBinType = useCallback(
    (typeId: string) => {
      const nextTypes = workspace.binTypes.filter((t) => t.id !== typeId);
      const remaining = workspace.bins.filter((b) => b.typeId !== typeId);
      const { bins: settledBins } = settleAndValidateCrate(
        workspace.crate,
        remaining,
      );
      commitWorkspace({
        ...workspace,
        binTypes: nextTypes,
        bins: settledBins,
      });
    },
    [workspace, commitWorkspace],
  );

  const handleAddBinInstance = useCallback(
    (typeId: string) => {
      const bt = workspace.binTypes.find((t) => t.id === typeId);
      if (!bt) return;
      const newBin: BinInstance = {
        id: `bin-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        typeId: bt.id,
        placed: false,
        position: { x: 0, y: 0, z: 0 },
        dimensions: { l: bt.length, h: bt.height, w: bt.width },
      };
      commitWorkspace({
        ...workspace,
        bins: [...workspace.bins, newBin],
      });
    },
    [workspace, commitWorkspace],
  );

  const handleRemoveUnpackedOrLastInstance = useCallback(
    (typeId: string) => {
      const ofType = workspace.bins.filter((b) => b.typeId === typeId);
      if (ofType.length === 0) return;
      const target = ofType.find((b) => !b.placed) ?? ofType[ofType.length - 1];
      const remaining = workspace.bins.filter((b) => b.id !== target.id);
      const { bins: settledBins } = settleAndValidateCrate(
        workspace.crate,
        remaining,
      );
      commitWorkspace({
        ...workspace,
        bins: settledBins,
      });
    },
    [workspace, commitWorkspace],
  );

  // Left-click: place one queued bin of activeType at placeholder pose
  const handlePlaceAt = useCallback(
    (pos: GridPos, dims: BoxDims) => {
      if (!activeType) return;
      const nextQueued = workspace.bins.find(
        (b) => b.typeId === activeType.id && !b.placed,
      );
      if (!nextQueued) {
        showStatus("No queued bins left for selected box type");
        return;
      }
      const updated = workspace.bins.map((b) =>
        b.id === nextQueued.id
          ? { ...b, placed: true, position: pos, dimensions: dims }
          : b,
      );
      const { bins: settledBins } = settleAndValidateCrate(
        workspace.crate,
        updated,
      );
      commitWorkspace({ ...workspace, bins: settledBins });
    },
    [activeType, workspace, commitWorkspace, showStatus],
  );

  // Right-click: rotate placeholder 90° around Y axis
  const handleRotatePlaceholder = useCallback(() => {
    setPlaceholderRotatedY((r) => !r);
  }, []);

  // Middle-click: unpack bin cursor points at
  const handleUnpackBin = useCallback(
    (binId: string) => {
      const updated = workspace.bins.map((b) =>
        b.id === binId
          ? { ...b, placed: false, position: { x: 0, y: 0, z: 0 } }
          : b,
      );
      const { bins: settledBins } = settleAndValidateCrate(
        workspace.crate,
        updated,
      );
      commitWorkspace({ ...workspace, bins: settledBins });
    },
    [workspace, commitWorkspace],
  );

  // Undo / Redo & R-key backup rotation shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (e.key.toLowerCase() === "r") {
        e.preventDefault();
        setPlaceholderRotatedY((r) => !r);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndo, handleRedo]);

  return (
    <div className="w-screen h-screen flex flex-col overflow-hidden bg-[#F4F4F4] dark:bg-[#0A0A0A] text-[#0A0A0A] dark:text-[#F5F5F5]">
      <TopBar
        snapEnabled={snapEnabled}
        snapStep={10}
        onToggleSnap={() => setSnapEnabled((s) => !s)}
        projection={projection}
        onChangeProjection={setProjection}
        onTriggerPreset={(preset) =>
          setCameraPresetTrigger((prev) => ({ preset, seq: prev.seq + 1 }))
        }
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        dockOpen={dockOpen}
        onToggleDock={() => setDockOpen((o) => !o)}
      />

      <main className="flex-1 min-h-0 flex flex-col sm:flex-row overflow-hidden relative">
        {/* Packing Viewport */}
        <div className="relative flex-1 min-w-0 min-h-0">
          <Viewport3D
            crate={workspace.crate}
            binTypes={workspace.binTypes}
            bins={workspace.bins}
            activeType={activeType}
            activeQueuedCount={activeQueuedCount}
            placeholderRotatedY={placeholderRotatedY}
            snapStep={snapStep}
            theme={theme}
            projection={projection}
            cameraPresetTrigger={cameraPresetTrigger}
            onPlaceAt={handlePlaceAt}
            onRotatePlaceholder={handleRotatePlaceholder}
            onUnpackBin={handleUnpackBin}
            onStatusMessage={showStatus}
          />

          {/* Status Feedback Banner */}
          {statusMessage && (
            <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-20 px-4 py-2 border border-[#0A0A0A] dark:border-[#F5F5F5] bg-[#FFFFFF] dark:bg-[#121212] text-xs font-bold whitespace-nowrap">
              {statusMessage}
            </div>
          )}

          {/* Canvas Bottom Toolbox — Box Type Switch */}
          {workspace.binTypes.length > 0 && (
            <fieldset
              className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center border border-[#0A0A0A] dark:border-[#F5F5F5] bg-[#FFFFFF] dark:bg-[#121212] max-w-[92%]"
              aria-label="Box type selector"
            >
              {workspace.binTypes.map((bt, idx) => {
                const queued = queuedCountByType.get(bt.id) ?? 0;
                const isActive = bt.id === activeType?.id;
                return (
                  <button
                    key={bt.id}
                    type="button"
                    onClick={() => {
                      setActiveTypeId(bt.id);
                      setPlaceholderRotatedY(false);
                    }}
                    className={`min-h-10 px-3.5 flex items-center gap-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      idx > 0 ? "border-l dark:border-[#2E2E2E]" : ""
                    } ${
                      isActive
                        ? "bg-[#0A0A0A] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A]"
                        : "bg-transparent text-[#0A0A0A] dark:text-[#F5F5F5] hover:bg-[#E5E5E5] dark:hover:bg-[#1E1E1E]"
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 shrink-0 border border-[#0A0A0A] dark:border-[#F5F5F5]"
                      style={{ backgroundColor: bt.color }}
                    />
                    <span>{bt.name}</span>
                    <span
                      className={
                        isActive
                          ? "opacity-80"
                          : "text-[#525252] dark:text-[#A3A3A3]"
                      }
                    >
                      {queued}
                    </span>
                  </button>
                );
              })}
            </fieldset>
          )}
        </div>

        {/* Collapsible Control Dock */}
        {dockOpen && (
          <ControlDock
            crate={workspace.crate}
            stats={stats}
            binTypes={workspace.binTypes}
            bins={workspace.bins}
            activeTypeId={activeType?.id ?? null}
            onSelectActiveType={(id) => {
              setActiveTypeId(id);
              setPlaceholderRotatedY(false);
            }}
            onUpdateCrate={handleUpdateCrate}
            onUnpackAll={handleUnpackAll}
            onCreateBinType={handleCreateBinType}
            onUpdateBinType={handleUpdateBinType}
            onDeleteBinType={handleDeleteBinType}
            onAddBinInstance={handleAddBinInstance}
            onRemoveUnpackedOrLastInstance={handleRemoveUnpackedOrLastInstance}
          />
        )}
      </main>
    </div>
  );
}
