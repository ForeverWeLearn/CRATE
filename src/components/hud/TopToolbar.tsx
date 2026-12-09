import {
  Magnet,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Redo2,
  Sun,
  Undo2,
} from "lucide-react";
import { OUTLINE_LIMITS, SNAP_GRID_OPTIONS } from "../../constants/defaults";
import { usePackingStore } from "../../store/usePackingStore";
import type { ProjectionMode, ViewPreset } from "../../types/packing";
import { Button } from "../ui/Button";
import { NumberSlider } from "../ui/NumberSlider";
import { Tooltip } from "../ui/Tooltip";

const PROJECTIONS: Array<{ id: ProjectionMode; label: string }> = [
  { id: "ortho", label: "ORTHO" },
  { id: "persp", label: "PERSP" },
  { id: "oblique", label: "OBLIQ" },
];

const VIEW_PRESETS: Array<{ id: ViewPreset; label: string }> = [
  { id: "iso", label: "ISO" },
  { id: "x", label: "X" },
  { id: "y", label: "Y" },
  { id: "z", label: "Z" },
];

export function TopToolbar() {
  const preferences = usePackingStore((s) => s.preferences);
  const canUndo = usePackingStore((s) => s.undoStack.length > 0);
  const canRedo = usePackingStore((s) => s.redoStack.length > 0);
  const sidebarOpen = usePackingStore((s) => s.sidebarOpen);

  const undo = usePackingStore((s) => s.undo);
  const redo = usePackingStore((s) => s.redo);
  const setSnapGrid = usePackingStore((s) => s.setSnapGrid);
  const toggleSnapSurface = usePackingStore((s) => s.toggleSnapSurface);
  const setProjection = usePackingStore((s) => s.setProjection);
  const triggerViewPreset = usePackingStore((s) => s.triggerViewPreset);
  const toggleShowPlane = usePackingStore((s) => s.toggleShowPlane);
  const toggleShowCrate = usePackingStore((s) => s.toggleShowCrate);
  const toggleMonochrome = usePackingStore((s) => s.toggleMonochrome);
  const toggleWhiteBoxes = usePackingStore((s) => s.toggleWhiteBoxes);
  const setOutlineThickness = usePackingStore((s) => s.setOutlineThickness);
  const toggleTheme = usePackingStore((s) => s.toggleTheme);
  const toggleSidebar = usePackingStore((s) => s.toggleSidebar);

  return (
    <header className="ui-panel fixed top-3 left-3 right-3 z-30 flex items-center gap-unit p-2">
      <div className="flex-1 min-w-fit flex items-center justify-start gap-2">
        <Button
          icon={<Undo2 size={16} />}
          disabled={!canUndo}
          tooltip="UNDO (CTRL+Z)"
          onClick={undo}
        />
        <Button
          icon={<Redo2 size={16} />}
          disabled={!canRedo}
          tooltip="REDO (CTRL+Y)"
          onClick={redo}
        />
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1.5 min-w-0">
        <Tooltip content="SNAP TO GRID (MM)">
          <fieldset className="ui-seg-group shrink-0" aria-label="SNAP TO GRID">
            {SNAP_GRID_OPTIONS.map((step) => (
              <button
                key={step}
                type="button"
                onClick={() => setSnapGrid(step)}
                className={`ui-seg-item ${
                  preferences.snapGrid === step ? "ui-seg-item-active" : ""
                }`}
              >
                {step}
              </button>
            ))}
          </fieldset>
        </Tooltip>

        <Button
          icon={<Magnet size={16} />}
          active={preferences.snapSurface}
          tooltip="SNAP TO SURFACES"
          onClick={toggleSnapSurface}
        />

        <div className="ui-divider-v" />

        <Tooltip content="PROJECTION MODE">
          <fieldset
            className="ui-seg-group shrink-0"
            aria-label="PROJECTION MODE"
          >
            {PROJECTIONS.map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setProjection(mode.id)}
                className={`ui-seg-item ${
                  preferences.projection === mode.id ? "ui-seg-item-active" : ""
                }`}
              >
                {mode.label}
              </button>
            ))}
          </fieldset>
        </Tooltip>

        <Tooltip content="VIEW PRESETS">
          <fieldset className="ui-seg-group shrink-0" aria-label="VIEW PRESETS">
            {VIEW_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => triggerViewPreset(preset.id)}
                className={`ui-seg-item ${
                  preferences.viewPreset === preset.id
                    ? "ui-seg-item-active"
                    : ""
                }`}
              >
                {preset.label}
              </button>
            ))}
          </fieldset>
        </Tooltip>

        <div className="ui-divider-v" />

        <Tooltip content="FILTER MODE">
          <fieldset className="ui-seg-group shrink-0" aria-label="SNAP TO GRID">
            <button
              type="button"
              onClick={toggleShowPlane}
              className={`ui-seg-item ${
                preferences.showPlane ? "ui-seg-item-active" : ""
              }`}
            >
              PLANE
            </button>
            <button
              type="button"
              onClick={toggleShowCrate}
              className={`ui-seg-item ${
                preferences.showCrate ? "ui-seg-item-active" : ""
              }`}
            >
              CRATE
            </button>
          </fieldset>
        </Tooltip>

        <div className="ui-divider-v" />

        <Tooltip content="FILTER MODE">
          <fieldset className="ui-seg-group shrink-0" aria-label="SNAP TO GRID">
            <button
              type="button"
              onClick={toggleMonochrome}
              className={`ui-seg-item ${
                preferences.monochrome ? "ui-seg-item-active" : ""
              }`}
            >
              MONO
            </button>
            <button
              type="button"
              onClick={toggleWhiteBoxes}
              className={`ui-seg-item ${
                preferences.whiteBoxes ? "ui-seg-item-active" : ""
              }`}
            >
              WHITE
            </button>
          </fieldset>
        </Tooltip>

        <div className="ui-divider-v" />

        <NumberSlider
          value={preferences.outlineThickness}
          min={OUTLINE_LIMITS.min}
          max={OUTLINE_LIMITS.max}
          step={OUTLINE_LIMITS.step}
          prefix="EDGE"
          tooltip="BOX OUTLINE THICKNESS (0-4)"
          className="w-slider shrink-0"
          onChange={setOutlineThickness}
        />
      </div>

      <div className="flex-1 min-w-fit flex items-center justify-end gap-2">
        <Button
          icon={
            preferences.theme === "dark" ? (
              <Sun size={16} />
            ) : (
              <Moon size={16} />
            )
          }
          tooltip={preferences.theme === "dark" ? "LIGHT MODE" : "DARK MODE"}
          onClick={toggleTheme}
        />
        <Button
          icon={
            sidebarOpen ? (
              <PanelRightClose size={16} />
            ) : (
              <PanelRightOpen size={16} />
            )
          }
          active={sidebarOpen}
          tooltip={sidebarOpen ? "HIDE SIDEBAR" : "SHOW SIDEBAR"}
          onClick={toggleSidebar}
        />
      </div>
    </header>
  );
}
