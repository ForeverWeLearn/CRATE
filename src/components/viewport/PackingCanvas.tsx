import { Rotate3d, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { PackingViewportEngine } from "../../scene/PackingViewportEngine";
import { usePackingStore } from "../../store/usePackingStore";
import { Button } from "../ui/Button";

export function PackingCanvas() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<PackingViewportEngine | null>(null);
  const badgeRef = useRef<HTMLDivElement>(null);

  const crate = usePackingStore((s) => s.crate);
  const boxTypes = usePackingStore((s) => s.boxTypes);
  const placedBoxes = usePackingStore((s) => s.placedBoxes);
  const selectedBoxId = usePackingStore((s) => s.selectedBoxId);
  const activeDrag = usePackingStore((s) => s.activeDrag);
  const preferences = usePackingStore((s) => s.preferences);
  const cameraPresetTrigger = usePackingStore((s) => s.cameraPresetTrigger);

  const _setSelectedBoxId = usePackingStore((s) => s.setSelectedBoxId);
  const setActiveDrag = usePackingStore((s) => s.setActiveDrag);
  const rotateActiveDrag = usePackingStore((s) => s.rotateActiveDrag);
  const placeNewBox = usePackingStore((s) => s.placeNewBox);
  const _commitPlacedBoxMove = usePackingStore((s) => s.commitPlacedBoxMove);
  const rotateSelectedBox = usePackingStore((s) => s.rotateSelectedBox);
  const removePlacedBox = usePackingStore((s) => s.removePlacedBox);

  const boxTypesMap = useMemo(
    () => new Map(boxTypes.map((bt) => [bt.id, bt])),
    [boxTypes],
  );

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const initial = usePackingStore.getState();
    const initialMap = new Map(initial.boxTypes.map((bt) => [bt.id, bt]));

    const engine = new PackingViewportEngine(
      el,
      {
        crate: initial.crate,
        boxTypes: initial.boxTypes,
        placedBoxes: initial.placedBoxes,
        boxTypesMap: initialMap,
        selectedBoxId: initial.selectedBoxId,
        preferences: initial.preferences,
      },
      {
        onSelectBox: (id) => usePackingStore.getState().setSelectedBoxId(id),
        onCommitMove: (id, x, y, z, rot) =>
          usePackingStore.getState().commitPlacedBoxMove(id, x, y, z, rot),
        onRotatePlacedBox: (id) =>
          usePackingStore.getState().rotateSelectedBox(id),
        onRotateActiveDrag: () => usePackingStore.getState().rotateActiveDrag(),
      },
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.syncState(
      { crate, boxTypes, placedBoxes, boxTypesMap, selectedBoxId, preferences },
      cameraPresetTrigger,
    );
  }, [
    crate,
    boxTypes,
    placedBoxes,
    boxTypesMap,
    selectedBoxId,
    preferences,
    cameraPresetTrigger,
  ]);

  const isDraggingNew = activeDrag?.mode === "new";

  useEffect(() => {
    if (!isDraggingNew) {
      engineRef.current?.clearExternalDrag();
      return;
    }

    document.body.style.cursor = "grabbing";

    const initial = usePackingStore.getState().activeDrag;
    if (initial) {
      engineRef.current?.updateExternalDrag(
        initial.typeId,
        initial.rotated,
        initial.clientX,
        initial.clientY,
      );
    }

    const onMove = (e: PointerEvent) => {
      const drag = usePackingStore.getState().activeDrag;
      if (!drag) return;
      drag.clientX = e.clientX;
      drag.clientY = e.clientY;
      if (badgeRef.current) {
        badgeRef.current.style.left = `${e.clientX + 14}px`;
        badgeRef.current.style.top = `${e.clientY + 14}px`;
      }
      engineRef.current?.updateExternalDrag(
        drag.typeId,
        drag.rotated,
        e.clientX,
        e.clientY,
      );
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 2) {
        e.preventDefault();
        rotateActiveDrag();
      }
    };

    const onContext = (e: MouseEvent) => e.preventDefault();

    const onUp = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const drag = usePackingStore.getState().activeDrag;
      const result = engineRef.current?.getLastExternalResult();
      if (drag && result?.valid) {
        placeNewBox(drag.typeId, result.x, result.y, result.z, drag.rotated);
      }
      engineRef.current?.clearExternalDrag();
      setActiveDrag(null);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("contextmenu", onContext);
    window.addEventListener("pointerup", onUp);

    return () => {
      document.body.style.cursor = "";
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("contextmenu", onContext);
      window.removeEventListener("pointerup", onUp);
    };
  }, [isDraggingNew, placeNewBox, rotateActiveDrag, setActiveDrag]);

  useEffect(() => {
    const drag = usePackingStore.getState().activeDrag;
    if (drag && drag.mode === "new") {
      engineRef.current?.updateExternalDrag(
        drag.typeId,
        drag.rotated,
        drag.clientX,
        drag.clientY,
      );
    }
  }, [activeDrag?.rotated]);

  const selectedBox = selectedBoxId
    ? placedBoxes.find((b) => b.id === selectedBoxId)
    : undefined;
  const selectedType = selectedBox
    ? boxTypesMap.get(selectedBox.typeId)
    : undefined;

  return (
    <div className="relative w-full h-full overflow-hidden">
      <div ref={mountRef} className="w-full h-full cursor-all-scroll" />

      {activeDrag && (
        <div
          ref={badgeRef}
          className="fixed z-40 px-2 py-1 font-medium bg-fg text-bg pointer-events-none"
          style={{
            left: activeDrag.clientX + 14,
            top: activeDrag.clientY + 14,
          }}
        >
          {boxTypesMap.get(activeDrag.typeId)?.name ?? "BOX"} · RMB ROTATE
        </div>
      )}

      {selectedBox && selectedType && !activeDrag && (
        <div className="ui-panel fixed bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 p-2">
          <Button
            icon={<Rotate3d size={16} />}
            tooltip="ROTATE 90° (R / RIGHT CLICK)"
            tooltipSide="top"
            onClick={() => rotateSelectedBox(selectedBox.id)}
          />
          <Button
            icon={<Trash2 size={16} />}
            tooltip="REMOVE BOX (DEL)"
            tooltipSide="top"
            onClick={() => removePlacedBox(selectedBox.id)}
          />
        </div>
      )}
    </div>
  );
}
