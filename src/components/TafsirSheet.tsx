import React, { useEffect, useRef, useState } from "react";

export type TafsirFollowMode = "follow" | "collapse" | "pin";

export interface ScholarOption {
  id: string;
  label: string;      // Short tab text: e.g. "Ibn Kathir", "Maarif", "Tazkirul"
  fullName: string;   // Full scholarly name for aria/subtitle
}

interface TafsirSheetProps {
  isOpen: boolean;
  activeAyah: number;
  isPlaying: boolean;
  scholars: ScholarOption[];
  selectedScholarId: string;
  onSelectScholar: (id: string) => void;
  onClose: () => void;
  onOpenChange?: (open: boolean) => void;
  renderBody: (ayah: number, scholarId: string) => React.ReactNode;
}

export const TafsirSheet: React.FC<TafsirSheetProps> = ({
  isOpen,
  activeAyah,
  isPlaying,
  scholars,
  selectedScholarId,
  onSelectScholar,
  onClose,
  onOpenChange,
  renderBody,
}) => {
  const [mode, setMode] = useState<TafsirFollowMode>("follow");
  const [displayedAyah, setDisplayedAyah] = useState<number>(activeAyah);
  const [expanded, setExpanded] = useState<boolean>(false);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const tabsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (mode === "pin") return;

    if (activeAyah !== displayedAyah) {
      if (mode === "collapse" && isPlaying) {
        onOpenChange?.(false);
        onClose();
        return;
      }
      setDisplayedAyah(activeAyah);
      if (bodyRef.current) {
        bodyRef.current.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  }, [activeAyah, displayedAyah, isPlaying, mode, onClose, onOpenChange]);

  useEffect(() => {
    if (isOpen) {
      setDisplayedAyah(activeAyah);
      if (bodyRef.current) {
        bodyRef.current.scrollTop = 0;
      }
    }
  }, [isOpen, activeAyah]);

  if (!isOpen) return null;

  const currentScholar = scholars.find((s) => s.id === selectedScholarId);

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 flex flex-col rounded-t-2xl border-t border-slate-700 bg-slate-900 text-slate-100 shadow-2xl min-w-0 max-w-full overflow-hidden"
      style={{ height: expanded ? "85dvh" : "58dvh" }}
      role="dialog"
      aria-label={`Tafsir for Ayah ${displayedAyah}`}
    >
      {/* Drag / Height Toggle */}
      <div className="flex items-center justify-between px-4 pt-2.5 pb-2 border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="h-1.5 w-10 rounded-full bg-slate-600"
            aria-label={expanded ? "Collapse Tafsir sheet" : "Expand Tafsir sheet"}
          />
          <span className="text-sm font-semibold truncate">
            Tafsir · Ayah {displayedAyah}
          </span>
          {mode === "pin" && activeAyah !== displayedAyah && (
            <button
              type="button"
              onClick={() => setDisplayedAyah(activeAyah)}
              className="text-xs px-2 py-0.5 rounded bg-emerald-600/20 text-emerald-300 border border-emerald-500/40 shrink-0"
            >
              Jump to {activeAyah}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() =>
              setMode((m) =>
                m === "follow" ? "collapse" : m === "collapse" ? "pin" : "follow"
              )
            }
            className="text-xs px-2 py-1 rounded bg-slate-800 text-slate-200 border border-slate-700 whitespace-nowrap"
            title="Cycle next-ayah behavior"
          >
            {mode === "follow" ? "Follow" : mode === "collapse" ? "Auto-hide" : "Pinned"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="text-xs px-2 py-1 rounded bg-slate-800 text-slate-300 hover:text-white"
            aria-label="Close Tafsir"
          >
            ✕
          </button>
        </div>
      </div>

      {/* Contained Scholar Tabs (horizontal scroll only inside tabs) */}
      <div
        ref={tabsRef}
        className="flex items-center gap-1.5 px-3 py-2 border-b border-slate-800 overflow-x-auto flex-nowrap shrink-0"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        {scholars.map((s) => {
          const active = s.id === selectedScholarId;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onSelectScholar(s.id)}
              title={s.fullName}
              aria-label={s.fullName}
              className={`shrink-0 whitespace-nowrap text-xs px-3 py-1.5 rounded-lg border transition ${
                active
                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/60 font-medium"
                  : "bg-slate-800/70 text-slate-300 border-slate-700 hover:border-slate-500"
              }`}
            >
              {s.label}
            </button>
          );
        })}
      </div>

      {/* Independent Scrollable Commentary Body */}
      <div
        ref={bodyRef}
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-3"
      >
        {currentScholar && (
          <p className="text-xs text-slate-400 mb-2">{currentScholar.fullName}</p>
        )}
        <div className="min-w-0 break-words">
          {renderBody(displayedAyah, selectedScholarId)}
        </div>
      </div>
    </div>
  );
};
