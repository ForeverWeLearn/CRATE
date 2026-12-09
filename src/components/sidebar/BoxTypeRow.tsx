import { X } from "lucide-react";
import type React from "react";
import { useEffect, useRef, useState } from "react";
import type { BoxType } from "../../types/packing";
import { Button } from "../ui/Button";
import { NumberSlider } from "../ui/NumberSlider";
import { Tooltip } from "../ui/Tooltip";
import { BoxIsoPreview } from "./BoxIsoPreview";

interface BoxTypeRowProps {
  boxType: BoxType;
  placedCount: number;
  maxDim: number;
  crateVol: number;
  onRename: (id: string, name: string) => void;
  onSetQty: (id: string, quantity: number) => void;
  onStartDrag: (typeId: string, clientX: number, clientY: number) => void;
}

export function BoxTypeRow({
  boxType,
  placedCount,
  maxDim,
  crateVol,
  onRename,
  onSetQty,
  onStartDrag,
}: BoxTypeRowProps) {
  const remaining = Math.max(0, boxType.quantity - placedCount);
  const boxVol = Math.max(1, boxType.l * boxType.w * boxType.h);
  const maxQty = Math.max(1, Math.floor(crateVol / boxVol));

  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(boxType.name);
  const nameEditableRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftName(boxType.name);
  }, [boxType.name]);

  const commitName = () => {
    const clean = draftName.trim().toUpperCase();
    if (clean && clean !== boxType.name) {
      onRename(boxType.id, clean);
    } else {
      setDraftName(boxType.name);
    }
    setEditingName(false);
  };

  const handleCardPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || remaining <= 0 || editingName) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, input, [data-no-drag="true"]')) return;
    e.preventDefault();
    onStartDrag(boxType.id, e.clientX, e.clientY);
  };

  return (
    <div
      onPointerDown={handleCardPointerDown}
      className={`ui-box-card ${
        remaining > 0 ? "cursor-pointer" : "opacity-65 border-none"
      }`}
    >
      <Tooltip
        content={remaining > 0 ? "DRAG INTO CRATE TO PACK" : "ALL PLACED"}
        side="left"
      >
        <div>
          <BoxIsoPreview
            l={boxType.l}
            w={boxType.w}
            h={boxType.h}
            maxDim={maxDim}
            color={boxType.color}
          />
        </div>
      </Tooltip>

      <div className="min-w-0 flex-1 flex flex-col justify-center">
        <div className="h-unit-sm flex items-center">
          <Tooltip content={editingName ? "" : "EDIT"} side="top">
            <div
              role="document"
              ref={nameEditableRef}
              data-no-drag="true"
              contentEditable={editingName}
              suppressContentEditableWarning
              onClick={() => {
                if (editingName) return;
                setDraftName(boxType.name);
                setEditingName(true);
                window.requestAnimationFrame(() => {
                  const el = nameEditableRef.current;
                  if (!el) return;
                  el.textContent = boxType.name;
                  el.focus();
                  const range = document.createRange();
                  range.selectNodeContents(el);
                  const sel = window.getSelection();
                  sel?.removeAllRanges();
                  sel?.addRange(range);
                });
              }}
              onInput={(e) => {
                setDraftName(e.currentTarget.textContent ?? "");
              }}
              onBlur={commitName}
              onKeyDown={(e) => {
                if (!editingName) return;
                if (e.key === "Enter") {
                  e.preventDefault();
                  commitName();
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  if (nameEditableRef.current) {
                    nameEditableRef.current.textContent = boxType.name;
                  }
                  setDraftName(boxType.name);
                  setEditingName(false);
                  nameEditableRef.current?.blur();
                }
              }}
              className="text-left align-bottom font-semibold text-fg truncate cursor-text outline-none hover:bg-surface-alt"
            >
              {editingName ? undefined : boxType.name}
            </div>
          </Tooltip>
        </div>

        <span className="text-muted truncate">
          {boxType.l}×{boxType.w}×{boxType.h}
        </span>
      </div>

      <div className="shrink-0 flex items-center gap-xs" data-no-drag="true">
        <Tooltip content="PLACED IN CRATE" side="top">
          <span className="font-medium text-muted whitespace-nowrap">
            {placedCount} /
          </span>
        </Tooltip>

        <NumberSlider
          value={boxType.quantity}
          min={1}
          max={maxQty}
          step={1}
          tooltip={`QUANTITY [1-${maxQty}]`}
          tooltipSide="top"
          onChange={(val) => onSetQty(boxType.id, val)}
          className="w-[6em]"
        />

        <Button
          icon={<X size={16} />}
          onClick={() => onSetQty(boxType.id, 0)}
        />
      </div>
    </div>
  );
}
