const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const root = __dirname;
const port = Number(process.env.PORT) || 3000;
const publicFiles = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/index.html", ["index.html", "text/html; charset=utf-8"]],
  ["/base.css", ["base.css", "text/css; charset=utf-8"]],
  ["/landing.css", ["landing.css", "text/css; charset=utf-8"]],
  ["/landing.js", ["landing.js", "text/javascript; charset=utf-8"]],
  ["/assets/quiero-pizza-logo.jpg", ["assets/quiero-pizza-logo.jpg", "image/jpeg"]],
  ["/assets/pizza-corte-unsplash.jpg", ["assets/pizza-corte-unsplash.jpg", "image/jpeg"]]
]);

http.createServer((req, res) => {
  const pathname = new URL(req.url, "http://localhost").pathname;
  if (pathname === "/health") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    return res.end('{"ok":true}');
  }
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" });
    return res.end();
  }
  const entry = publicFiles.get(pathname);
  if (!entry) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Página no encontrada.");
  }
  const [file, contentType] = entry;
  fs.readFile(path.join(root, file), (error, content) => {
    if (error) {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("No se pudo cargar la página.");
    }
    res.writeHead(200, {
      "Content-Type": contentType,
      "Cache-Control": file.endsWith(".jpg") ? "public, max-age=86400" : "no-cache",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "SAMEORIGIN"
    });
    res.end(req.method === "HEAD" ? undefined : content);
  });
}).listen(port, "0.0.0.0", () => console.log(`Quiero Pizza escucha en el puerto ${port}`));
