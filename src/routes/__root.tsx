import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { Toaster } from "sonner";
import { AuthProvider } from "@/lib/auth/provider";
import { HoldPlace } from "@/components/edu/hold-place";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import appCss from "../styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Edu Bharat" },
      { name: "application-name", content: "Edu Bharat" },
      { name: "apple-mobile-web-app-title", content: "Edu Bharat" },
      { name: "description", content: "One platform. Every student. Every opportunity." },
      { name: "theme-color", content: "#145A41" },
    ],
    links: [
      { rel: "icon", type: "image/png", href: "/icon-180.png" },
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/__grok/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/icon-180.png" },
    ],
  }),
  component: Root,
});

function Root() {
  const [client] = useState(() => new QueryClient());
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <PreviewHostBridge />
        <HoldPlace />
        <QueryClientProvider client={client}>
          <AuthProvider>
            <Outlet />
          </AuthProvider>
        </QueryClientProvider>
        <Toaster position="top-center" offset={68} mobileOffset={{ top: 68 }} toastOptions={{ style: { fontFamily: "inherit", fontSize: "0.95rem", borderRadius: "0.9rem" } }} />
        <Scripts />
      </body>
    </html>
  );
}
