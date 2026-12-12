import { X } from "lucide-react";
import type React from "react";
import { useEffect } from "react";
import { Button } from "./Button";

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

export function Modal({ open, title, onClose, children }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      className="fixed inset-0 z-5 flex items-center justify-center"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="bg-surface p-md w-full max-w-96 border"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="pb-md mb-md flex items-center justify-between border-b">
          <h2 className="text-fg font-bold tracking-wider">{title}</h2>
          <Button icon={<X size={16} />} tooltip="CLOSE" onClick={onClose} />
        </div>
        {children}
      </div>
    </div>
  );
}
