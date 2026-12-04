import {
  Box,
  Magnet,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Redo2,
  Sun,
  Undo2,
} from "lucide-react";
import type React from "react";
import type {
  CameraPreset,
  CameraProjection,
  ThemeMode,
} from "../types/packing";

interface TopBarProps {
  snapEnabled: boolean;
  snapStep: number;
  onToggleSnap: () => void;
  projection: CameraProjection;
  onChangeProjection: (proj: CameraProjection) => void;
  onTriggerPreset: (preset: CameraPreset) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  dockOpen: boolean;
  onToggleDock: () => void;
}

const PRESETS: { id: CameraPreset; label: string }[] = [
  { id: "iso", label: "ISO" },
  { id: "side", label: "X" },
  { id: "top", label: "Y" },
  { id: "front", label: "Z" },
];

export const TopBar: React.FC<TopBarProps> = ({
  snapEnabled,
  snapStep,
  onToggleSnap,
  projection,
  onChangeProjection,
  onTriggerPreset,
  theme,
  onToggleTheme,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  dockOpen,
  onToggleDock,
}) => {
  return (
    <header className="w-full shrink-0 border-b dark:border-[#2E2E2E] bg-[#FFFFFF] dark:bg-[#121212] text-[#0A0A0A] dark:text-[#F5F5F5] px-4 py-2 flex flex-wrap items-center justify-between gap-3 z-20">
      {/* Zone 1: Brand Title */}
      <div className="flex items-center gap-2.5 shrink-0">
        <Box className="w-5 h-5 stroke-[2.25]" aria-hidden="true" />
        <span className="text-base font-bold tracking-tight whitespace-nowrap">
          CRATEPACK
        </span>
      </div>

      {/* Zone 2: Snap-to-Grid, Camera Projection & Presets */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onToggleSnap}
          aria-pressed={snapEnabled}
          title={
            snapEnabled
              ? `Snap to ${snapStep}-unit grid (ON)`
              : "Snap to grid (OFF — 1-unit free)"
          }
          className={`min-h-10 px-3 border dark:border-[#2E2E2E] flex items-center gap-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#FFFFFF] ${
            snapEnabled
              ? "bg-[#0A0A0A] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A]"
              : "bg-transparent text-[#525252] dark:text-[#A3A3A3] hover:bg-[#E5E5E5] dark:hover:bg-[#1E1E1E] hover:text-[#0A0A0A] dark:hover:text-[#F5F5F5]"
          }`}
        >
          <Magnet className="w-3.5 h-3.5" aria-hidden="true" />
        </button>

        <fieldset
          className="flex items-center border dark:border-[#2E2E2E]"
          aria-label="Camera projection"
        >
          <button
            type="button"
            onClick={() => onChangeProjection("orthogonal")}
            className={`min-h-10 px-3 text-xs font-bold border-l dark:border-[#2E2E2E] whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#FFFFFF] ${
              projection === "orthogonal"
                ? "bg-[#0A0A0A] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A]"
                : "bg-transparent text-[#525252] dark:text-[#A3A3A3] hover:bg-[#E5E5E5] dark:hover:bg-[#1E1E1E] hover:text-[#0A0A0A] dark:hover:text-[#F5F5F5]"
            }`}
          >
            ORTHO
          </button>
          <button
            type="button"
            onClick={() => onChangeProjection("perspective")}
            className={`min-h-10 px-3 text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#FFFFFF] ${
              projection === "perspective"
                ? "bg-[#0A0A0A] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A]"
                : "bg-transparent text-[#525252] dark:text-[#A3A3A3] hover:bg-[#E5E5E5] dark:hover:bg-[#1E1E1E] hover:text-[#0A0A0A] dark:hover:text-[#F5F5F5]"
            }`}
          >
            PERSP
          </button>
        </fieldset>

        <fieldset
          className="flex items-center border dark:border-[#2E2E2E]"
          aria-label="Camera presets"
        >
          {PRESETS.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onTriggerPreset(p.id)}
              className={`min-h-10 px-3 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer bg-transparent hover:bg-[#E5E5E5] dark:hover:bg-[#1E1E1E] focus-visible:outline-2 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#FFFFFF] ${
                idx > 0 ? "border-l dark:border-[#2E2E2E]" : ""
              }`}
            >
              {p.label}
            </button>
          ))}
        </fieldset>
      </div>

      {/* Zone 3: Undo/Redo, Theme & Dock Toggle */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="flex items-center border dark:border-[#2E2E2E]">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
            className="min-h-10 min-w-10 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed hover:bg-[#E5E5E5] dark:hover:bg-[#1E1E1E]"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl+Y)"
            aria-label="Redo"
            className="min-h-10 min-w-10 border-l dark:border-[#2E2E2E] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed hover:bg-[#E5E5E5] dark:hover:bg-[#1E1E1E]"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          title={
            theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"
          }
          aria-label={
            theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"
          }
          className="min-h-10 px-3 border dark:border-[#2E2E2E] flex items-center gap-2 text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer hover:bg-[#E5E5E5] dark:hover:bg-[#1E1E1E]"
        >
          {theme === "dark" ? (
            <Sun className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Moon className="w-4 h-4" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleDock}
          title={dockOpen ? "Collapse side panel" : "Expand side panel"}
          aria-label={dockOpen ? "Collapse side panel" : "Expand side panel"}
          className="min-h-10 px-3 border dark:border-[#2E2E2E] flex items-center gap-2 text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer bg-[#0A0A0A] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A]"
        >
          {dockOpen ? (
            <PanelRightClose className="w-4 h-4" aria-hidden="true" />
          ) : (
            <PanelRightOpen className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </header>
  );
};
