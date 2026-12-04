import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SideBar } from "./components/SideBar";
import { TopBar } from "./components/TopBar";
import { Viewport3D } from "./components/Viewport3D";
import {
  type BoxDims,
  type BoxInstance,
  type BoxType,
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
      Array.isArray(parsed.boxTypes) &&
      Array.isArray(parsed.boxes)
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
  const [snapStep, setSnapStep] = useState(50);
  const [activeTypeId, setActiveTypeId] = useState<string | null>(
    () => loadInitialWorkspace().boxTypes[0]?.id ?? null,
  );
  const [placeholderRotatedY, setPlaceholderRotatedY] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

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

  // Keep activeTypeId pointing to an existing box type
  useEffect(() => {
    if (workspace.boxTypes.length === 0) {
      if (activeTypeId !== null) setActiveTypeId(null);
      return;
    }
    if (
      !activeTypeId ||
      !workspace.boxTypes.some((t) => t.id === activeTypeId)
    ) {
      setActiveTypeId(workspace.boxTypes[0].id);
    }
  }, [workspace.boxTypes, activeTypeId]);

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
    () => computePackingStats(workspace.crate, workspace.boxes),
    [workspace.crate, workspace.boxes],
  );

  const activeType = useMemo(
    () => workspace.boxTypes.find((t) => t.id === activeTypeId) ?? null,
    [workspace.boxTypes, activeTypeId],
  );

  const queuedCountByType = useMemo(() => {
    const counts = new Map<string, number>();
    for (const b of workspace.boxes) {
      if (!b.placed) {
        counts.set(b.typeId, (counts.get(b.typeId) ?? 0) + 1);
      }
    }
    return counts;
  }, [workspace.boxes]);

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
      const { boxes: settledBoxes, unpackedCount } = settleAndValidateCrate(
        sanitized,
        workspace.boxes,
      );
      commitWorkspace({
        ...workspace,
        crate: sanitized,
        boxes: settledBoxes,
      });
      if (unpackedCount > 0) {
        showStatus(
          `${unpackedCount} box${unpackedCount > 1 ? "s" : ""} returned to queue to fit crate`,
        );
      }
    },
    [workspace, commitWorkspace, showStatus],
  );

  const handleUnpackAll = useCallback(() => {
    const nextBoxes = workspace.boxes.map((b) => ({
      ...b,
      placed: false,
      position: { x: 0, y: 0, z: 0 },
    }));
    commitWorkspace({ ...workspace, boxes: nextBoxes });
    showStatus("All boxs unpacked to queue");
  }, [workspace, commitWorkspace, showStatus]);

  const handleCreateBoxType = useCallback(
    (name: string, length: number, width: number, height: number) => {
      const id = `type-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
      const color = pickNextAutoColor(workspace.boxTypes);
      const newType: BoxType = { id, name, length, width, height, color };
      const newBox: BoxInstance = {
        id: `box-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        typeId: id,
        placed: false,
        position: { x: 0, y: 0, z: 0 },
        dimensions: { l: length, h: height, w: width },
      };
      commitWorkspace({
        ...workspace,
        boxTypes: [...workspace.boxTypes, newType],
        boxes: [...workspace.boxes, newBox],
      });
      setActiveTypeId(id);
      setPlaceholderRotatedY(false);
    },
    [workspace, commitWorkspace],
  );

  const handleUpdateBoxType = useCallback(
    (
      typeId: string,
      name: string,
      length: number,
      width: number,
      height: number,
    ) => {
      const nextTypes = workspace.boxTypes.map((t) =>
        t.id === typeId ? { ...t, name, length, width, height } : t,
      );
      const updatedBoxes = workspace.boxes.map((b) => {
        if (b.typeId !== typeId) return b;
        // Preserve whether the placed box was rotated 90° on Y
        const wasRotatedY =
          b.placed &&
          b.dimensions.l !== b.dimensions.w &&
          b.dimensions.l ===
            workspace.boxTypes.find((t) => t.id === typeId)?.width;
        return {
          ...b,
          dimensions: wasRotatedY
            ? { l: width, h: height, w: length }
            : { l: length, h: height, w: width },
        };
      });
      const { boxes: settledBoxes, unpackedCount } = settleAndValidateCrate(
        workspace.crate,
        updatedBoxes,
      );
      commitWorkspace({
        ...workspace,
        boxTypes: nextTypes,
        boxes: settledBoxes,
      });
      if (unpackedCount > 0) {
        showStatus(
          `${unpackedCount} resized box${unpackedCount > 1 ? "s" : ""} returned to queue`,
        );
      }
    },
    [workspace, commitWorkspace, showStatus],
  );

  const handleDeleteBoxesType = useCallback(
    (typeId: string) => {
      const nextTypes = workspace.boxTypes.filter((t) => t.id !== typeId);
      const remaining = workspace.boxes.filter((b) => b.typeId !== typeId);
      const { boxes: settledBoxes } = settleAndValidateCrate(
        workspace.crate,
        remaining,
      );
      commitWorkspace({
        ...workspace,
        boxTypes: nextTypes,
        boxes: settledBoxes,
      });
    },
    [workspace, commitWorkspace],
  );

  const handleAddBoxInstance = useCallback(
    (typeId: string) => {
      const bt = workspace.boxTypes.find((t) => t.id === typeId);
      if (!bt) return;
      const newBox: BoxInstance = {
        id: `box-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        typeId: bt.id,
        placed: false,
        position: { x: 0, y: 0, z: 0 },
        dimensions: { l: bt.length, h: bt.height, w: bt.width },
      };
      commitWorkspace({
        ...workspace,
        boxes: [...workspace.boxes, newBox],
      });
    },
    [workspace, commitWorkspace],
  );

  const handleRemoveUnpackedOrLastInstance = useCallback(
    (typeId: string) => {
      const ofType = workspace.boxes.filter((b) => b.typeId === typeId);
      if (ofType.length === 0) return;
      const target = ofType.find((b) => !b.placed) ?? ofType[ofType.length - 1];
      const remaining = workspace.boxes.filter((b) => b.id !== target.id);
      const { boxes: settledBoxes } = settleAndValidateCrate(
        workspace.crate,
        remaining,
      );
      commitWorkspace({
        ...workspace,
        boxes: settledBoxes,
      });
    },
    [workspace, commitWorkspace],
  );

  // Left-click: place one queued box of activeType at placeholder pose
  const handlePlaceAt = useCallback(
    (pos: GridPos, dims: BoxDims) => {
      if (!activeType) return;
      const nextQueued = workspace.boxes.find(
        (b) => b.typeId === activeType.id && !b.placed,
      );
      if (!nextQueued) {
        showStatus("No queued boxs left for selected box type");
        return;
      }
      const updated = workspace.boxes.map((b) =>
        b.id === nextQueued.id
          ? { ...b, placed: true, position: pos, dimensions: dims }
          : b,
      );
      const { boxes: settledBoxes } = settleAndValidateCrate(
        workspace.crate,
        updated,
      );
      commitWorkspace({ ...workspace, boxes: settledBoxes });
    },
    [activeType, workspace, commitWorkspace, showStatus],
  );

  // Right-click: rotate placeholder 90° around Y axis
  const handleRotatePlaceholder = useCallback(() => {
    setPlaceholderRotatedY((r) => !r);
  }, []);

  // Middle-click: unpack box cursor points at
  const handleUnpackBox = useCallback(
    (boxId: string) => {
      const updated = workspace.boxes.map((b) =>
        b.id === boxId
          ? { ...b, placed: false, position: { x: 0, y: 0, z: 0 } }
          : b,
      );
      const { boxes: settledBoxes } = settleAndValidateCrate(
        workspace.crate,
        updated,
      );
      commitWorkspace({ ...workspace, boxes: settledBoxes });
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
    <div className="w-screen h-screen flex flex-col overflow-hidden">
      <TopBar
        snapStep={snapStep}
        onChangeSnapStep={(s: number) => setSnapStep(s)}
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

      <main className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden relative">
        {/* Packing Viewport */}
        <div className="relative flex-1 min-w-0 min-h-0">
          <Viewport3D
            crate={workspace.crate}
            boxTypes={workspace.boxTypes}
            boxes={workspace.boxes}
            activeType={activeType}
            activeQueuedCount={activeQueuedCount}
            placeholderRotatedY={placeholderRotatedY}
            snapStep={snapStep}
            theme={theme}
            projection={projection}
            cameraPresetTrigger={cameraPresetTrigger}
            onPlaceAt={handlePlaceAt}
            onRotatePlaceholder={handleRotatePlaceholder}
            onUnpackBox={handleUnpackBox}
            onStatusMessage={showStatus}
          />

          {/* Status Feedback Banner */}
          {statusMessage && (
            <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-20 px-4 py-2 text-xs font-bold whitespace-nowrap border border-foreground bg-background">
              {statusMessage}
            </div>
          )}

          {/* Canvas Bottom Toolbox — Box Type Switch */}
          {workspace.boxTypes.length > 0 && (
            <fieldset
              className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center max-w-[92%] border border-foreground bg-background"
              aria-label="Box type selector"
            >
              {workspace.boxTypes.map((box, _idx) => {
                const queued = queuedCountByType.get(box.id) ?? 0;
                const isActive = box.id === activeType?.id;
                return (
                  <button
                    key={box.id}
                    type="button"
                    onClick={() => {
                      setActiveTypeId(box.id);
                      setPlaceholderRotatedY(false);
                    }}
                    className={`min-h-10 px-3 flex items-center gap-2 ${isActive && "bg-foreground text-background border-foreground"}`}
                  >
                    <span
                      className={`w-4 h-4 shrink-0 border ${isActive ? "border-background" : "border-foreground"}`}
                      style={{ backgroundColor: box.color }}
                    />
                    <span>{box.name}</span>
                    <span className={isActive ? "opacity-80" : "text-muted"}>
                      {queued}
                    </span>
                  </button>
                );
              })}
            </fieldset>
          )}
        </div>

        {/* Collapsible SideBar */}
        {dockOpen && (
          <SideBar
            crate={workspace.crate}
            stats={stats}
            boxTypes={workspace.boxTypes}
            boxes={workspace.boxes}
            activeTypeId={activeType?.id ?? null}
            onSelectActiveType={(id) => {
              setActiveTypeId(id);
              setPlaceholderRotatedY(false);
            }}
            onUpdateCrate={handleUpdateCrate}
            onUnpackAll={handleUnpackAll}
            onCreateBoxType={handleCreateBoxType}
            onUpdateBoxType={handleUpdateBoxType}
            onDeleteBoxType={handleDeleteBoxesType}
            onAddBoxInstance={handleAddBoxInstance}
            onRemoveUnpackedOrLastInstance={handleRemoveUnpackedOrLastInstance}
          />
        )}
      </main>
    </div>
  );
}
