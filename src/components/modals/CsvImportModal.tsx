import type React from "react";
import { useState } from "react";
import { usePackingStore } from "../../store/usePackingStore";
import { parseBoxCsv } from "../../systems/csvParser";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";

interface CsvImportModalProps {
  open: boolean;
  onClose: () => void;
}

const SAMPLE_CSV = `CARTON-X, 2, 600, 400, 300\nCARTON-Y, 3, 400, 300, 250`;

export function CsvImportModal({ open, onClose }: CsvImportModalProps) {
  const importBoxTypesCsv = usePackingStore((s) => s.importBoxTypesCsv);
  const [text, setText] = useState(SAMPLE_CSV);
  const [errors, setErrors] = useState<string[]>([]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = parseBoxCsv(text);
    if (res.errors.length > 0) {
      setErrors(res.errors);
      return;
    }
    importBoxTypesCsv(res.rows);
    setErrors([]);
    onClose();
  };

  return (
    <Modal open={open} title="CSV IMPORT" onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="csv-rows" className="ui-label">
            BOX_TYPE, QUANTITY, L, W, H
          </label>
          <textarea
            id="csv-rows"
            rows={6}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (errors.length > 0) setErrors([]);
            }}
            placeholder="BOX_A, 4, 500, 400, 300"
            autoFocus
            className="ui-textarea"
          />
        </div>

        {errors.length > 0 && (
          <div className="p-2 border border-danger text-danger flex flex-col gap-0.5 max-h-24 overflow-y-auto">
            {errors.map((err) => (
              <span key={err}>{err}</span>
            ))}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-border">
          <Button label="CANCEL" onClick={onClose} />
          <Button type="submit" label="SUBMIT" active />
        </div>
      </form>
    </Modal>
  );
}
