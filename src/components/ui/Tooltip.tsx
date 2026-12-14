import type React from "react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

interface TooltipProps {
  content?: string;
  delay?: number;
  side?: "top" | "bottom" | "left" | "right";
  className?: string;
  children: React.ReactElement;
}

export function Tooltip({
  content,
  delay = 300,
  side = "bottom",
  className = "",
  children,
}: TooltipProps) {
  const [visible, setVisible] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });
  const timerRef = useRef<number | null>(null);
  const wrapRef = useRef<HTMLSpanElement>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => () => clearTimer(), []);

  if (!content) return children;

  const updatePosition = () => {
    const el = wrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const gap = 6;
    let top = rect.bottom + gap;
    let left = rect.left + rect.width / 2;

    if (side === "top") {
      top = rect.top - gap;
    } else if (side === "left") {
      top = rect.top + rect.height / 2;
      left = rect.left - gap;
    } else if (side === "right") {
      top = rect.top + rect.height / 2;
      left = rect.right + gap;
    }

    setCoords({ top, left });
  };

  const handleEnter = () => {
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      updatePosition();
      setVisible(true);
    }, delay);
  };

  const handleLeave = () => {
    clearTimer();
    setVisible(false);
  };

  const transformClass =
    side === "top"
      ? "-translate-x-1/2 -translate-y-full"
      : side === "left"
        ? "-translate-x-full -translate-y-1/2"
        : side === "right"
          ? "-translate-y-1/2"
          : "-translate-x-1/2";

  return (
    <span
      ref={wrapRef}
      role="tooltip"
      className={`flex ${className}`.trim()}
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      onMouseDown={handleLeave}
      onFocus={handleEnter}
      onBlur={handleLeave}
    >
      {children}
      {visible &&
        createPortal(
          <div
            role="tooltip"
            className={`ui-tooltip ${transformClass}`}
            style={{ top: coords.top, left: coords.left }}
          >
            {content}
          </div>,
          document.body,
        )}
    </span>
  );
}
