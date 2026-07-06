import { Outlet, createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import { useEffect } from "react";
import { AuthProvider } from "@/hooks/useAuth";
import { TenantProvider, useTenant } from "@/hooks/useTenant";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Link } from "@tanstack/react-router";
import { initAntiInspect } from "@/lib/anti-inspect";

import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-subtle px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold bg-gradient-primary bg-clip-text text-transparent">404</h1>
        <h2 className="mt-4 text-xl font-semibold">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">The page you're looking for doesn't exist.</p>
        <Link to="/" className="mt-6 inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">Go home</Link>
      </div>
    </div>
  );
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "DBS IT — Switch to IT in 3 Months" },
      { name: "description", content: "Switch your career from NON IT to IT with industry ready courses within 3 months at DBS IT." },
      { property: "og:title", content: "DBS IT — Modern Learning Platform" },
      { property: "og:description", content: "Run your coaching institute end-to-end with batches, notes, videos, live classes and chat." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "stylesheet", href: appCss }],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head><HeadContent /></head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  useEffect(() => {
    initAntiInspect();
  }, []);

  return (
    <TenantProvider>
      <TenantHead />
      <AuthProvider>
        <TooltipProvider>
          <Outlet />
          <Toaster />
        </TooltipProvider>
      </AuthProvider>
    </TenantProvider>
  );
}

/** Injects dynamic <title> and <meta> tags based on the resolved tenant. */
function TenantHead() {
  const { tenant } = useTenant();
  useEffect(() => {
    if (!tenant) return;
    document.title = tenant.name + (tenant.tagline ? ` — ${tenant.tagline}` : '');
    // Update og:title
    const og = document.querySelector('meta[property="og:title"]');
    if (og) og.setAttribute('content', tenant.name);
    // Update description
    const desc = document.querySelector('meta[name="description"]');
    if (desc && tenant.tagline) desc.setAttribute('content', tenant.tagline);
  }, [tenant]);
  return null;
}
