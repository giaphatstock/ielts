"use client";

import React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";

export const APP_THEMES = ["light", "dark", "eye-care"] as const;
export type AppTheme = (typeof APP_THEMES)[number];

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="data-theme"
      defaultTheme="light"
      themes={["light", "dark", "eye-care"]}
      enableSystem={false}
      disableTransitionOnChange={false}
    >
      {children}
    </NextThemesProvider>
  );
}
