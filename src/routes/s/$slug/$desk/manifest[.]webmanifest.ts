import { createFileRoute } from "@tanstack/react-router";
import { getSql } from "@/lib/db";
import { isInstallDesk } from "@/lib/edubharat/identity-api";

export const Route = createFileRoute("/s/$slug/$desk/manifest.webmanifest")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (!isInstallDesk(params.desk)) return new Response("Not found", { status: 404 });
        const sql = await getSql();
        const rows = await sql<{ app_display_name: string; name: string; primary_color: string }>`
          select app_display_name, name, primary_color from schools where slug = ${params.slug}
        `;
        if (!rows[0]) return new Response("Not found", { status: 404 });
        const label = params.desk === "office" ? "Management" : params.desk[0].toUpperCase() + params.desk.slice(1);
        const name = rows[0].app_display_name || rows[0].name;
        const body = {
          name: `${name} ${label}`,
          short_name: label,
          id: `/s/${params.slug}/${params.desk}`,
          start_url: `/s/${params.slug}/${params.desk}`,
          scope: `/s/${params.slug}/`,
          display: "standalone",
          background_color: "#F6F2E8",
          theme_color: rows[0].primary_color || "#145A41",
          icons: [
            { src: "/icon-180.png", sizes: "180x180", type: "image/png", purpose: "any" },
            { src: "/favicon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
          ],
        };
        return new Response(JSON.stringify(body), {
          headers: { "content-type": "application/manifest+json" },
        });
      },
    },
  },
});
