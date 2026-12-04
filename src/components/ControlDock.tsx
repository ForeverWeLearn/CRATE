import { Check, Edit3, Minus, Plus, Trash2, X } from "lucide-react";
import type React from "react";
import { useState } from "react";
import type {
  BinInstance,
  BinType,
  CrateSpec,
  PackingStats,
} from "../types/packing";

interface ControlDockProps {
  crate: CrateSpec;
  stats: PackingStats;
  binTypes: BinType[];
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

export const ControlDock: React.FC<ControlDockProps> = ({
  crate,
  stats,
  binTypes,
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
      `BOX-${String.fromCharCode(65 + (binTypes.length % 26))}`;
    onCreateBinType(label.toUpperCase(), l, w, h);
    setNewName("");
    setShowNewTypeForm(false);
  };

  const startEditingType = (bt: BinType) => {
    setEditingTypeId(bt.id);
    setEditName(bt.name);
    setEditL(String(bt.length));
    setEditW(String(bt.width));
    setEditH(String(bt.height));
  };

  const commitEditType = (bt: BinType) => {
    const l = parsePositiveInt(editL, bt.length);
    const w = parsePositiveInt(editW, bt.width);
    const h = parsePositiveInt(editH, bt.height);
    const name = editName.trim().toUpperCase() || bt.name;
    onUpdateBinType(bt.id, name, l, w, h);
    setEditingTypeId(null);
  };

  return (
    <aside className="w-full sm:w-92 shrink-0 h-full flex flex-col border-l dark:border-[#2E2E2E] bg-[#FFFFFF] dark:bg-[#121212] text-[#0A0A0A] dark:text-[#F5F5F5] overflow-hidden z-10">
      {/* Scrollable Sections */}
      <div className="flex-1 overflow-y-auto divide-y divide-[#D4D4D4] dark:divide-[#2E2E2E]">
        {/* SECTION 1: CRATE DIMENSIONS */}
        <section className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold tracking-wide">CRATE</h2>
            <button
              type="button"
              onClick={onUnpackAll}
              disabled={stats.packedCount === 0}
              className="min-h-8 px-2.5 border dark:border-[#2E2E2E] text-xs font-bold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed hover:bg-[#E5E5E5] dark:hover:bg-[#1E1E1E]"
            >
              CLEAR
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { key: "length", label: "LENGTH [X]" },
                { key: "width", label: "WIDTH [Z]" },
                { key: "height", label: "HEIGHT [Y]" },
              ] as const
            ).map((dim) => (
              <div
                key={dim.key}
                className="border dark:border-[#2E2E2E] bg-[#F4F4F4] dark:bg-[#181818] p-2"
              >
                <label
                  htmlFor={`crate-${dim.key}`}
                  className="block text-[11px] font-bold text-[#525252] dark:text-[#A3A3A3] mb-1"
                >
                  {dim.label}
                </label>
                <input
                  id={`crate-${dim.key}`}
                  type="number"
                  min={1}
                  step={1}
                  value={crate[dim.key]}
                  onChange={(e) =>
                    handleCrateDimChange(dim.key, e.target.value)
                  }
                  className="w-full bg-[#FFFFFF] dark:bg-[#0A0A0A] border dark:border-[#2E2E2E] px-2 py-1.5 text-sm font-bold focus:outline-2 focus:outline-[#0A0A0A] dark:focus:outline-[#F5F5F5]"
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
              className="min-h-9 px-3 border border-[#0A0A0A] dark:border-[#F5F5F5] bg-[#0A0A0A] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] flex items-center gap-1.5 text-xs font-bold cursor-pointer"
            >
              {showNewTypeForm ? (
                <>
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>CANCEL</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>NEW</span>
                </>
              )}
            </button>
          </div>

          {showNewTypeForm && (
            <form
              onSubmit={handleCreateSubmit}
              className="border border-[#0A0A0A] dark:border-[#F5F5F5] bg-[#F4F4F4] dark:bg-[#181818] p-3 space-y-2.5"
            >
              <div>
                <label
                  htmlFor="box-type"
                  className="block text-[11px] font-bold text-[#525252] dark:text-[#A3A3A3] mb-1"
                >
                  BOX
                </label>
                <input
                  id="box-type"
                  type="text"
                  maxLength={14}
                  placeholder={`BOX-${String.fromCharCode(65 + (binTypes.length % 26))}`}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full bg-[#FFFFFF] dark:bg-[#0A0A0A] border dark:border-[#2E2E2E] px-2.5 py-2 text-xs font-bold uppercase focus:outline-2 focus:outline-[#0A0A0A] dark:focus:outline-[#F5F5F5]"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label
                    htmlFor="box-length"
                    className="block text-[11px] font-bold text-[#525252] dark:text-[#A3A3A3] mb-1"
                  >
                    LENGTH
                  </label>
                  <input
                    id="box-length"
                    type="number"
                    min={1}
                    value={newL}
                    onChange={(e) => setNewL(e.target.value)}
                    className="w-full bg-[#FFFFFF] dark:bg-[#0A0A0A] border dark:border-[#2E2E2E] px-2 py-2 text-xs font-bold"
                  />
                </div>
                <div>
                  <label
                    htmlFor="box-width"
                    className="block text-[11px] font-bold text-[#525252] dark:text-[#A3A3A3] mb-1"
                  >
                    WIDTH
                  </label>
                  <input
                    id="box-width"
                    type="number"
                    min={1}
                    value={newW}
                    onChange={(e) => setNewW(e.target.value)}
                    className="w-full bg-[#FFFFFF] dark:bg-[#0A0A0A] border dark:border-[#2E2E2E] px-2 py-2 text-xs font-bold"
                  />
                </div>
                <div>
                  <label
                    htmlFor="box-height"
                    className="block text-[11px] font-bold text-[#525252] dark:text-[#A3A3A3] mb-1"
                  >
                    HEIGHT
                  </label>
                  <input
                    id="box-height"
                    type="number"
                    min={1}
                    value={newH}
                    onChange={(e) => setNewH(e.target.value)}
                    className="w-full bg-[#FFFFFF] dark:bg-[#0A0A0A] border dark:border-[#2E2E2E] px-2 py-2 text-xs font-bold"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full min-h-10 bg-[#0A0A0A] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] text-xs font-bold cursor-pointer"
              >
                CREATE
              </button>
            </form>
          )}

          {/* Type Cards */}
          <div className="space-y-2.5">
            {binTypes.map((bt) => {
              const typeBins = bins.filter((b) => b.typeId === bt.id);
              const queuedCount = typeBins.filter((b) => !b.placed).length;
              const packedCount = typeBins.length - queuedCount;
              const isEditing = editingTypeId === bt.id;
              const isActive = bt.id === activeTypeId;

              return (
                <div
                  key={bt.id}
                  onClick={() => onSelectActiveType(bt.id)}
                  className={`border bg-[#F4F4F4] dark:bg-[#161616] cursor-pointer ${
                    isActive
                      ? "border-[#0A0A0A] dark:border-[#F5F5F5]"
                      : "border-[#D4D4D4] dark:border-[#2E2E2E] hover:border-[#737373]"
                  }`}
                >
                  {/* Type Header Row */}
                  <div className="p-2.5 flex items-center justify-between gap-2 border-b dark:border-[#2E2E2E]">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-4 h-4 shrink-0 border border-[#0A0A0A] dark:border-[#F5F5F5]"
                        style={{ backgroundColor: bt.color }}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">
                          {bt.name}
                        </div>
                        <div className="text-[11px] text-[#525252] dark:text-[#A3A3A3]">
                          {bt.length} × {bt.width} × {bt.height}
                        </div>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          isEditing ? commitEditType(bt) : startEditingType(bt)
                        }
                        title={isEditing ? "Save type" : "Edit type"}
                        aria-label={isEditing ? "Save type" : "Edit type"}
                        className="min-h-8 min-w-8 border dark:border-[#2E2E2E] bg-[#FFFFFF] dark:bg-[#121212] flex items-center justify-center cursor-pointer hover:bg-[#E5E5E5] dark:hover:bg-[#262626]"
                      >
                        {isEditing ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Edit3 className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteBinType(bt.id)}
                        title="Delete box type"
                        aria-label="Delete box type"
                        className="min-h-8 min-w-8 border dark:border-[#2E2E2E] bg-[#FFFFFF] dark:bg-[#121212] flex items-center justify-center cursor-pointer hover:bg-[#0A0A0A] hover:text-[#FFFFFF] dark:hover:bg-[#F5F5F5] dark:hover:text-[#0A0A0A]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Inline Type Edit Form */}
                  {isEditing && (
                    <div
                      className="p-2.5 border-b dark:border-[#2E2E2E] bg-[#FFFFFF] dark:bg-[#121212] space-y-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="text"
                        maxLength={14}
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full bg-[#F4F4F4] dark:bg-[#0A0A0A] border dark:border-[#2E2E2E] px-2 py-1.5 text-xs font-bold uppercase"
                      />
                      <div className="grid grid-cols-3 gap-1.5">
                        <input
                          type="number"
                          min={1}
                          value={editL}
                          onChange={(e) => setEditL(e.target.value)}
                          aria-label="Edit length"
                          className="w-full bg-[#F4F4F4] dark:bg-[#0A0A0A] border dark:border-[#2E2E2E] px-2 py-1.5 text-xs font-bold"
                        />
                        <input
                          type="number"
                          min={1}
                          value={editW}
                          onChange={(e) => setEditW(e.target.value)}
                          aria-label="Edit width"
                          className="w-full bg-[#F4F4F4] dark:bg-[#0A0A0A] border dark:border-[#2E2E2E] px-2 py-1.5 text-xs font-bold"
                        />
                        <input
                          type="number"
                          min={1}
                          value={editH}
                          onChange={(e) => setEditH(e.target.value)}
                          aria-label="Edit height"
                          className="w-full bg-[#F4F4F4] dark:bg-[#0A0A0A] border dark:border-[#2E2E2E] px-2 py-1.5 text-xs font-bold"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingTypeId(null)}
                          className="min-h-8 border dark:border-[#2E2E2E] text-xs font-bold cursor-pointer"
                        >
                          CANCEL
                        </button>
                        <button
                          type="button"
                          onClick={() => commitEditType(bt)}
                          className="min-h-8 bg-[#0A0A0A] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] text-xs font-bold cursor-pointer"
                        >
                          APPLY
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Quantity Row */}
                  <div
                    className="px-2.5 py-2 flex items-center justify-between gap-2 bg-[#FFFFFF] dark:bg-[#121212]"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="font-bold text-[#525252] dark:text-[#A3A3A3]">
                      {packedCount} / {typeBins.length}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onRemoveUnpackedOrLastInstance(bt.id)}
                        disabled={typeBins.length === 0}
                        title="Remove one bin"
                        aria-label={`Remove one ${bt.name}`}
                        className="min-h-8 min-w-8 border dark:border-[#2E2E2E] flex items-center justify-center cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed hover:bg-[#E5E5E5] dark:hover:bg-[#1E1E1E]"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onAddBinInstance(bt.id)}
                        title="Add one bin"
                        aria-label={`Add one ${bt.name}`}
                        className="min-h-8 min-w-8 border dark:border-[#2E2E2E] flex items-center justify-center cursor-pointer hover:bg-[#E5E5E5] dark:hover:bg-[#1E1E1E]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Efficiency Summary */}
      <div className="p-4 border-t dark:border-[#2E2E2E] bg-[#F4F4F4] dark:bg-[#161616]">
        <div className="flex items-baseline justify-between gap-2">
          <span>
            <strong className="text-[#0A0A0A] dark:text-[#F5F5F5]">
              {stats.packedCount}
            </strong>{" "}
            / {stats.totalCount}
          </span>
          <span className="text-2xl font-bold tracking-tight">
            {stats.utilizationPercent.toFixed(1)}%
          </span>
        </div>
        <div className="mt-2 h-3 w-full border border-[#0A0A0A] dark:border-[#F5F5F5] bg-[#FFFFFF] dark:bg-[#0A0A0A]">
          <div
            className="h-full bg-[#0A0A0A] dark:bg-[#F5F5F5] transition-[width] duration-150"
            style={{ width: `${Math.min(100, stats.utilizationPercent)}%` }}
          />
        </div>
      </div>
    </aside>
  );
};
