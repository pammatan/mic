const http = require("http");
const https = require("https");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { exec } = require("child_process");
const selfsigned = require("selfsigned");

const ROOT = __dirname;
const HTTP_PORT = 8080;
const HTTPS_PORT = 8443;

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".css": "text/css; charset=utf-8",
  ".ico": "image/x-icon",
};

function lanIPv4s() {
  const ips = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const net of list || []) {
      const v4 = net.family === "IPv4" || net.family === 4;
      if (v4 && !net.internal) ips.push(net.address);
    }
  }
  return ips;
}

function loadCert(ips) {
  const dir = path.join(ROOT, ".cert");
  const certPath = path.join(dir, "cert.pem");
  const keyPath = path.join(dir, "key.pem");
  const metaPath = path.join(dir, "meta.json");
  const wanted = ["localhost", "127.0.0.1", ...ips].join(",");

  if (fs.existsSync(metaPath) && fs.existsSync(certPath) && fs.existsSync(keyPath)) {
    try {
      const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
      if (meta.wanted === wanted) {
        return {
          cert: fs.readFileSync(certPath),
          key: fs.readFileSync(keyPath),
        };
      }
    } catch {
      /* regenerate */
    }
  }

  const pems = selfsigned.generate([{ name: "commonName", value: "Mic" }], {
    algorithm: "sha256",
    days: 825,
    keySize: 2048,
    extensions: [
      {
        name: "subjectAltName",
        altNames: [
          { type: 2, value: "localhost" },
          { type: 7, ip: "127.0.0.1" },
          ...ips.map((ip) => ({ type: 7, ip })),
        ],
      },
    ],
  });

  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(certPath, pems.cert);
  fs.writeFileSync(keyPath, pems.private);
  fs.writeFileSync(metaPath, JSON.stringify({ wanted }));
  return { cert: pems.cert, key: pems.private };
}

function send(req, res, ips) {
  const host = req.headers.host || "";
  let urlPath = decodeURIComponent(req.url.split("?")[0]);
  if (urlPath === "/net.json") {
    const phoneUrl = ips[0] ? `https://${ips[0]}:${HTTPS_PORT}` : null;
    res.writeHead(200, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify({ phoneUrl, host }));
    return;
  }

  if (urlPath === "/") urlPath = "/index.html";
  const rel = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, "").replace(/^[/\\]+/, "");
  if (rel === ".cert" || rel.startsWith(`.cert${path.sep}`) || rel.startsWith("..")) {
    res.writeHead(403);
    res.end();
    return;
  }
  const filePath = path.resolve(ROOT, rel);
  const rootPath = path.resolve(ROOT);
  if (filePath !== rootPath && !filePath.startsWith(rootPath + path.sep)) {
    res.writeHead(403);
    res.end();
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const type = TYPES[path.extname(filePath)] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-cache" });
    res.end(data);
  });
}

const ips = lanIPv4s();
const cert = loadCert(ips);
const handler = (req, res) => send(req, res, ips);

http.createServer(handler).listen(HTTP_PORT, "0.0.0.0");
https.createServer(cert, handler).listen(HTTPS_PORT, "0.0.0.0", () => {
  console.log("");
  console.log("  ไมค์ พรีวิวบนคอมพิวเตอร์");
  console.log("  http://localhost:" + HTTP_PORT);
  console.log("");
  exec('cmd /c start "" "http://localhost:' + HTTP_PORT + '"');
});
