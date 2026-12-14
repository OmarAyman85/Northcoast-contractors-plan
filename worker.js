// One Durable Object per team code. It keeps the data in memory (fast, no
// per-poll storage reads) and saves every change to its own storage.
export class PlanDB {
  constructor(state) {
    this.state = state;
    this.cache = new Map();
  }
  async bucket(name) {
    if (!this.cache.has(name)) {
      this.cache.set(name, (await this.state.storage.get(name)) || {});
    }
    return this.cache.get(name);
  }
  async fetch(req) {
    const u = new URL(req.url);
    const kind = u.pathname.slice(1); // data | log | old
    const doc = u.searchParams.get("doc") || "";
    const json = (o, s = 200) =>
      new Response(JSON.stringify(o), {
        status: s,
        headers: { "content-type": "application/json", "cache-control": "no-store" },
      });
    if (kind === "old") return json(null);
    const name = doc + "|" + kind;
    const cur = await this.bucket(name);
    if (req.method === "GET") return json(Object.keys(cur).length ? cur : null);
    if (req.method === "PATCH" || req.method === "PUT") {
      let body;
      try { body = JSON.parse(await req.text()); } catch (e) { return json({ error: "bad json" }, 400); }
      if (!body || typeof body !== "object") return json({ error: "bad body" }, 400);
      Object.assign(cur, body);
      if (kind === "log") {
        const ids = Object.keys(cur);
        if (ids.length > 1500) {
          ids.sort((a, b) => (cur[a].t || 0) - (cur[b].t || 0))
             .slice(0, ids.length - 1000).forEach((k) => delete cur[k]);
        }
      }
      await this.state.storage.put(name, cur);
      return json(body);
    }
    return json({ error: "method" }, 405);
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const m = url.pathname.match(/^\/db\/plans\/([^/]+)\/([^/]+?)(_v2\/data|_v2\/log)?\.json$/);
    if (m) {
      const code = decodeURIComponent(m[1]);
      const doc = decodeURIComponent(m[2]);
      const kind = m[3] ? m[3].slice(4) : "old";
      // TEAM_CODE is a Cloudflare secret. Only requests that carry it are accepted.
      if (!env.TEAM_CODE) return new Response("TEAM_CODE secret is not set", { status: 503 });
      if (code !== env.TEAM_CODE) return new Response("unauthorized", { status: 401 });
      // Fixed name, so changing the secret never loses the saved data.
      const stub = env.PLAN.get(env.PLAN.idFromName("northcoast"));
      return stub.fetch(
        new Request("https://do/" + kind + "?doc=" + encodeURIComponent(doc), {
          method: req.method,
          body: req.method === "PATCH" || req.method === "PUT" ? await req.text() : undefined,
        })
      );
    }
    // Everything else (page, icons, manifest, service worker) is static files.
    return env.ASSETS.fetch(req);
  },
};
