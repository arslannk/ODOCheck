import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Elm } from '../core/elm';
import { deviceLang, isRtl, Lang, makeT, TFn } from '../i18n';
import { DEFAULT_SETTINGS, loadSettings, SavedReport, saveSettings, Settings } from './storage';
import type { Evidence } from '../odo/collect';

export type Route = 'home' | 'connect' | 'scan' | 'claim' | 'report' | 'history' | 'settings';

type Ctx = {
  settings: Settings;
  update: (p: Partial<Settings>) => void;
  lang: Lang;
  t: TFn;
  rtl: boolean;
  route: Route;
  go: (r: Route) => void;
  elm: React.MutableRefObject<Elm | null>;
  evidence: Evidence | null;
  setEvidence: (e: Evidence | null) => void;
  current: SavedReport | null;
  setCurrent: (r: SavedReport | null) => void;
  closeLink: () => void;
};

const C = createContext<Ctx | null>(null);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [route, setRoute] = useState<Route>('home');
  const [evidence, setEvidence] = useState<Evidence | null>(null);
  const [current, setCurrent] = useState<SavedReport | null>(null);
  const elm = useRef<Elm | null>(null);

  useEffect(() => {
    const s = loadSettings();
    setSettings(s.lang ? s : { ...s, lang: deviceLang() });
  }, []);

  const update = useCallback((p: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...p };
      saveSettings(next);
      return next;
    });
  }, []);

  const closeLink = useCallback(() => {
    elm.current?.close();
    elm.current = null;
  }, []);

  const lang = settings.lang || 'en';
  const value = useMemo<Ctx>(
    () => ({
      settings, update, lang, t: makeT(lang), rtl: isRtl(lang), route, go: setRoute, elm,
      evidence, setEvidence, current, setCurrent, closeLink,
    }),
    [settings, update, lang, route, evidence, current, closeLink],
  );
  return <C.Provider value={value}>{children}</C.Provider>;
}

export function useAppState() {
  const c = useContext(C);
  if (!c) throw new Error('useAppState outside provider');
  return c;
}
