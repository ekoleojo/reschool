"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { RANKING_PRESETS } from "@/lib/scoring";
import type { Persona, PresetKey, WeightConfig } from "@/lib/types";

interface CompareEntry {
  urn: string;
  name: string;
}

interface AppContextValue {
  persona: Persona;
  setPersona: (p: Persona) => void;
  activePreset: PresetKey;
  weights: WeightConfig;
  applyPreset: (key: Exclude<PresetKey, "custom">) => void;
  setSliderWeight: (key: keyof WeightConfig, value: number) => void;
  compareList: CompareEntry[];
  addCompare: (urn: string, name: string) => void;
  toggleCompare: (urn: string, name: string) => void;
  removeCompare: (urn: string) => void;
  clearCompare: () => void;
  isCompared: (urn: string) => boolean;
}

const AppContext = createContext<AppContextValue | null>(null);
const COMPARE_KEY = "schoollens_compare_v1";
const PERSONA_KEY = "schoollens_persona_v1";

const DEFAULT_COMPARE: CompareEntry[] = [
  { urn: "138421", name: "Oakridge Community Academy" },
  { urn: "101245", name: "St Jude's Royal Grammar School" },
  { urn: "142910", name: "Alderley Independent Senior School" },
];

function safeGetStorage(key: string): string | null {
  try {
    return typeof window !== "undefined" ? window.localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSetStorage(key: string, value: string): void {
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Gracefully ignore SecurityError inside sandboxed/cross-origin preview iframes
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [persona, setPersonaState] = useState<Persona>("parent");
  const [activePreset, setActivePreset] = useState<PresetKey>("parent_balanced");
  const [weights, setWeights] = useState<WeightConfig>({
    ...RANKING_PRESETS.parent_balanced.weights,
  });
  const [compareList, setCompareList] = useState<CompareEntry[]>(DEFAULT_COMPARE);

  // Best-effort hydration from localStorage on mount without breaking if blocked
  useEffect(() => {
    const savedPersona = safeGetStorage(PERSONA_KEY);
    if (savedPersona === "teacher") {
      queueMicrotask(() => {
        setPersonaState("teacher");
        setActivePreset("teacher_health");
        setWeights({ ...RANKING_PRESETS.teacher_health.weights });
      });
    }
    const savedCompare = safeGetStorage(COMPARE_KEY);
    if (savedCompare) {
      try {
        const parsed = JSON.parse(savedCompare);
        if (Array.isArray(parsed)) {
          queueMicrotask(() => setCompareList(parsed.slice(0, 4)));
        }
      } catch {
        // Ignore invalid JSON
      }
    }
  }, []);

  const setPersona = (next: Persona) => {
    setPersonaState(next);
    safeSetStorage(PERSONA_KEY, next);
    const defaultPreset: Exclude<PresetKey, "custom"> =
      next === "teacher" ? "teacher_health" : "parent_balanced";
    setActivePreset(defaultPreset);
    setWeights({ ...RANKING_PRESETS[defaultPreset].weights });
  };

  const applyPreset = (key: Exclude<PresetKey, "custom">) => {
    setActivePreset(key);
    setWeights({ ...RANKING_PRESETS[key].weights });
  };

  const setSliderWeight = (key: keyof WeightConfig, value: number) => {
    setActivePreset("custom");
    setWeights((prev) => ({ ...prev, [key]: value }));
  };

  const updateCompare = (updater: (prev: CompareEntry[]) => CompareEntry[]) => {
    setCompareList((prev) => {
      const next = updater(prev).slice(0, 4);
      safeSetStorage(COMPARE_KEY, JSON.stringify(next));
      return next;
    });
  };

  const addCompare = (urn: string, name: string) => {
    updateCompare((prev) => {
      if (prev.some((item) => item.urn === urn) || prev.length >= 4) return prev;
      return [...prev, { urn, name }];
    });
  };

  const toggleCompare = (urn: string, name: string) => {
    updateCompare((prev) => {
      if (prev.some((item) => item.urn === urn)) {
        return prev.filter((item) => item.urn !== urn);
      }
      if (prev.length >= 4) return prev;
      return [...prev, { urn, name }];
    });
  };

  const removeCompare = (urn: string) => {
    updateCompare((prev) => prev.filter((item) => item.urn !== urn));
  };

  const clearCompare = () => updateCompare(() => []);

  const isCompared = (urn: string) => compareList.some((item) => item.urn === urn);

  return (
    <AppContext.Provider
      value={{
        persona,
        setPersona,
        activePreset,
        weights,
        applyPreset,
        setSliderWeight,
        compareList,
        addCompare,
        toggleCompare,
        removeCompare,
        clearCompare,
        isCompared,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppContext must be used inside AppProvider");
  return ctx;
}
