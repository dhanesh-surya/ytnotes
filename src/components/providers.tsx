"use client";

import { useEffect, useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import {
  ThemeProvider,
  useTheme,
  type ThemeAccent,
  type ThemeMode,
} from "@/components/theme-provider";

function BootstrapInit() {
  useEffect(() => {
    // Bootstrap's JS drives dropdowns, offcanvas etc. via data-bs-* attributes.
    void import("bootstrap/dist/js/bootstrap.bundle.min.js");
  }, []);
  return null;
}

function ThemedToaster() {
  const { mode } = useTheme();
  return <Toaster richColors theme={mode} position="top-right" />;
}

export function Providers({
  children,
  initialMode = "light",
  initialAccent = "indigo",
}: {
  children: ReactNode;
  initialMode?: ThemeMode;
  initialAccent?: ThemeAccent;
}) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 10_000, retry: 1, refetchOnWindowFocus: false },
          mutations: { retry: 0 },
        },
      })
  );
  return (
    <QueryClientProvider client={client}>
      <ThemeProvider initialMode={initialMode} initialAccent={initialAccent}>
        <BootstrapInit />
        {children}
        <ThemedToaster />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
