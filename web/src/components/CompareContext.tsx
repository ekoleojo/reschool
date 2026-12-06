"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import type { AuthUser } from "@/lib/auth";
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

export type SyncStatus = "local" | "syncing" | "synced" | "error";

interface AppContextValue {
  user: AuthUser | null;
  googleConfigured: boolean;
  syncStatus: SyncStatus;
  signOut: () => Promise<void>;
  persona: Persona;
  setPersona: (p: Persona) => void;
  activePreset: PresetKey;
  weights: WeightConfig;
  applyPreset: (key: Exclude<PresetKey, "custom">) => void;
  setSliderWeight: (key: keyof WeightConfig, value: number) => void;
  compareList: CompareEntry[];
  compareTrayOpen: boolean;
  dismissCompareTray: () => void;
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
  { urn: "135316", name: "Ashcroft Technology Academy" },
  { urn: "136290", name: "Queen Elizabeth's School, Barnet" },
  { urn: "100366", name: "St Paul's Girls' School" },
];

const DEFAULT_SHORTLIST: ShortlistEntry[] = [
  {
    urn: "135316",
    slug: "135316-ashcroft-technology-academy",
    name: "Ashcroft Technology Academy",
    laName: "Wandsworth",
    sector: "state",
    status: "Considering",
    visitDate: "",
    notes:
      "High-performing non-selective London academy (+18.2 Attainment 8 vs statistically similar peers) with a renewed Ofsted Report Card. Review Year 7 admissions distance and Sixth Form entry criteria.",
    checks: { admissions: false, visit: false, send: false, curriculum: false },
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
  const [user, setUser] = useState<AuthUser | null>(null);
  const [googleConfigured, setGoogleConfigured] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("local");

  const [persona, setPersonaState] = useState<Persona>("parent");
  const [activePreset, setActivePreset] = useState<PresetKey>("parent_balanced");
  const [weights, setWeights] = useState<WeightConfig>({
    ...RANKING_PRESETS.parent_balanced.weights,
  });
  const [compareList, setCompareList] = useState<CompareEntry[]>(DEFAULT_COMPARE);
  const [compareTrayOpen, setCompareTrayOpen] = useState(false);
  const [shortlist, setShortlist] = useState<ShortlistEntry[]>(DEFAULT_SHORTLIST);

  const remoteHydratedRef = useRef(false);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Hydrate local preferences + check verified Google OAuth session
  useEffect(() => {
    let cancelled = false;

    const savedPersona = safeGetStorage(PERSONA_KEY);
    if (savedPersona === "teacher") {
      queueMicrotask(() => {
        setPersonaState("teacher");
        setActivePreset("teacher_health");
        setWeights({ ...RANKING_PRESETS.teacher_health.weights });
      });
    } else if (savedPersona === "student") {
      queueMicrotask(() => {
        setPersonaState("student");
        setActivePreset("academic_6th");
        setWeights({ ...RANKING_PRESETS.academic_6th.weights });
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

    let localShortlist: ShortlistEntry[] = DEFAULT_SHORTLIST;
    const savedShortlist = safeGetStorage(SHORTLIST_KEY);
    if (savedShortlist) {
      try {
        const parsed = JSON.parse(savedShortlist);
        if (Array.isArray(parsed)) {
          localShortlist = parsed;
          queueMicrotask(() => setShortlist(parsed));
        }
      } catch {
        // Ignore invalid JSON
      }
    }

    (async () => {
      try {
        const res = await fetch("/api/auth/session", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          user: AuthUser | null;
          googleConfigured: boolean;
        };
        if (cancelled) return;
        setGoogleConfigured(Boolean(data.googleConfigured));
        setUser(data.user);

        if (data.user) {
          setSyncStatus("syncing");
          const sRes = await fetch("/api/user/shortlist", { cache: "no-store" });
          if (cancelled) return;
          if (sRes.ok) {
            const sData = (await sRes.json()) as { shortlist: ShortlistEntry[] | null };
            if (Array.isArray(sData.shortlist)) {
              // Merge any guest-saved items not already in remote shortlist
              const remoteUrns = new Set(sData.shortlist.map((e) => e.urn));
              const merged = [
                ...sData.shortlist,
                ...localShortlist.filter((e) => !remoteUrns.has(e.urn)),
              ];
              setShortlist(merged);
              safeSetStorage(SHORTLIST_KEY, JSON.stringify(merged));
              if (merged.length !== sData.shortlist.length) {
                await fetch("/api/user/shortlist", {
                  method: "PUT",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ shortlist: merged }),
                });
              }
            } else {
              // First login: seed remote store from current local shortlist
              await fetch("/api/user/shortlist", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ shortlist: localShortlist }),
              });
            }
            remoteHydratedRef.current = true;
            setSyncStatus("synced");
          } else {
            setSyncStatus("error");
          }
        }
      } catch {
        if (!cancelled) setSyncStatus("local");
      }
    })();

    return () => {
      cancelled = true;
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    };
  }, []);

  const scheduleCloudSync = (nextShortlist: ShortlistEntry[], signedInUser: AuthUser | null) => {
    if (!signedInUser || !remoteHydratedRef.current) return;
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    setSyncStatus("syncing");
    syncTimerRef.current = setTimeout(async () => {
      try {
        const res = await fetch("/api/user/shortlist", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ shortlist: nextShortlist }),
        });
        setSyncStatus(res.ok ? "synced" : "error");
      } catch {
        setSyncStatus("error");
      }
    }, 400);
  };

  const signOut = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Ignore network error
    }
    remoteHydratedRef.current = false;
    setUser(null);
    setSyncStatus("local");
  };

  const setPersona = (next: Persona) => {
    setPersonaState(next);
    safeSetStorage(PERSONA_KEY, next);
    const defaultPreset: Exclude<PresetKey, "custom"> =
      next === "teacher"
        ? "teacher_health"
        : next === "student"
          ? "academic_6th"
          : "parent_balanced";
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

  const dismissCompareTray = () => setCompareTrayOpen(false);

  const addCompare = (urn: string, name: string) => {
    setCompareTrayOpen(true);
    updateCompare((prev) => {
      if (prev.some((item) => item.urn === urn) || prev.length >= 4) return prev;
      return [...prev, { urn, name }];
    });
  };

  const toggleCompare = (urn: string, name: string) => {
    setCompareTrayOpen(true);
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

  const clearCompare = () => {
    setCompareTrayOpen(false);
    updateCompare(() => []);
  };
  const isCompared = (urn: string) => compareList.some((item) => item.urn === urn);

  const persistShortlist = (updater: (prev: ShortlistEntry[]) => ShortlistEntry[]) => {
    setShortlist((prev) => {
      const next = updater(prev);
      safeSetStorage(SHORTLIST_KEY, JSON.stringify(next));
      scheduleCloudSync(next, user);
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
        user,
        googleConfigured,
        syncStatus,
        signOut,
        persona,
        setPersona,
        activePreset,
        weights,
        applyPreset,
        setSliderWeight,
        compareList,
        compareTrayOpen,
        dismissCompareTray,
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
