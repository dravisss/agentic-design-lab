const fs = require("fs"),
  read = (f) => fs.readFileSync(f, "utf8"),
  L = require("lucide-react"),
  R = require("react"),
  S = require("react-dom/server");
const icons = {};
for (const n of "Star Database Table2 MessageSquare MessagesSquare CornerDownRight ChevronLeft MoreHorizontal Send Check Pencil PanelLeftOpen File AtSign Braces ArrowDownLeft Unlink Hash ArrowUpLeft Rows3 Text Quote GripVertical PanelLeftClose PanelLeftOpen ChevronUp ArchiveRestore PlusCircle SquarePen Ellipsis FilePlus2 Undo2 ArrowUp ArrowDown ChevronsRight Menu Trash2 History FolderPlus LayoutList ListTree Link Sliders MoveHorizontal Rotate3D ChevronsUpDown PanelTop Expand AlignJustify MousePointer2 ArrowDown Move ScanLine Pin PinOff Focus List Network LayoutGrid ZoomOut GitFork Scan Link2 Sparkles Filter PanelRight Columns2 ScrollText SquarePlus CircleDot BookOpen Map PanelsTopLeft ArrowRight ArrowUpRight ArrowLeft ChevronDown ChevronRight FolderOpen Search X Plus Minus Maximize Route NotebookPen Layers PenTool ScanEye Compass Sprout Check CircleCheck CloudDownload Download Files Bookmark Mountain MapPin Clock History MessageCircle GitBranch Palette Lightbulb ShieldCheck Smartphone FileText Command CornerDownLeft Waypoints Eye PackageOpen PanelLeft SlidersHorizontal LibraryBig ZoomIn".split(
  " ",
))
  icons[n] = S.renderToStaticMarkup(
    R.createElement(L[n], { size: 18, strokeWidth: 1.65 }),
  );
const http = require("node:http"),
  path = require("node:path");
process.chdir(__dirname);
const edition = require("./edition.json");
const cfg = JSON.parse(process.env.ADL_CONFIG);
const base = cfg.assets, port = cfg.port;
// Two existing installations keep their original keys. Other registries can
// reuse both the port and the project slug, so neither identifies a database.
const registryPath = path.resolve(process.env.ADL_REGISTRY);
const legacyStorage = process.env.ADL_DEFAULT_HOME === "1" &&
  [edition.legacyId, edition.methodId].includes(cfg.id);
const scope = legacyStorage ? "" : "adl." + require("node:crypto").createHash("sha256")
  .update(JSON.stringify([registryPath, cfg.storage, cfg.id])).digest("hex").slice(0,24) + ".";
const runtime = () => ({
  id: cfg.id, label: cfg.label, demo: edition.demoEnabled && cfg.id === edition.legacyId, port,
  projects: JSON.parse(read(process.env.ADL_REGISTRY)).map(({id,label,port})=>({id,label,port})),
});
const assets = new Map(),
  add = (name, file, type) => {
    if (fs.existsSync(file)) assets.set("/" + name, [file, type]);
  };
for (const f of [
  "index.html",
  "audit.js",
  "audit.css",
  "ui.css",
  "atlas.js",
  "pages.js",
  "studio.js",
  "lab.css",
  "edition-data.js",
  "model.js",
  "app.js",
  "canvas.js",
  "shell-entry.js",
  "memory.js",
])
  add(
    f,
    f,
    f.endsWith(".js")
      ? "text/javascript"
      : f.endsWith("css")
        ? "text/css"
        : "text/html",
  );
add("story-status.js", "story-status.cjs", "text/javascript");
for (const file of ["trajeto.svg", "favicon.svg"]) add(file, file, "image/svg+xml");
add("common.css", "common.css", "text/css");
for (const n of ["newsreader", "dm-sans"])
  add(n + ".woff2", "../../dist/web/" + n + ".woff2", "font/woff2");
