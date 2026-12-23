import { createContext, useContext, useState, type ReactNode } from 'react';

type ThemeMode = 'light';

interface ThemeContextValue {
  theme: ThemeMode;
  density: 'comfortable' | 'compact';
  setDensity: (density: 'comfortable' | 'compact') => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [density, setDensity] = useState<'comfortable' | 'compact'>('comfortable');

  return (
    <ThemeContext.Provider value={{ theme: 'light', density, setDensity }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}
