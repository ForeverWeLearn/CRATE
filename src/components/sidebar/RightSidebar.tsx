import { useMemo } from "react";
import { CRATE_LIMITS } from "../../constants/defaults";
import { usePackingStore } from "../../store/usePackingStore";
import { Button } from "../ui/Button";
import { NumberSlider } from "../ui/NumberSlider";
import { BoxTypeItem } from "./BoxTypeItem";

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
  const resetWorkspace = usePackingStore((s) => s.resetWorkspace);
  const unpackAllBoxes = usePackingStore((s) => s.unpackAllBoxes);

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

  return (
    <aside
      aria-hidden={!open}
      className={`bg-surface right-md bottom-md fixed top-16 z-2 flex w-32 flex-col border lg:w-64 ${
        open
          ? "pointer-events-auto translate-x-0"
          : "pointer-events-none translate-x-999"
      }`}
    >
      <div className="p-md gap-xs flex shrink-0 flex-col">
        <div
          className="h-unit border-border-strong relative w-full overflow-hidden border"
          role="progressbar"
          aria-valuenow={fillPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="VOLUME EFFICIENCY"
        >
          <div className="ui-efficiency-layer text-fg">
            <span>
              {totalPlaced}/{totalRequired}
            </span>
            <span>{fillPct}%</span>
          </div>
          <div
            className="ui-efficiency-layer bg-accent text-accent-fg"
            style={{ clipPath: `inset(0 ${100 - fillPct}% 0 0)` }}
          >
            <span>
              {totalPlaced}/{totalRequired}
            </span>
            <span>{fillPct}%</span>
          </div>
        </div>

        <div className="gap-xs grid lg:grid-cols-3">
          <NumberSlider
            value={crate.l}
            min={CRATE_LIMITS.min}
            max={CRATE_LIMITS.max}
            step={CRATE_LIMITS.step}
            prefix="L"
            suffix="MM"
            tooltip="CRATE LENGTH"
            tooltipSide="bottom"
            className="w-full cursor-w-resize"
            onChange={(val) => updateCrateDim("l", val)}
          />
          <NumberSlider
            value={crate.w}
            min={CRATE_LIMITS.min}
            max={CRATE_LIMITS.max}
            step={CRATE_LIMITS.step}
            prefix="W"
            suffix="MM"
            tooltip="CRATE WIDTH"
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
            suffix="MM"
            tooltip="CRATE HEIGHT"
            tooltipSide="bottom"
            className="w-full cursor-w-resize"
            onChange={(val) => updateCrateDim("h", val)}
          />
        </div>
      </div>

      <div className="ui-divider-h" />

      <div className="p-md gap-xs grid shrink-0 grid-cols-2">
        <Button
          label="NEW BOX"
          tooltip="CREATE NEW BOX"
          tooltipSide="bottom"
          className="w-full"
          onClick={onOpenNewBox}
        />
        <Button
          label="FROM CSV"
          tooltip="IMPORT BOXES FROM CSV"
          tooltipSide="bottom"
          className="w-full"
          onClick={onOpenCsv}
        />
      </div>

      <div className="ui-divider-h" />

      <div className="p-md gap-xs grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-2">
        {boxTypes.length === 0 ? (
          <div className="text-muted col-span-full m-auto">NO BOX</div>
        ) : (
          boxTypes.map((bt) => (
            <BoxTypeItem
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

      <div className="ui-divider-h" />

      <div className="p-md gap-xs grid lg:grid-cols-2">
        <Button
          label="CLEAR"
          tooltip="UNPACK ALL BOXES"
          tooltipSide="top"
          className="w-full"
          onClick={unpackAllBoxes}
        />
        <Button
          label="TEMPLATE"
          tooltip="RESET WORKSPACE TO TEMPLATE"
          tooltipSide="top"
          className="w-full"
          onClick={resetWorkspace}
        />
      </div>
    </aside>
  );
}