add(
  "italic.woff2",
  "../../dist/web/italic.woff2",
  "font/woff2",
);
function emptyData() {
  return {
    icons, diagrams:{}, files:{}, previews:[], photos:[],
    revision:0, product:{name:cfg.name,sections:[],questions:[],principles:[],references:[],tokens:{}}, rounds:[], choices:{},
    library:{
      screens:[], components:[], studies:[], tokens:[], surfaces:[], experiments:[],
      patterns:[], guidelines:[], archivedDirections:[], references:[], audit:[], limitations:[],
      labels:{}, specimens:{}, baseline:{retired:[]}
    },
    history:[], investigations:[], comments:[]
  };
}
const readData = require("./edition-assets.cjs")({ base, add, read, emptyData, assets, icons });
let data = readData();
function serve(req, res, port) {
  if (
    req.headers.host === "127.0.0.1:" + port &&
    base && req.url.startsWith("/generated") &&
    fs.existsSync("generate.cjs") &&
    require("./generate.cjs")(req, res)
  )
    return;
  if (
    req.headers.host !== "127.0.0.1:" + port ||
    !["GET", "HEAD"].includes(req.method)
  ) {
    res.writeHead(403);
    return res.end();
  }
  const id = req.url.split("?")[0] === "/" ? "/index.html" : req.url.split("?")[0];
  const send = (type) =>
    res.writeHead(200, {
      "Content-Type": type + "; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Content-Security-Policy":
        "default-src 'none'; script-src 'self' 'unsafe-inline' blob:; style-src 'self' 'unsafe-inline'; frame-src 'self' blob: data:; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'self'; form-action 'none'; base-uri 'none'",
    });
  if (id === "/lab-editor.html" || /^\/editor-assets\/[a-zA-Z0-9_.-]+$/.test(id)) {
    const file = path.join(process.env.ADL_EDITOR_DIR, id);
    const type = {".html":"text/html",".js":"text/javascript",".css":"text/css",
      ".ttf":"font/ttf",".woff":"font/woff",".woff2":"font/woff2",".wasm":"application/wasm",".svg":"image/svg+xml",
      ".png":"image/png",".json":"application/json"}[path.extname(file)];
    if (!type || !fs.existsSync(file)) {res.writeHead(404); return res.end();}
    res.writeHead(200, {"Content-Type":type, "Cache-Control":"no-cache",
      "Cross-Origin-Resource-Policy":"same-origin","X-Frame-Options":"SAMEORIGIN"});
    return fs.createReadStream(file).pipe(res);
  }
  if (id === "/workspace-storage.js") {
    send("text/javascript");
    return res.end(`const labEdition = ${JSON.stringify(edition)};
    const labStorage = {
      getItem(key) { return localStorage.getItem(${JSON.stringify(scope)} + key); },
      setItem(key,value) { localStorage.setItem(${JSON.stringify(scope)} + key,value); }
    };`);
  }
  if (id === "/version") {
    const challenge = req.headers["x-adl-challenge"];
    if (process.env.ADL_GENERATION && /^[a-f0-9]{32}$/.test(challenge || "")) {
      res.setHeader("ADL-Proof", require("node:crypto").createHmac("sha256", process.env.ADL_GENERATION)
        .update([challenge,cfg.id,port,process.env.ADL_VERSION].join(":")).digest("hex"));
    }
    res.setHeader("ADL-Story-Statuses", "1");
    send("application/json");
    return res.end(JSON.stringify({project:cfg.id, version:process.env.ADL_VERSION}));
  }
  if (id === "/data") {
    data = readData();
    send("application/json");
    return res.end(JSON.stringify({...data, runtime:runtime()}));
  }
  if (
    /^\/(arch|fichas|collection|views|board|flows|interface-(?:versions|zoom|workspace)|release|stories|planes|areas|vista|scale|ask|live|seed|kb|collections7|comments8|sidebar8|records8|objects9)\.(js|css)$/.test(
      id,
    )
  ) {
    send(id.endsWith(".js") ? "text/javascript" : "text/css");
    return res.end(fs.existsSync(id.slice(1)) ? read(id.slice(1)) : "");
  }
  if (!assets.has(id)) {
    res.writeHead(404);
    return res.end();
  }
  const [file, type] = assets.get(id);
  if (id.startsWith("/round/") || id.startsWith("/spec/"))
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
  send(type);
  fs.createReadStream(file).pipe(res);
}
for (const p of [port, port + 1]) require("./bridge.cjs")(p, serve, cfg);
