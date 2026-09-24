'use client';

import { useCallback, useState } from 'react';
import type { CompositionConfig, ImageLayer } from '@/types/composition';
import { DEFAULT_COMPOSITION, MAX_LAYERS } from '@/types/composition';
import { useUndoRedo } from './useUndoRedo';

function newLayerId(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `l-${Math.random().toString(36).slice(2)}`;
}

export function useComposition(initial?: Partial<CompositionConfig>) {
  const { state: config, set, preview, checkpoint, undo, redo, canUndo, canRedo, reset: undoableReset } = useUndoRedo<CompositionConfig>({ ...DEFAULT_COMPOSITION, ...initial });

  // Selection is navigation, not content — it stays outside the undo stack.
  const [selectedLayerIdState, setSelectedLayerId] = useState<string>(
    (initial?.layers ?? DEFAULT_COMPOSITION.layers)[0]?.id ?? '',
  );

  // If the selected layer no longer exists (e.g. after undo), fall back to the top-most layer.
  const selectedLayerId = config.layers.length === 0
    ? ''
    : config.layers.some((l) => l.id === selectedLayerIdState)
      ? selectedLayerIdState
      : config.layers[config.layers.length - 1]?.id ?? '';

  // ── Committing mutations (push to undo stack) ────────────────────────────

  const setConfig = useCallback((next: CompositionConfig) => {
    set(next);
    setSelectedLayerId(next.layers[next.layers.length - 1]?.id ?? '');
  }, [set]);

  const update = useCallback(<K extends keyof CompositionConfig>(key: K, value: CompositionConfig[K]) => {
    set((prev) => ({ ...prev, [key]: value }));
  }, [set]);

  // Layers are stored back-to-front; index 0 is the bottom layer. The UI shows
  // the list reversed (top = front). A newly added layer becomes selected.
  const addLayer = useCallback((layer: ImageLayer) => {
    set((prev) => (prev.layers.length >= MAX_LAYERS ? prev : { ...prev, layers: [...prev.layers, layer] }));
    setSelectedLayerId(layer.id);
  }, [set]);

  const duplicateLayer = useCallback((sourceId: string) => {
    set((prev) => {
      if (prev.layers.length >= MAX_LAYERS) return prev;
      const idx = prev.layers.findIndex((l) => l.id === sourceId);
      if (idx === -1) return prev;
      const id = newLayerId();
      const copy: ImageLayer = { ...prev.layers[idx], id };
      const layers = [...prev.layers];
      layers.splice(idx + 1, 0, copy);
      setSelectedLayerId(id);
      return { ...prev, layers };
    });
  }, [set]);

  const removeLayer = useCallback((id: string) => {
    set((prev) => {
      const idx = prev.layers.findIndex((l) => l.id === id);
      const layers = prev.layers.filter((l) => l.id !== id);
      if (idx !== -1) {
        setSelectedLayerId((sel) => (sel === id ? layers[Math.min(idx, layers.length - 1)]?.id ?? '' : sel));
      }
      return { ...prev, layers };
    });
  }, [set]);

  const updateLayer = useCallback((id: string, partial: Partial<ImageLayer>) => {
    set((prev) => ({
      ...prev,
      layers: prev.layers.map((l) => (l.id === id ? { ...l, ...partial } : l)),
    }));
  }, [set]);

  // Stable (no closure over `layers`) so the layer-row memo isn't defeated.
  const toggleLayerVisible = useCallback((id: string) => {
    set((prev) => ({
      ...prev,
      layers: prev.layers.map((l) => (l.id === id ? { ...l, visible: !l.visible } : l)),
    }));
  }, [set]);

  // dir is added to the array index: +1 moves toward the front (end of array,
  // rendered on top), -1 toward the back. The UI list is shown reversed.
  const reorderLayer = useCallback((id: string, dir: -1 | 1) => {
    set((prev) => {
      const idx = prev.layers.findIndex((l) => l.id === id);
      if (idx === -1) return prev;
      const target = idx + dir;
      if (target < 0 || target >= prev.layers.length) return prev;
      const layers = [...prev.layers];
      [layers[idx], layers[target]] = [layers[target], layers[idx]];
      return { ...prev, layers };
    });
  }, [set]);

  // ── Preview mutations (no undo push — for slider drags) ──────────────────

  /** Update a canvas-level property without pushing to undo stack. */
  const previewCanvas = useCallback(<K extends keyof CompositionConfig>(key: K, value: CompositionConfig[K]) => {
    preview((prev) => ({ ...prev, [key]: value }));
  }, [preview]);

  /** Update a layer property without pushing to undo stack. */
  const previewLayer = useCallback((id: string, partial: Partial<ImageLayer>) => {
    preview((prev) => ({
      ...prev,
      layers: prev.layers.map((l) => (l.id === id ? { ...l, ...partial } : l)),
    }));
  }, [preview]);

  // ── Other ────────────────────────────────────────────────────────────────

  const selectLayer = useCallback((id: string) => setSelectedLayerId(id), []);

  const reset = useCallback(() => {
    undoableReset({ ...DEFAULT_COMPOSITION });
    setSelectedLayerId(DEFAULT_COMPOSITION.layers[0]?.id ?? '');
  }, [undoableReset]);

  const selectedLayer = config.layers.find((l) => l.id === selectedLayerId) ?? config.layers[config.layers.length - 1];

  return {
    config,
    setConfig,
    update,
    addLayer,
    duplicateLayer,
    removeLayer,
    updateLayer,
    toggleLayerVisible,
    reorderLayer,
    reset,
    selectedLayer,
    selectedLayerId: selectedLayer?.id ?? '',
    selectLayer,
    // Undo/redo API
    previewCanvas,
    previewLayer,
    checkpoint,
    undo,
    redo,
    canUndo,
    canRedo,
  };
}
