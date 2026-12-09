import type React from "react";
import { useState } from "react";
import { BOX_LIMITS } from "../../constants/defaults";
import { usePackingStore } from "../../store/usePackingStore";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";
import { NumberSlider } from "../ui/NumberSlider";

interface NewBoxModalProps {
  open: boolean;
  onClose: () => void;
}

export function NewBoxModal({ open, onClose }: NewBoxModalProps) {
  const addBoxType = usePackingStore((s) => s.addBoxType);
  const [name, setName] = useState("");
  const [l, setL] = useState(400);
  const [w, setW] = useState(300);
  const [h, setH] = useState(200);
  const [quantity, setQuantity] = useState(1);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addBoxType({
      name: name.trim() || "BOX",
      l,
      w,
      h,
      quantity,
    });
    setName("");
    setQuantity(1);
    onClose();
  };

  return (
    <Modal open={open} title="NEW BOX TYPE" onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="flex items-end gap-2">
          <input
            id="new-box-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value.toUpperCase())}
            placeholder="BOX-ID"
            autoFocus
            className="ui-input"
          />
          <div className="inline-flex items-center">
            <NumberSlider
              prefix="QTY"
              min={1}
              max={100}
              value={quantity}
              onChange={() => setQuantity((q) => Math.max(1, q - 1))}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <NumberSlider
            prefix="L"
            suffix="MM"
            value={l}
            min={BOX_LIMITS.min}
            max={BOX_LIMITS.max}
            step={BOX_LIMITS.step}
            tooltip="LENGTH (10-1500 MM)"
            className="w-full cursor-w-resize"
            onChange={setL}
          />
          <NumberSlider
            prefix="W"
            suffix="MM"
            value={w}
            min={BOX_LIMITS.min}
            max={BOX_LIMITS.max}
            step={BOX_LIMITS.step}
            tooltip="WIDTH (10-1500 MM)"
            className="w-full cursor-w-resize"
            onChange={setW}
          />
          <NumberSlider
            prefix="H"
            suffix="MM"
            value={h}
            min={BOX_LIMITS.min}
            max={BOX_LIMITS.max}
            step={BOX_LIMITS.step}
            tooltip="HEIGHT (10-1500 MM)"
            className="w-full cursor-w-resize"
            onChange={setH}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-border">
          <Button label="CANCEL" onClick={onClose} />
          <Button type="submit" label="ADD BOX" active />
        </div>
      </form>
    </Modal>
  );
}
