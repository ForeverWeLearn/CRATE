import { useEffect } from "react";
import { usePackingStore } from "./usePackingStore";

export function useWorkspaceHotkeys() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingText =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      const store = usePackingStore.getState();

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        if (isEditingText) return;
        e.preventDefault();
        if (e.shiftKey) store.redo();
        else store.undo();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y") {
        if (isEditingText) return;
        e.preventDefault();
        store.redo();
        return;
      }

      if (isEditingText) return;

      if (e.key === "Escape") {
        store.setActiveDrag(null);
        store.setSelectedBoxId(null);
        return;
      }

      if (
        (e.key === "Delete" || e.key === "Backspace") &&
        store.selectedBoxId
      ) {
        e.preventDefault();
        store.removePlacedBox(store.selectedBoxId);
        return;
      }

      if (e.key.toLowerCase() === "r") {
        if (store.activeDrag) {
          e.preventDefault();
          store.rotateActiveDrag();
        } else if (store.selectedBoxId) {
          e.preventDefault();
          store.rotateSelectedBox(store.selectedBoxId);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
