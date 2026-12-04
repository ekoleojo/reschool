"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { RANKING_PRESETS } from "@/lib/scoring";
import type { Persona, PresetKey, Sector, WeightConfig } from "@/lib/types";

export type ShortlistStatus =
  | "Considering"
  | "Open Day Booked"
  | "Applied"
  | "Interview Scheduled"
  | "Top Choice";

export interface ShortlistEntry {
  urn: string;
  slug: string;
  name: string;
  laName: string;
  sector: Sector;
  status: ShortlistStatus;
  visitDate: string;
  notes: string;
  checks: Record<string, boolean>;
}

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
  shortlist: ShortlistEntry[];
  toggleShortlist: (item: {
    urn: string;
    slug: string;
    name: string;
    laName: string;
    sector: Sector;
  }) => void;
  updateShortlist: (urn: string, patch: Partial<ShortlistEntry>) => void;
  removeShortlist: (urn: string) => void;
  isShortlisted: (urn: string) => boolean;
}

const AppContext = createContext<AppContextValue | null>(null);
const COMPARE_KEY = "schoollens_compare_v1";
const PERSONA_KEY = "schoollens_persona_v1";
const SHORTLIST_KEY = "schoollens_shortlist_v1";

const DEFAULT_COMPARE: CompareEntry[] = [
  { urn: "138421", name: "Oakridge Community Academy" },
  { urn: "101245", name: "St Jude's Royal Grammar School" },
  { urn: "142910", name: "Alderley Independent Senior School" },
];

const DEFAULT_SHORTLIST: ShortlistEntry[] = [
  {
    urn: "138421",
    slug: "138421-oakridge-community-academy",
    name: "Oakridge Community Academy",
    laName: "Croydon",
    sector: "state",
    status: "Open Day Booked",
    visitDate: "",
    notes: "Strong contextual outperformance (+6.5+ vs similar peers) and Exemplary Inclusion on 2026 Ofsted Report Card. Ask about KS4 subject options and Sixth Form STEM entry.",
    checks: { admissions: true, visit: false, send: true, curriculum: false },
  },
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
  const [shortlist, setShortlist] = useState<ShortlistEntry[]>(DEFAULT_SHORTLIST);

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
    const savedShortlist = safeGetStorage(SHORTLIST_KEY);
    if (savedShortlist) {
      try {
        const parsed = JSON.parse(savedShortlist);
        if (Array.isArray(parsed)) {
          queueMicrotask(() => setShortlist(parsed));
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

  const persistShortlist = (updater: (prev: ShortlistEntry[]) => ShortlistEntry[]) => {
    setShortlist((prev) => {
      const next = updater(prev);
      safeSetStorage(SHORTLIST_KEY, JSON.stringify(next));
      return next;
    });
  };

  const toggleShortlist = (item: {
    urn: string;
    slug: string;
    name: string;
    laName: string;
    sector: Sector;
  }) => {
    persistShortlist((prev) => {
      if (prev.some((s) => s.urn === item.urn)) {
        return prev.filter((s) => s.urn !== item.urn);
      }
      return [
        {
          ...item,
          status: "Considering",
          visitDate: "",
          notes: "",
          checks: {},
        },
        ...prev,
      ];
    });
  };

  const updateShortlist = (urn: string, patch: Partial<ShortlistEntry>) => {
    persistShortlist((prev) =>
      prev.map((entry) => (entry.urn === urn ? { ...entry, ...patch } : entry))
    );
  };

  const removeShortlist = (urn: string) => {
    persistShortlist((prev) => prev.filter((entry) => entry.urn !== urn));
  };

  const isShortlisted = (urn: string) => shortlist.some((entry) => entry.urn === urn);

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
        shortlist,
        toggleShortlist,
        updateShortlist,
        removeShortlist,
        isShortlisted,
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
