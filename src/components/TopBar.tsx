import {
  Box,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Redo2,
  Sun,
  Undo2,
} from "lucide-react";
import type React from "react";
import { useEffect, useRef, useState } from "react";
import type {
  CameraPreset,
  CameraProjection,
  ThemeMode,
} from "../types/packing";

interface TopBarProps {
  snapStep: number;
  onChangeSnapStep: (s: number) => void;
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
  snapStep,
  onChangeSnapStep,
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
  const [showHelp, setShowHelp] = useState(false);
  const helpRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showHelp) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (helpRef.current && !helpRef.current.contains(e.target as Node)) {
        setShowHelp(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowHelp(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [showHelp]);

  return (
    <header className="w-full shrink-0 border-b px-4 py-2 flex flex-wrap items-center justify-between gap-3 z-20">
      <div className="flex items-center gap-2.5 shrink-0">
        <Box className="w-5 h-5 stroke-[2.25]" aria-hidden="true" />
        <span className="text-base font-bold tracking-tight whitespace-nowrap">
          CRATEPACK
        </span>
      </div>

      {/* Snap-to-Grid, Camera Projection & Presets */}
      <div className="flex flex-wrap items-center gap-2">
        <fieldset className="flex border" aria-label="Snap to grid">
          {([1, 10, 50, 200] as const).map((step) => (
            <button
              key={step}
              type="button"
              onClick={() => onChangeSnapStep(step)}
              aria-pressed={snapStep === step}
              className={`min-h-10 px-3 ${snapStep === step && "bg-foreground text-background"}`}
            >
              {step}
            </button>
          ))}
        </fieldset>

        <fieldset className="flex border" aria-label="Camera projection">
          <button
            type="button"
            onClick={() => onChangeProjection("orthogonal")}
            className={`min-h-10 px-3 ${projection === "orthogonal" && "bg-foreground text-background"}`}
          >
            ORTHO
          </button>
          <button
            type="button"
            onClick={() => onChangeProjection("perspective")}
            className={`min-h-10 px-3 ${projection === "perspective" && "bg-foreground text-background"}`}
          >
            PERSP
          </button>
        </fieldset>

        <fieldset
          className="flex items-center border"
          aria-label="Camera presets"
        >
          {PRESETS.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onTriggerPreset(p.id)}
              className={`min-h-10 px-3 ${idx > 0 ? "border-l" : ""}`}
            >
              {p.label}
            </button>
          ))}
        </fieldset>
      </div>

      {/* Zone 3: Undo/Redo, Theme & Dock Toggle */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="flex items-center border">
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
            className="min-h-10 min-w-10 border-l flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed hover:bg-[#E5E5E5] dark:hover:bg-[#1E1E1E]"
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
          className="min-h-10 px-3 border flex items-center gap-2 text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer hover:bg-[#E5E5E5] dark:hover:bg-[#1E1E1E]"
        >
          {theme === "dark" ? (
            <Sun className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Moon className="w-4 h-4" aria-hidden="true" />
          )}
        </button>

        <div ref={helpRef} className="relative">
          <button
            type="button"
            onClick={() => setShowHelp((prev) => !prev)}
            aria-label="Help"
            aria-expanded={showHelp}
            title="Controls & Help"
            className="min-h-10 min-w-10 border flex items-center justify-center font-bold transition-colors cursor-pointer hover:bg-[#E5E5E5] dark:hover:bg-[#1E1E1E]"
          >
            ?
          </button>
          {showHelp && (
            <div
              role="dialog"
              aria-label="Controls help"
              className="absolute right-0 top-full mt-2 w-64 border bg-background p-4 z-30"
            >
              <ul className="space-y-2 leading-relaxed">
                <li>
                  <strong>Chuột Trái</strong> đặt hộp
                </li>
                <li>
                  <strong>Chuột Phải</strong> xoay hộp
                </li>
                <li>
                  <strong>Chuột Giữa</strong> xoá hộp
                </li>
              </ul>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleDock}
          title={dockOpen ? "Collapse side panel" : "Expand side panel"}
          aria-label={dockOpen ? "Collapse side panel" : "Expand side panel"}
          className="min-h-10 px-3 border flex items-center gap-2 text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer bg-[#0A0A0A] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A]"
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
