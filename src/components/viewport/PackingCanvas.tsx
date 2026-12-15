import { Minus, Plus, Rotate3d, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { PackingViewportEngine } from "../../scene/PackingViewportEngine";
import { usePackingStore } from "../../store/usePackingStore";
import { Button } from "../ui/Button";
import { Tooltip } from "../ui/Tooltip";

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
  const captureTrigger = usePackingStore((s) => s.captureTrigger);
  const lastCaptureTriggerRef = useRef(captureTrigger);
  const layerCount = usePackingStore((s) => s.layerCount);
  const viewLayer = usePackingStore((s) => s.viewLayer);

  const _setSelectedBoxId = usePackingStore((s) => s.setSelectedBoxId);
  const setActiveDrag = usePackingStore((s) => s.setActiveDrag);
  const rotateActiveDrag = usePackingStore((s) => s.rotateActiveDrag);
  const placeNewBox = usePackingStore((s) => s.placeNewBox);
  const _commitPlacedBoxMove = usePackingStore((s) => s.commitPlacedBoxMove);
  const rotateSelectedBox = usePackingStore((s) => s.rotateSelectedBox);
  const unpackPlacedBox = usePackingStore((s) => s.unpackPlacedBox);
  const setBoxLayer = usePackingStore((s) => s.setBoxLayer);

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
        viewLayer: initial.viewLayer,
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
      {
        crate,
        boxTypes,
        placedBoxes,
        boxTypesMap,
        selectedBoxId,
        viewLayer,
        preferences,
      },
      cameraPresetTrigger,
    );
  }, [
    crate,
    boxTypes,
    placedBoxes,
    boxTypesMap,
    selectedBoxId,
    viewLayer,
    preferences,
    cameraPresetTrigger,
  ]);

  useEffect(() => {
    if (captureTrigger === lastCaptureTriggerRef.current) return;
    lastCaptureTriggerRef.current = captureTrigger;

    const filename =
      viewLayer !== null ? `LAYER ${viewLayer}.png` : "OVERVIEW.png";
    void engineRef.current?.captureCratePng(100).then((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    });
  }, [captureTrigger, viewLayer]);

  const isDraggingNew = activeDrag?.mode === "new";

  useEffect(() => {
    if (!isDraggingNew) {
      engineRef.current?.setExternalDragging(false);
      engineRef.current?.clearExternalDrag();
      return;
    }

    engineRef.current?.setExternalDragging(true);
    document.body.style.cursor = "grabbing";

    let rightDown = false;
    let leftSeen = false;
    let finished = false;

    const initial = usePackingStore.getState().activeDrag;
    if (initial) {
      engineRef.current?.updateExternalDrag(
        initial.typeId,
        initial.rotated,
        initial.clientX,
        initial.clientY,
      );
    }

    const syncExternalGhost = (clientX: number, clientY: number) => {
      const drag = usePackingStore.getState().activeDrag;
      if (!drag) return;
      drag.clientX = clientX;
      drag.clientY = clientY;
      if (badgeRef.current) {
        badgeRef.current.style.left = `${clientX + 14}px`;
        badgeRef.current.style.top = `${clientY + 14}px`;
      }
      engineRef.current?.updateExternalDrag(
        drag.typeId,
        drag.rotated,
        clientX,
        clientY,
      );
    };

    const triggerRotate = (clientX: number, clientY: number) => {
      rotateActiveDrag();
      syncExternalGhost(clientX, clientY);
    };

    const finishDrag = () => {
      if (finished) return;
      finished = true;
      const drag = usePackingStore.getState().activeDrag;
      const result = engineRef.current?.getLastExternalResult();
      if (drag && result?.valid) {
        placeNewBox(drag.typeId, result.x, result.y, result.z, drag.rotated);
      }
      engineRef.current?.clearExternalDrag();
      setActiveDrag(null);
    };

    const onMove = (e: PointerEvent) => {
      if ((e.buttons & 1) !== 0) {
        leftSeen = true;
      } else if (leftSeen) {
        syncExternalGhost(e.clientX, e.clientY);
        finishDrag();
        return;
      }

      const rightPressed = (e.buttons & 2) !== 0;
      if (rightPressed && !rightDown) {
        rightDown = true;
        triggerRotate(e.clientX, e.clientY);
        return;
      }
      if (!rightPressed) {
        rightDown = false;
      }

      syncExternalGhost(e.clientX, e.clientY);
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 2) {
        e.preventDefault();
        if (!rightDown) {
          rightDown = true;
          triggerRotate(e.clientX, e.clientY);
        }
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 2) {
        rightDown = false;
      } else if (e.button === 0 && !finished) {
        syncExternalGhost(e.clientX, e.clientY);
        finishDrag();
      }
    };

    const onContext = (e: MouseEvent) => e.preventDefault();

    const onUp = (e: PointerEvent) => {
      if (finished) return;
      if (e.button !== 0 && !(leftSeen && (e.buttons & 1) === 0)) return;
      syncExternalGhost(e.clientX, e.clientY);
      finishDrag();
    };

    const onCancel = () => {
      if (finished) return;
      finished = true;
      engineRef.current?.clearExternalDrag();
      setActiveDrag(null);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("contextmenu", onContext);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);

    return () => {
      document.body.style.cursor = "";
      engineRef.current?.setExternalDragging(false);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("contextmenu", onContext);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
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
    <div className="relative h-full w-full overflow-hidden">
      <div ref={mountRef} className="h-full w-full cursor-all-scroll" />

      {activeDrag && (
        <div
          ref={badgeRef}
          className="bg-fg text-bg pointer-events-none fixed z-40 px-2 py-1 font-medium"
          style={{
            left: activeDrag.clientX + 14,
            top: activeDrag.clientY + 14,
          }}
        >
          {boxTypesMap.get(activeDrag.typeId)?.name ?? "BOX"}
        </div>
      )}

      {selectedBox && selectedType && !activeDrag && (
        <div className="bg-surface gap-xs p-sm fixed bottom-12 left-1/2 z-20 flex -translate-x-1/2 items-center border">
          <div className="flex items-center">
            <Button
              icon={<Minus size={14} />}
              disabled={selectedBox.layer <= 1}
              tooltip="PREVIOUS LAYER"
              tooltipSide="top"
              onClick={() => setBoxLayer(selectedBox.id, selectedBox.layer - 1)}
            />
            <Tooltip content="BOX LAYER" side="top">
              <div className="h-unit min-w-unit px-sm flex items-center justify-center border-y font-semibold">
                L{selectedBox.layer}
              </div>
            </Tooltip>
            <Button
              icon={<Plus size={14} />}
              disabled={selectedBox.layer >= layerCount}
              tooltip="NEXT LAYER"
              tooltipSide="top"
              onClick={() => setBoxLayer(selectedBox.id, selectedBox.layer + 1)}
            />
          </div>
          <div className="ui-divider-v" />
          <Button
            icon={<Rotate3d size={16} />}
            tooltip="ROTATE 90° [R / RIGHT CLICK]"
            tooltipSide="top"
            onClick={() => rotateSelectedBox(selectedBox.id)}
          />
          <Button
            icon={<Trash2 size={16} />}
            tooltip="UNPACK BOX [DEL]"
            tooltipSide="top"
            onClick={() => unpackPlacedBox(selectedBox.id)}
          />
        </div>
      )}
    </div>
  );
}
