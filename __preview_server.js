const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const rootDir = process.cwd();
const port = 4173;

const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

const server = http.createServer((request, response) => {
  const pathname = decodeURIComponent((request.url || "/").split("?")[0]);
  const safePath = pathname === "/" ? "/index.html" : pathname;
  const fullPath = path.join(rootDir, safePath);

  if (!fullPath.startsWith(rootDir)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  fs.readFile(fullPath, (error, file) => {
    if (error) {
      response.writeHead(404);
      response.end("Not found");
      return;
    }

    response.writeHead(200, {
      "Content-Type": mimeTypes[path.extname(fullPath)] || "application/octet-stream",
      "Cache-Control": "no-cache",
    });
    response.end(file);
  });
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Preview server running on http://127.0.0.1:${port}`);
});
