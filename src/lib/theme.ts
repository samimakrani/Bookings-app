import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, createElement, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { StyleSheet, useColorScheme } from 'react-native';

export type ThemePref = 'auto' | 'light' | 'dark';

const light = {
  scheme: 'light' as 'light' | 'dark',
  bg: '#F4F5F7',
  card: '#FFFFFF',
  text: '#15171A',
  muted: '#6B7280',
  placeholder: '#A0A4AB',
  border: '#E3E5E8',
  primary: '#2F5BEA',
  primarySoft: '#E6ECFD',
  booked: '#D93B3B',
  bookedSoft: '#FDE8E8',
  tentative: '#D98A0B',
  tentativeSoft: '#FDF1DC',
  /** Text on the tentative/warning background */
  warnText: '#8A5A00',
  free: '#1E9E5A',
  freeSoft: '#E3F6EC',
  income: '#1E9E5A',
  expense: '#D93B3B',
  /** Text and icons on top of a solid primary/booked/tentative colour */
  onColor: '#FFFFFF',
  backdrop: 'rgba(0,0,0,0.4)',
};

export type Palette = typeof light;

const dark: Palette = {
  scheme: 'dark',
  bg: '#0F1115',
  card: '#1A1D23',
  text: '#ECEEF2',
  muted: '#9AA1AC',
  placeholder: '#6B7280',
  border: '#2C313A',
  primary: '#6B8EF7',
  primarySoft: '#1F2B4D',
  booked: '#E5534B',
  bookedSoft: '#3B1E1E',
  tentative: '#E09A2D',
  tentativeSoft: '#3A2C14',
  warnText: '#F2C46B',
  free: '#3FB97D',
  freeSoft: '#16301F',
  income: '#3FB97D',
  expense: '#E5534B',
  onColor: '#FFFFFF',
  backdrop: 'rgba(0,0,0,0.6)',
};

export const R = { sm: 8, md: 12, lg: 16 };

const PREF_KEY = 'theme-pref';

type ThemeCtx = { colors: Palette; pref: ThemePref; setPref: (p: ThemePref) => void };
const Ctx = createContext<ThemeCtx>({ colors: light, pref: 'auto', setPref: () => {} });

/** Light, dark, or follow the phone. The last choice is remembered on this phone (and in the cloud via Settings). */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [pref, setPrefState] = useState<ThemePref>('auto');

  useEffect(() => {
    AsyncStorage.getItem(PREF_KEY)
      .then((v) => {
        if (v === 'light' || v === 'dark' || v === 'auto') setPrefState(v);
      })
      .catch(() => {});
  }, []);

  const setPref = useCallback((p: ThemePref) => {
    setPrefState(p);
    AsyncStorage.setItem(PREF_KEY, p).catch(() => {});
  }, []);

  const scheme = pref === 'auto' ? (system === 'dark' ? 'dark' : 'light') : pref;
  const value = useMemo(() => ({ colors: scheme === 'dark' ? dark : light, pref, setPref }), [scheme, pref, setPref]);
  return createElement(Ctx.Provider, { value }, children);
}

export const useColors = () => useContext(Ctx).colors;

export function useThemePref(): [ThemePref, (p: ThemePref) => void] {
  const { pref, setPref } = useContext(Ctx);
  return [pref, setPref];
}

/** Like StyleSheet.create, but built from the current colours. Returns a hook to call inside components. */
type Styles = Parameters<typeof StyleSheet.create>[0];

export function createStyles<T extends Styles>(make: (c: Palette) => T & Styles) {
  const cache = new Map<Palette, Readonly<T>>();
  return function useStyles(): Readonly<T> {
    const c = useColors();
    let styles = cache.get(c);
    if (!styles) {
      styles = StyleSheet.create<T>(make(c));
      cache.set(c, styles);
    }
    return styles;
  };
}
