import {
  Box,
  Boxes,
  Camera,
  Layers,
  Magnet,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Redo2,
  Sun,
  Undo2,
} from "lucide-react";
import { OUTLINE_LIMITS } from "../../constants/defaults";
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
  { id: "iso", label: "I" },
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
  const _setSnapGrid = usePackingStore((s) => s.setSnapGrid);
  const toggleSnapSurface = usePackingStore((s) => s.toggleSnapSurface);
  const setProjection = usePackingStore((s) => s.setProjection);
  const triggerViewPreset = usePackingStore((s) => s.triggerViewPreset);
  const triggerCapture = usePackingStore((s) => s.triggerCapture);
  const _toggleShowPlane = usePackingStore((s) => s.toggleShowPlane);
  const toggleShowCrate = usePackingStore((s) => s.toggleShowCrate);
  const _toggleMonochrome = usePackingStore((s) => s.toggleMonochrome);
  const toggleWhiteBoxes = usePackingStore((s) => s.toggleWhiteBoxes);
  const toggleFadeLowerLayers = usePackingStore((s) => s.toggleFadeLowerLayers);
  const setOutlineThickness = usePackingStore((s) => s.setOutlineThickness);
  const toggleTheme = usePackingStore((s) => s.toggleTheme);
  const toggleSidebar = usePackingStore((s) => s.toggleSidebar);

  return (
    <header className="top-md left-md right-md gap-md fixed z-3 flex items-center justify-between">
      <div className="bg-surface p-sm gap-xs flex border">
        <Button
          icon={<Undo2 size={16} />}
          disabled={!canUndo}
          tooltip="CTRL+Z"
          onClick={undo}
        />
        <Button
          icon={<Redo2 size={16} />}
          disabled={!canRedo}
          tooltip="CTRL+Y"
          onClick={redo}
        />
      </div>

      <div className="bg-surface p-sm gap-xs hide-scrollbar flex items-center overflow-x-auto border">
        <Button
          icon={<Magnet size={16} />}
          active={preferences.snapSurface}
          tooltip="SNAP"
          onClick={toggleSnapSurface}
        />

        <div className="ui-divider-v" />

        <Tooltip content="PROJECTION">
          <fieldset className="ui-seg-group shrink-0" aria-label="PROJECTION">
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

        <div className="ui-divider-v" />

        <Tooltip content="VIEW">
          <fieldset className="ui-seg-group shrink-0" aria-label="VIEW">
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

        <Tooltip content="CRATE">
          <Button
            icon={<Box size={16} />}
            onClick={toggleShowCrate}
            active={preferences.showCrate}
          />
        </Tooltip>

        <Tooltip content="BOX COLOR">
          <Button
            icon={<Boxes size={16} />}
            onClick={toggleWhiteBoxes}
            active={!preferences.whiteBoxes}
          />
        </Tooltip>

        <Button
          icon={<Layers size={16} />}
          onClick={toggleFadeLowerLayers}
          active={preferences.fadeLowerLayers}
          tooltip="FADE LOWER LAYERS"
        />

        <div className="ui-divider-v" />

        <NumberSlider
          value={preferences.outlineThickness}
          min={OUTLINE_LIMITS.min}
          max={OUTLINE_LIMITS.max}
          step={OUTLINE_LIMITS.step}
          prefix="OUTLINE"
          tooltip="BOX OUTLINE THICKNESS"
          className="w-24"
          onChange={setOutlineThickness}
        />

        <div className="ui-divider-v" />

        <Button
          icon={<Camera size={16} />}
          tooltip="CAPTURE VIEWPORT"
          onClick={triggerCapture}
        />
      </div>

      <div className="bg-surface p-sm gap-xs flex border">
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
