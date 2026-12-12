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
  const [quantity, setQuantity] = useState(10);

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
    <Modal open={open} title="NEW BOX" onClose={onClose}>
      <form onSubmit={handleSubmit} className="gap-md flex flex-col">
        <div className="gap-sm flex flex-col">
          <div className="gap-sm grid grid-cols-2">
            <input
              id="new-box-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value.toUpperCase())}
              placeholder="BOX-ID"
              autoFocus
              className="ui-input"
            />
            <NumberSlider
              prefix="QUANTITY"
              min={1}
              max={50}
              value={quantity}
              tooltip="QUANTITY"
              onChange={(q) => setQuantity(q)}
              className="w-full"
            />
          </div>

          <div className="gap-sm grid grid-cols-3">
            <NumberSlider
              prefix="L"
              suffix="MM"
              value={l}
              min={BOX_LIMITS.min}
              max={BOX_LIMITS.max}
              step={BOX_LIMITS.step}
              tooltip="LENGTH"
              className="w-full"
              onChange={setL}
            />
            <NumberSlider
              prefix="W"
              suffix="MM"
              value={w}
              min={BOX_LIMITS.min}
              max={BOX_LIMITS.max}
              step={BOX_LIMITS.step}
              tooltip="WIDTH"
              className="w-full"
              onChange={setW}
            />
            <NumberSlider
              prefix="H"
              suffix="MM"
              value={h}
              min={BOX_LIMITS.min}
              max={BOX_LIMITS.max}
              step={BOX_LIMITS.step}
              tooltip="HEIGHT"
              className="w-full"
              onChange={setH}
            />
          </div>
        </div>
        <div className="gap-sm pt-md border-border flex justify-end border-t">
          <Button label="CANCEL" onClick={onClose} />
          <Button type="submit" label="ADD BOX" active className="px-lg" />
        </div>
      </form>
    </Modal>
  );
}
