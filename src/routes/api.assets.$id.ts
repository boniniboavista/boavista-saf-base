import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/assets/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (!/^[0-9a-f-]{36}$/.test(params.id)) return new Response(null, { status: 404 });
        const { getPool } = await import("@/server/db.server");
        const { rows } = await getPool().query("SELECT content_type, data FROM assets WHERE id = $1", [params.id]);
        if (!rows[0]) return new Response(null, { status: 404 });
        return new Response(new Uint8Array(rows[0].data), {
          headers: {
            "content-type": rows[0].content_type,
            "cache-control": "public, max-age=31536000, immutable",
            "x-content-type-options": "nosniff",
          },
        });
      },
    },
  },
});
