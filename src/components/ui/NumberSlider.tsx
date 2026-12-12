import type React from "react";
import { useEffect, useRef, useState } from "react";
import { Tooltip } from "./Tooltip";

interface NumberSliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  prefix?: string;
  suffix?: string;
  tooltip?: string;
  tooltipSide?: "top" | "bottom" | "left" | "right";
  className?: string;
  onChange: (next: number) => void;
}

export function NumberSlider({
  value,
  min,
  max,
  step = 1,
  prefix,
  suffix,
  tooltip,
  tooltipSide = "bottom",
  className = "",
  onChange,
}: NumberSliderProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    startX: number;
    startVal: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    if (!editing) {
      setDraft(String(value));
    }
  }, [value, editing]);

  const clampAndStep = (raw: number): number => {
    const clamped = Math.max(min, Math.min(max, raw));
    const stepped = Math.round((clamped - min) / step) * step + min;
    return Math.max(min, Math.min(max, Number(stepped.toFixed(4))));
  };

  const commitDraft = () => {
    const parsed = Number(draft);
    if (Number.isFinite(parsed)) {
      onChange(clampAndStep(parsed));
    } else {
      setDraft(String(value));
    }
    setEditing(false);
  };

  const handleStep = (
    direction: 1 | -1,
    e: React.MouseEvent<HTMLButtonElement>,
  ) => {
    e.stopPropagation();
    if (editing) return;
    onChange(clampAndStep(value + direction * step));
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (editing || e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button")) return;
    e.preventDefault();
    const el = containerRef.current;
    if (!el) return;
    dragRef.current = {
      startX: e.clientX,
      startVal: value,
      moved: false,
    };

    const onMove = (me: PointerEvent) => {
      if (!dragRef.current) return;
      const dx = me.clientX - dragRef.current.startX;
      if (!dragRef.current.moved && Math.abs(dx) < 3) return;
      if (!dragRef.current.moved) {
        dragRef.current.moved = true;
        document.body.style.cursor = "w-resize";
      }

      const width = Math.max(60, el.getBoundingClientRect().width);
      const ratio = dx / width;
      const next = clampAndStep(dragRef.current.startVal + ratio * (max - min));
      onChange(next);
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      document.body.style.cursor = "";
      const wasMoved = dragRef.current?.moved ?? false;
      dragRef.current = null;
      if (!wasMoved) {
        setEditing(true);
        setDraft(String(value));
        window.requestAnimationFrame(() => {
          inputRef.current?.focus();
          inputRef.current?.select();
        });
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const pct =
    max > min
      ? Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100))
      : 0;
  const atMax = value >= max;
  const atMin = value <= min;

  const content = (
    <div
      ref={containerRef}
      onPointerDown={onPointerDown}
      className={`ui-slider-num relative flex cursor-w-resize items-stretch overflow-hidden ${className}`}
    >
      <div className="ui-slider-fill" style={{ width: `${pct}%` }} />

      {prefix && (
        <span className="text-muted pointer-events-none relative z-10 flex shrink-0 items-center pr-1 pl-1.5 font-semibold">
          {prefix}
        </span>
      )}

      {editing ? (
        <input
          ref={inputRef}
          type="number"
          min={min}
          max={max}
          step={step}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitDraft}
          onKeyDown={(e) => {
            if (e.key === "Enter") commitDraft();
            if (e.key === "Escape") {
              setDraft(String(value));
              setEditing(false);
            }
          }}
          className="text-fg relative z-10 h-full w-full bg-transparent px-1.5 text-right font-medium outline-none"
        />
      ) : (
        <span className="text-fg pointer-events-none relative z-10 flex flex-1 items-center justify-end truncate px-1.5 text-right font-medium">
          {value}
          {suffix ? <span className="text-muted ml-0.5">{suffix}</span> : null}
        </span>
      )}

      <div className="w-unit-sm border-border/50 relative z-10 flex shrink-0 flex-col border-l select-none">
        <button
          type="button"
          tabIndex={-1}
          aria-label="Increase value"
          disabled={editing || atMax}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onClick={(e) => handleStep(1, e)}
          className="text-muted hover:text-fg flex flex-1 cursor-pointer items-center justify-center text-xs leading-none hover:bg-black/10 disabled:pointer-events-none disabled:opacity-35"
        >
          ▲
        </button>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Decrease value"
          disabled={editing || atMin}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onClick={(e) => handleStep(-1, e)}
          className="text-muted hover:text-fg border-border/50 flex flex-1 cursor-pointer items-center justify-center border-t text-xs leading-none hover:bg-black/10 disabled:pointer-events-none disabled:opacity-35"
        >
          ▼
        </button>
      </div>
    </div>
  );

  if (tooltip && !editing) {
    return (
      <Tooltip content={tooltip} side={tooltipSide}>
        {content}
      </Tooltip>
    );
  }
  return content;
}
