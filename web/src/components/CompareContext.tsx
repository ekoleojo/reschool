"use client";

import React, { createContext, useContext, useSyncExternalStore } from "react";
import type { Persona } from "@/lib/types";

interface CompareEntry {
  urn: string;
  name: string;
}

interface AppContextValue {
  persona: Persona;
  setPersona: (p: Persona) => void;
  compareList: CompareEntry[];
  toggleCompare: (urn: string, name: string) => void;
  removeCompare: (urn: string) => void;
  clearCompare: () => void;
  isCompared: (urn: string) => boolean;
}

const AppContext = createContext<AppContextValue | null>(null);
const COMPARE_KEY = "schoollens_compare_v1";
const PERSONA_KEY = "schoollens_persona_v1";
const STORE_EVENT = "schoollens-store-change";

const DEFAULT_COMPARE: CompareEntry[] = [
  { urn: "138421", name: "Oakridge Community Academy" },
  { urn: "101245", name: "St Jude's Royal Grammar School" },
  { urn: "142910", name: "Alderley Independent Senior School" },
];
const DEFAULT_COMPARE_JSON = JSON.stringify(DEFAULT_COMPARE);

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(STORE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(STORE_EVENT, callback);
  };
}

function getPersonaSnapshot(): Persona {
  try {
    const val = localStorage.getItem(PERSONA_KEY);
    return val === "teacher" ? "teacher" : "parent";
  } catch {
    return "parent";
  }
}

function getCompareSnapshot(): string {
  try {
    const val = localStorage.getItem(COMPARE_KEY);
    return val ?? DEFAULT_COMPARE_JSON;
  } catch {
    return DEFAULT_COMPARE_JSON;
  }
}

function notifyStore() {
  window.dispatchEvent(new Event(STORE_EVENT));
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const persona = useSyncExternalStore<Persona>(
    subscribe,
    getPersonaSnapshot,
    () => "parent"
  );
  const compareJson = useSyncExternalStore<string>(
    subscribe,
    getCompareSnapshot,
    () => DEFAULT_COMPARE_JSON
  );

  let compareList: CompareEntry[] = DEFAULT_COMPARE;
  try {
    const parsed = JSON.parse(compareJson);
    if (Array.isArray(parsed)) compareList = parsed.slice(0, 4);
  } catch {
    compareList = DEFAULT_COMPARE;
  }

  const writeCompare = (next: CompareEntry[]) => {
    try {
      localStorage.setItem(COMPARE_KEY, JSON.stringify(next.slice(0, 4)));
      notifyStore();
    } catch {
      // Ignore storage quota errors
    }
  };

  const setPersona = (p: Persona) => {
    try {
      localStorage.setItem(PERSONA_KEY, p);
      notifyStore();
    } catch {
      // Ignore
    }
  };

  const toggleCompare = (urn: string, name: string) => {
    if (compareList.some((item) => item.urn === urn)) {
      writeCompare(compareList.filter((item) => item.urn !== urn));
    } else if (compareList.length < 4) {
      writeCompare([...compareList, { urn, name }]);
    }
  };

  const removeCompare = (urn: string) => {
    writeCompare(compareList.filter((item) => item.urn !== urn));
  };

  const clearCompare = () => writeCompare([]);
  const isCompared = (urn: string) => compareList.some((item) => item.urn === urn);

  return (
    <AppContext.Provider
      value={{
        persona,
        setPersona,
        compareList,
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
