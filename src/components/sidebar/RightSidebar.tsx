import { useMemo } from "react";
import { CRATE_LIMITS } from "../../constants/defaults";
import { usePackingStore } from "../../store/usePackingStore";
import { Button } from "../ui/Button";
import { NumberSlider } from "../ui/NumberSlider";
import { Tooltip } from "../ui/Tooltip";
import { BoxTypeRow } from "./BoxTypeRow";

interface RightSidebarProps {
  onOpenNewBox: () => void;
  onOpenCsv: () => void;
}

export function RightSidebar({ onOpenNewBox, onOpenCsv }: RightSidebarProps) {
  const open = usePackingStore((s) => s.sidebarOpen);
  const crate = usePackingStore((s) => s.crate);
  const boxTypes = usePackingStore((s) => s.boxTypes);
  const placedBoxes = usePackingStore((s) => s.placedBoxes);
  const updateCrateDim = usePackingStore((s) => s.updateCrateDim);
  const renameBoxType = usePackingStore((s) => s.renameBoxType);
  const setBoxQuantity = usePackingStore((s) => s.setBoxQuantity);
  const setActiveDrag = usePackingStore((s) => s.setActiveDrag);

  const placedCountByType = useMemo(() => {
    const counts = new Map<string, number>();
    for (const pb of placedBoxes)
      counts.set(pb.typeId, (counts.get(pb.typeId) ?? 0) + 1);
    return counts;
  }, [placedBoxes]);

  const maxDim = useMemo(() => {
    let m = 100;
    for (const bt of boxTypes) m = Math.max(m, bt.l, bt.w, bt.h);
    return m;
  }, [boxTypes]);

  const totalRequired = useMemo(
    () => boxTypes.reduce((sum, bt) => sum + bt.quantity, 0),
    [boxTypes],
  );

  const totalPlaced = placedBoxes.length;
  const crateVol = crate.l * crate.w * crate.h;
  const packedVol = useMemo(() => {
    const map = new Map(boxTypes.map((b) => [b.id, b]));
    return placedBoxes.reduce((sum, pb) => {
      const bt = map.get(pb.typeId);
      return bt ? sum + bt.l * bt.w * bt.h : sum;
    }, 0);
  }, [boxTypes, placedBoxes]);

  const fillPct =
    crateVol > 0 ? Math.min(100, Math.round((packedVol / crateVol) * 100)) : 0;
  const efficiencyText = `${totalPlaced}/${totalRequired} - ${fillPct}%`;

  return (
    <aside
      aria-hidden={!open}
      className={`ui-panel fixed top-1/2 -translate-y-1/2 right-3 z-20 w-xl h-fit min-h-[40svh] max-h-[80svh] flex flex-col ${
        open
          ? "translate-x-0 pointer-events-auto"
          : "translate-x-999 pointer-events-none"
      }`}
    >
      <div className="p-3 flex flex-col gap-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <span className="ui-label">CRATE (MM)</span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <NumberSlider
            value={crate.l}
            min={CRATE_LIMITS.min}
            max={CRATE_LIMITS.max}
            step={CRATE_LIMITS.step}
            prefix="L"
            tooltip="CRATE LENGTH (300-3000 MM)"
            tooltipSide="left"
            className="w-full cursor-w-resize"
            onChange={(val) => updateCrateDim("l", val)}
          />
          <NumberSlider
            value={crate.w}
            min={CRATE_LIMITS.min}
            max={CRATE_LIMITS.max}
            step={CRATE_LIMITS.step}
            prefix="W"
            tooltip="CRATE WIDTH (300-3000 MM)"
            tooltipSide="bottom"
            className="w-full cursor-w-resize"
            onChange={(val) => updateCrateDim("w", val)}
          />
          <NumberSlider
            value={crate.h}
            min={CRATE_LIMITS.min}
            max={CRATE_LIMITS.max}
            step={CRATE_LIMITS.step}
            prefix="H"
            tooltip="CRATE HEIGHT (300-3000 MM)"
            tooltipSide="bottom"
            className="w-full cursor-w-resize"
            onChange={(val) => updateCrateDim("h", val)}
          />
        </div>

        <Tooltip
          content={`PACKED ${totalPlaced}/${totalRequired} · VOLUME ${fillPct}%`}
          side="left"
        >
          <div
            className="ui-efficiency-bar"
            role="progressbar"
            aria-valuenow={fillPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="VOLUME EFFICIENCY"
          >
            <div className="ui-efficiency-layer text-fg">{efficiencyText}</div>
            <div
              className="ui-efficiency-layer bg-accent text-accent-fg transition-[clip-path] duration-150 ease-out"
              style={{ clipPath: `inset(0 ${100 - fillPct}% 0 0)` }}
            >
              {efficiencyText}
            </div>
          </div>
        </Tooltip>
      </div>

      <div className="ui-divider-h" />

      <div className="p-3 grid grid-cols-2 gap-2 shrink-0">
        <Button
          label="NEW BOX"
          tooltip="CREATE NEW BOX TYPE"
          tooltipSide="bottom"
          className="w-full"
          onClick={onOpenNewBox}
        />
        <Button
          label="CSV"
          tooltip="IMPORT BOXES FROM CSV"
          tooltipSide="bottom"
          className="w-full"
          onClick={onOpenCsv}
        />
      </div>

      <div className="ui-divider-h" />

      <div className="flex-1 min-h-0 overflow-y-auto p-3 flex flex-col gap-2">
        {boxTypes.length === 0 ? (
          <div className="py-8 text-center text-muted">NO BOX TYPES</div>
        ) : (
          boxTypes.map((bt) => (
            <BoxTypeRow
              key={bt.id}
              boxType={bt}
              placedCount={placedCountByType.get(bt.id) ?? 0}
              maxDim={maxDim}
              crateVol={crateVol}
              onRename={renameBoxType}
              onSetQty={setBoxQuantity}
              onStartDrag={(typeId, clientX, clientY) =>
                setActiveDrag({
                  mode: "new",
                  typeId,
                  rotated: false,
                  clientX,
                  clientY,
                  overCanvas: false,
                })
              }
            />
          ))
        )}
      </div>
    </aside>
  );
}
