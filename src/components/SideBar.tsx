import { Check, Edit3, Minus, Plus, Trash2 } from "lucide-react";
import type React from "react";
import { useState } from "react";
import type {
  BinInstance,
  BoxType,
  CrateSpec,
  PackingStats,
} from "../types/packing";

interface SideBarProps {
  crate: CrateSpec;
  stats: PackingStats;
  boxTypes: BoxType[];
  bins: BinInstance[];
  activeTypeId: string | null;
  onSelectActiveType: (typeId: string) => void;
  onUpdateCrate: (next: CrateSpec) => void;
  onUnpackAll: () => void;
  onCreateBinType: (
    name: string,
    length: number,
    width: number,
    height: number,
  ) => void;
  onUpdateBinType: (
    typeId: string,
    name: string,
    length: number,
    width: number,
    height: number,
  ) => void;
  onDeleteBinType: (typeId: string) => void;
  onAddBinInstance: (typeId: string) => void;
  onRemoveUnpackedOrLastInstance: (typeId: string) => void;
}

function parsePositiveInt(val: string, fallback: number): number {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(100000, n);
}

export const SideBar: React.FC<SideBarProps> = ({
  crate,
  stats,
  boxTypes,
  bins,
  activeTypeId,
  onSelectActiveType,
  onUpdateCrate,
  onUnpackAll,
  onCreateBinType,
  onUpdateBinType,
  onDeleteBinType,
  onAddBinInstance,
  onRemoveUnpackedOrLastInstance,
}) => {
  const [showNewTypeForm, setShowNewTypeForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newL, setNewL] = useState("300");
  const [newW, setNewW] = useState("300");
  const [newH, setNewH] = useState("250");

  const [editingTypeId, setEditingTypeId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editL, setEditL] = useState("");
  const [editW, setEditW] = useState("");
  const [editH, setEditH] = useState("");

  const handleCrateDimChange = (axis: keyof CrateSpec, raw: string) => {
    const val = parsePositiveInt(raw, crate[axis]);
    onUpdateCrate({ ...crate, [axis]: val });
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const l = parsePositiveInt(newL, 200);
    const w = parsePositiveInt(newW, 200);
    const h = parsePositiveInt(newH, 200);
    const label =
      newName.trim() ||
      `BOX-${String.fromCharCode(65 + (boxTypes.length % 26))}`;
    onCreateBinType(label.toUpperCase(), l, w, h);
    setNewName("");
    setShowNewTypeForm(false);
  };

  const startEditingType = (bt: BoxType) => {
    setEditingTypeId(bt.id);
    setEditName(bt.name);
    setEditL(String(bt.length));
    setEditW(String(bt.width));
    setEditH(String(bt.height));
  };

  const commitEditType = (bt: BoxType) => {
    const l = parsePositiveInt(editL, bt.length);
    const w = parsePositiveInt(editW, bt.width);
    const h = parsePositiveInt(editH, bt.height);
    const name = editName.trim().toUpperCase() || bt.name;
    onUpdateBinType(bt.id, name, l, w, h);
    setEditingTypeId(null);
  };

  return (
    <aside className="w-full sm:w-92 shrink-0 h-full flex flex-col border-l overflow-hidden z-10">
      {/* Scrollable Sections */}
      <div className="flex-1 overflow-y-auto divide-y divide-border">
        {/* SECTION 1: CRATE DIMENSIONS */}
        <section className="p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold tracking-wide">CRATE</h2>
            <button
              type="button"
              onClick={onUnpackAll}
              disabled={stats.packedCount === 0}
              className="px-2"
            >
              CLEAR
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { key: "length", label: "L" },
                { key: "width", label: "W" },
                { key: "height", label: "H" },
              ] as const
            ).map((dim) => (
              <div key={dim.key} className="border p-2">
                <label htmlFor={`crate-${dim.key}`}>{dim.label}</label>
                <input
                  id={`crate-${dim.key}`}
                  type="number"
                  min={1}
                  step={1}
                  value={crate[dim.key]}
                  onChange={(e) =>
                    handleCrateDimChange(dim.key, e.target.value)
                  }
                  className="w-full"
                />
              </div>
            ))}
          </div>
        </section>

        {/* SECTION 2: BOX TYPES */}
        <section className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold tracking-wide">BOXES</h2>
            <button
              type="button"
              onClick={() => setShowNewTypeForm((v) => !v)}
              className="px-4 bg-foreground text-background flex items-center gap-1.5"
            >
              <span>{showNewTypeForm ? "CANCEL" : "NEW"}</span>
            </button>
          </div>

          {showNewTypeForm && (
            <form
              onSubmit={handleCreateSubmit}
              className="border border-foreground p-2 space-y-4"
            >
              <div>
                <label htmlFor="box-type">BOX</label>
                <input
                  id="box-type"
                  type="text"
                  maxLength={14}
                  placeholder={`BOX-${String.fromCharCode(65 + (boxTypes.length % 26))}`}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full uppercase"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label htmlFor="box-length">L</label>
                  <input
                    id="box-length"
                    type="number"
                    min={1}
                    value={newL}
                    onChange={(e) => setNewL(e.target.value)}
                    className="w-full"
                  />
                </div>
                <div>
                  <label htmlFor="box-width">W</label>
                  <input
                    id="box-width"
                    type="number"
                    min={1}
                    value={newW}
                    onChange={(e) => setNewW(e.target.value)}
                    className="w-full"
                  />
                </div>
                <div>
                  <label htmlFor="box-height">H</label>
                  <input
                    id="box-height"
                    type="number"
                    min={1}
                    value={newH}
                    onChange={(e) => setNewH(e.target.value)}
                    className="w-full"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full min-h-10 bg-foreground text-background"
              >
                CREATE
              </button>
            </form>
          )}

          {/* Box Cards */}
          <div className="space-y-2">
            {boxTypes.map((box) => {
              const typeBins = bins.filter((b) => b.typeId === box.id);
              const queuedCount = typeBins.filter((b) => !b.placed).length;
              const packedCount = typeBins.length - queuedCount;
              const isEditing = editingTypeId === box.id;
              const isActive = box.id === activeTypeId;

              return (
                <button
                  key={box.id}
                  type="button"
                  tabIndex={0}
                  onClick={() => onSelectActiveType(box.id)}
                  onKeyDown={() => onSelectActiveType(box.id)}
                  className={`w-full flex-col ${
                    isActive ? "border-foreground bg-foreground/3" : ""
                  }`}
                >
                  {/* Box Header Row */}
                  <div className="w-full p-2 flex justify-between gap-2 border-b">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-8 h-8 shrink-0 border border-foreground"
                        style={{ backgroundColor: box.color }}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-left truncate">
                          {box.name}
                        </div>
                        <div className="text-xs text-muted">
                          {box.length} × {box.width} × {box.height}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          isEditing
                            ? commitEditType(box)
                            : startEditingType(box);
                          e.stopPropagation();
                        }}
                        title={isEditing ? "Save type" : "Edit type"}
                        aria-label={isEditing ? "Save type" : "Edit type"}
                        className="min-h-8 min-w-8 flex items-center justify-center"
                      >
                        {isEditing ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <Edit3 className="w-3 h-3" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteBinType(box.id)}
                        title="Delete box type"
                        aria-label="Delete box type"
                        className="min-h-8 min-w-8 flex items-center justify-center"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {/* Inline Type Edit Form */}
                  {isEditing && (
                    <div className="p-2 border-b space-y-2">
                      <input
                        type="text"
                        maxLength={14}
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full uppercase"
                      />
                      <div className="grid grid-cols-3 gap-1.5">
                        <input
                          type="number"
                          min={1}
                          value={editL}
                          onChange={(e) => setEditL(e.target.value)}
                          aria-label="Edit length"
                          className="w-full"
                        />
                        <input
                          type="number"
                          min={1}
                          value={editW}
                          onChange={(e) => setEditW(e.target.value)}
                          aria-label="Edit width"
                          className="w-full"
                        />
                        <input
                          type="number"
                          min={1}
                          value={editH}
                          onChange={(e) => setEditH(e.target.value)}
                          aria-label="Edit height"
                          className="w-full"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingTypeId(null)}
                          className="min-h-8 border"
                        >
                          CANCEL
                        </button>
                        <button
                          type="button"
                          onClick={() => commitEditType(box)}
                          className="min-h-8 bg-foreground text-background"
                        >
                          APPLY
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Quantity Row */}
                  <div className="w-full px-2 py-2 flex items-center justify-between gap-2">
                    <span className="font-bold text-muted">
                      {packedCount} / {typeBins.length}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          onRemoveUnpackedOrLastInstance(box.id);
                          e.stopPropagation();
                        }}
                        disabled={typeBins.length === 0}
                        title="Remove one bin"
                        aria-label={`Remove one ${box.name}`}
                        className="min-h-8 min-w-8"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          onAddBinInstance(box.id);
                          e.stopPropagation();
                        }}
                        title="Add one bin"
                        aria-label={`Add one ${box.name}`}
                        className="min-h-8 min-w-8 flex items-center justify-center"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Summary */}
      <div className="p-4 border-t">
        <div className="flex items-baseline justify-between gap-2">
          <span>
            <strong>{stats.packedCount}</strong> / {stats.totalCount}
          </span>
          <span className="text-2xl font-bold tracking-tight">
            {stats.utilizationPercent.toFixed(1)}%
          </span>
        </div>
        <div className="mt-2 h-4 w-full border border-foreground">
          <div
            className="h-full bg-foreground transition-[width] duration-150"
            style={{ width: `${Math.min(100, stats.utilizationPercent)}%` }}
          />
        </div>
      </div>
    </aside>
  );
};
