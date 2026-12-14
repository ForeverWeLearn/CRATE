import { Eye, EyeOff, Plus } from "lucide-react";
import { useMemo } from "react";
import { usePackingStore } from "../../store/usePackingStore";
import { Button } from "../ui/Button";
import { Tooltip } from "../ui/Tooltip";

export function LeftSidebar() {
  const layerCount = usePackingStore((s) => s.layerCount);
  const activeLayer = usePackingStore((s) => s.activeLayer);
  const viewLayer = usePackingStore((s) => s.viewLayer);
  const fadeLowerLayers = usePackingStore((s) => s.preferences.fadeLowerLayers);
  const placedBoxes = usePackingStore((s) => s.placedBoxes);
  const addLayer = usePackingStore((s) => s.addLayer);
  const setActiveLayer = usePackingStore((s) => s.setActiveLayer);
  const toggleViewLayer = usePackingStore((s) => s.toggleViewLayer);

  const countByLayer = new Map<number, number>();
  for (const pb of placedBoxes) {
    countByLayer.set(pb.layer, (countByLayer.get(pb.layer) ?? 0) + 1);
  }
  const isTopLayerEmpty = (countByLayer.get(layerCount) ?? 0) === 0;

  const layers = useMemo(
    () => Array.from({ length: layerCount }, (_, idx) => layerCount - idx),
    [layerCount],
  );

  return (
    <aside
      aria-label="LAYERS"
      className="bg-surface left-md fixed top-[50svh] z-2 flex translate-y-[-50%] flex-col border"
    >
      <div className="p-sm shrink-0">
        <Button
          icon={<Plus size={16} />}
          disabled={isTopLayerEmpty}
          tooltip={isTopLayerEmpty ? "TOP LAYER IS EMPTY" : "ADD LAYER"}
          tooltipSide="right"
          className="w-full"
          onClick={addLayer}
        />
      </div>

      <div className="ui-divider-h" />

      <div className="p-sm gap-xs flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="gap-xs flex flex-col">
          {layers.map((layer) => {
            const isActive = activeLayer === layer;
            const isViewTarget = viewLayer === layer;
            const isFaded =
              fadeLowerLayers && viewLayer !== null && layer < viewLayer;
            const isHidden = viewLayer !== null && layer > viewLayer;
            const boxCount = countByLayer.get(layer) ?? 0;

            return (
              <div
                key={layer}
                className={`flex items-center border ${
                  isActive ? "border-border-strong" : "border-border"
                } ${isHidden ? "opacity-35" : isFaded ? "opacity-50" : ""}`}
              >
                <Tooltip
                  content={`ACTIVE LAYER ${layer}`}
                  side="right"
                  className="flex-1"
                >
                  <button
                    type="button"
                    onClick={() => setActiveLayer(layer)}
                    aria-pressed={isActive}
                    className={`h-unit min-w-unit px-sm gap-sm flex flex-1 cursor-pointer items-center justify-between font-semibold tracking-wider whitespace-nowrap ${
                      isActive
                        ? "bg-accent text-accent-fg"
                        : "bg-surface text-fg hover:bg-surface-alt"
                    }`}
                  >
                    <span>LAYER {layer}</span>
                    <span>[{boxCount}]</span>
                  </button>
                </Tooltip>

                <div className="bg-border h-full w-px shrink-0" />

                <Button
                  icon={isHidden ? <EyeOff size={15} /> : <Eye size={15} />}
                  active={isViewTarget}
                  tooltip={
                    isViewTarget ? "SHOW ALL LAYERS" : `VIEW BY LAYER ${layer}`
                  }
                  tooltipSide="right"
                  className="border-0"
                  onClick={() => toggleViewLayer(layer)}
                />
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
