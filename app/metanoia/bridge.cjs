const http = require("node:http");
const wikiHelp = require("./wiki-help.cjs");
module.exports = function (port, serve, cfg) {

  const host = "127.0.0.1:" + port,
    origin = "http://" + host,
    key = "lab_" + port;
  function options(req, up) {
    const cookie = (req.headers.cookie || "")
      .split(";")
      .map((x) => x.trim())
      .find((x) => x.startsWith(key + "="));
    const headers = { ...req.headers, host: "127.0.0.1:" + up };
    delete headers["x-adl-generation"];
    delete headers["x-adl-manager"];
    delete headers.authorization;
    delete headers.cookie;
    if (cookie && up === cfg.api)
      headers.cookie = "md_session=" + cookie.slice(key.length + 1);
    return {
      hostname: "127.0.0.1",
      port: up,
      method: req.method,
      path: req.url,
      headers,
    };
  }
  const server = http.createServer((req, res) => {
    if (
      req.headers.host !== host ||
      (req.headers.origin && req.headers.origin !== origin) ||
      (!["GET", "HEAD"].includes(req.method) && req.headers.origin !== origin)
    ) {
      res.writeHead(403);
      return res.end();
    }
    const path = req.url.split("?")[0];
    if (req.method === "GET" && path.startsWith("/api/lab/wiki/skills")) {
      try {
        if (wikiHelp(new URL(req.url, origin), res)) return;
      } catch {
        res.writeHead(503, { "Content-Type": "application/json; charset=utf-8" })
          .end(JSON.stringify({ error: "Catálogo de skills indisponível." }));
        return;
      }
    }
    const up = path.startsWith("/api/") ? cfg.api : 0;
    if (
      up === cfg.api &&
      !/^\/api\/comments\/[a-f0-9-]+(?:\/resolve)?$/.test(path) &&
      !/^\/api\/lab\/activity\/[a-zA-Z0-9_.-]+$/.test(path) &&
      !/^\/api\/lab\/wiki\/stories\/[a-zA-Z0-9_.-]+(?:\/sources\/[a-zA-Z0-9_.-]+|\/memory|\/checkpoints(?:\/[a-zA-Z0-9_.-]+\/review)?)?$/.test(path) &&
      path !== "/api/search" &&
      path !== "/api/settings/transcription" &&
      !/^\/api\/lab\/(story|session|propose|decide|pages(?:\/[a-zA-Z0-9_.-]+\/(?:versions|snapshot|restore))?)$/.test(
        path,
      ) &&
      !/^\/api\/(me|docs|blob)(\/|$)/.test(path)
    ) {
      res.writeHead(403);
      return res.end();
    }
    if (
      up === cfg.api &&
      !path.startsWith("/api/lab/") &&
      req.method !== "GET" &&
      !/^\/api\/(docs\/[a-f0-9-]+\/(text|comments|favorite|content)|comments\/[a-f0-9-]+(?:\/resolve)?|blob\/[a-f0-9]+)$/.test(
        path,
      )
    ) {
      res.writeHead(403);
      return res.end();
    }
    if (/^\/api\/docs\/[a-f0-9-]+\/content$/.test(path) && req.method !== "GET" &&
        (req.method !== "POST" || req.headers["x-adl-edit"] !== "1")) {
      res.writeHead(403);
      return res.end();
    }
    if (!up) return serve(req, res, port);
    if (path === "/api/lab/session" && req.method === "POST") {
      req.resume();
      const data = JSON.stringify({ persona: port === cfg.port ? "ana" : "leo" });
      const o = options(req, up);
      o.headers["content-length"] = Buffer.byteLength(data);
      delete o.headers["transfer-encoding"];
      o.headers["content-type"] = "application/json";
      return relay(o).end(data);
    }
    req.pipe(relay(options(req, up)));
    function relay(o) {
      const out = http.request(o, (r) => {
        const headers = {
          ...r.headers,
          "cross-origin-resource-policy": "same-origin",
          "x-frame-options": "SAMEORIGIN",
        };
        if (headers["set-cookie"])
          headers["set-cookie"] = headers["set-cookie"]
            .filter((x) => x.startsWith("md_session="))
            .map((x) => x.replace(/^md_session=/, key + "="));
        res.writeHead(r.statusCode, headers);
        r.pipe(res);
      });
      out.on("error", () => {
        if (!res.headersSent) res.writeHead(503);
        res.end("Serviço local indisponível");
      });
      return out;
    }
  });
  server.on("upgrade", (req, socket, head) => {
    if (
      req.headers.host !== host ||
      req.headers.origin !== origin ||
      req.url.split("?")[0] !== "/sync"
    )
      return socket.destroy();
    const out = http.request(options(req, cfg.api));
    out.on("upgrade", (r, s, pre) => {
      socket.write(
        "HTTP/1.1 101 Switching Protocols\r\n" +
          Object.entries(r.headers)
            .map(([k, v]) => k + ": " + v)
            .join("\r\n") +
          "\r\n\r\n",
      );
      if (pre.length) socket.write(pre);
      if (head.length) s.write(head);
      socket.on("error", () => s.destroy());
      s.on("error", () => socket.destroy());
      socket.on("close", () => s.destroy());
      s.on("close", () => socket.destroy());
      socket.pipe(s).pipe(socket);
    });
    out.on("error", () => socket.destroy());
    out.on("response", () => socket.destroy());
    out.end();
  });
  server.listen(port, "127.0.0.1", () => console.log(origin));
};
