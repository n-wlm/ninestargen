import { memo } from 'react';
import { Undo2, Redo2 } from 'lucide-react';

interface Props {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
}

function UndoRedoButtons({ canUndo, canRedo, onUndo, onRedo }: Props) {
  const btn = 'flex items-center justify-center w-8 h-8 rounded-md transition-colors';
  const active = 'text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6]';
  const inactive = 'text-[#D1D5DB] cursor-default';

  return (
    <div className="flex items-center gap-0.5 sm:gap-1 mr-1 lg:mr-2 shrink-0">
      {/* Undo — always visible (desktop & mobile) */}
      <button
        onClick={onUndo}
        disabled={!canUndo}
        title="Undo (⌘Z)"
        aria-label="Undo"
        className={`${btn} ${canUndo ? active : inactive}`}
      >
        <Undo2 className="w-4 h-4" />
      </button>

      {/* Redo — desktop only (mobile moves it to the ⋯ overflow menu) */}
      <button
        onClick={onRedo}
        disabled={!canRedo}
        title="Redo (⌘⇧Z)"
        aria-label="Redo"
        className={`${btn} ${canRedo ? active : inactive} hidden lg:flex`}
      >
        <Redo2 className="w-4 h-4" />
      </button>
    </div>
  );
}

export default memo(UndoRedoButtons);
