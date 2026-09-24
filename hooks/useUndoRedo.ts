'use client';

import { useCallback, useRef, useState } from 'react';

// ── Types ────────────────────────────────────────────────────────────────────

interface UndoRedoStack<T> {
  past: T[];
  present: T;
  future: T[];
}

type Updater<T> = T | ((prev: T) => T);

function resolve<T>(updater: Updater<T>, prev: T): T {
  return typeof updater === 'function' ? (updater as (prev: T) => T)(prev) : updater;
}

// ── Hook ─────────────────────────────────────────────────────────────────────

/**
 * Generic undo/redo state container.
 *
 * Two update modes cover both discrete clicks and continuous slider drags:
 *
 *  - `set(value)` — pushes the current state onto `past` and clears `future`.
 *    Use for button clicks, toggles, color commits, etc.
 *
 *  - `checkpoint()` + `preview(value)` — call `checkpoint()` once before a
 *    slider drag begins (saves the pre-drag state as an undo point), then
 *    `preview()` on every tick. The user can undo the entire drag in one step.
 *
 * `reset(value)` is a special `set()` that also names the action (mainly
 * for "Reset all" / "Apply preset" / "Restore from history").
 */
export function useUndoRedo<T>(initialState: T, maxDepth = 50) {
  const [stack, setStack] = useState<UndoRedoStack<T>>({
    past: [],
    present: initialState,
    future: [],
  });

  // When checkpoint() has been called, the next set() must NOT push again —
  // the undo point was already recorded by checkpoint().
  const didCheckpointRef = useRef(false);

  // ── commit helpers ───────────────────────────────────────────────────────

  /** Push current present onto past (trimmed to maxDepth) and clear future. */
  const pushPresent = useCallback(
    (h: UndoRedoStack<T>): UndoRedoStack<T>['past'] =>
      [...h.past, h.present].slice(-maxDepth),
    [maxDepth],
  );

  // ── public API ───────────────────────────────────────────────────────────

  /**
   * Commit a new state: pushes the current present onto past, sets new
   * present, clears future.  If checkpoint() was called first, skips the
   * push (the undo point is already stored).
   */
  const set = useCallback(
    (updater: Updater<T>) => {
      if (didCheckpointRef.current) {
        // checkpoint() already saved the undo point — just update present.
        didCheckpointRef.current = false;
        setStack((h) => ({ ...h, present: resolve(updater, h.present) }));
        return;
      }
      setStack((h) => ({
        past: pushPresent(h),
        present: resolve(updater, h.present),
        future: [],
      }));
    },
    [pushPresent],
  );

  /**
   * Update present WITHOUT recording history.  Use during continuous
   * interactions (slider drag) after an initial checkpoint().
   */
  const preview = useCallback((updater: Updater<T>) => {
    setStack((h) => ({ ...h, present: resolve(updater, h.present) }));
  }, []);

  /**
   * Save the current present as an undo point.  Call once at the START of a
   * continuous interaction (pointer-down on a slider).  Subsequent preview()
   * calls update present without pushing; when the drag ends the user can
   * undo the whole motion in one step.
   *
   * If the very next mutation is a set() instead of a preview(), the flag is
   * consumed and no double-push occurs.
   */
  const checkpoint = useCallback(() => {
    setStack((h) => ({
      past: pushPresent(h),
      present: h.present,
      future: [],
    }));
    didCheckpointRef.current = true;
  }, [pushPresent]);

  const undo = useCallback(() => {
    didCheckpointRef.current = false;
    setStack((h) => {
      if (h.past.length === 0) return h;
      const previous = h.past[h.past.length - 1];
      return {
        past: h.past.slice(0, -1),
        present: previous,
        future: [h.present, ...h.future],
      };
    });
  }, []);

  const redo = useCallback(() => {
    setStack((h) => {
      if (h.future.length === 0) return h;
      const next = h.future[0];
      return {
        past: [...h.past, h.present],
        present: next,
        future: h.future.slice(1),
      };
    });
  }, []);

  /**
   * Replace present with a new value and push the old present onto past.
   * Convenience wrapper around set() for bulk replacements (reset, preset,
   * restore).
   */
  const reset = useCallback(
    (value: T) => {
      didCheckpointRef.current = false;
      setStack((h) => ({
        past: pushPresent(h),
        present: value,
        future: [],
      }));
    },
    [pushPresent],
  );

  return {
    state: stack.present,
    set,
    preview,
    checkpoint,
    undo,
    redo,
    canUndo: stack.past.length > 0,
    canRedo: stack.future.length > 0,
    reset,
  };
}
