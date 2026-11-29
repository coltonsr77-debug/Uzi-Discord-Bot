const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { checkForUpdates, BOT_VERSION } = require("./updates");

const PORT = process.env.PORT || 3000;

// Bot settings accessible to dashboard.html
const botSettings = {
  statusMessage: "Online",
  prefix: "/",
};

// Simple logs array
let logs = [];
const secretTokens = new Set();
const SECRET_PASSWORD = process.env.SECRET_PASSWORD || "owner77";

// Logging helper
function addLog(message) {
  const timestamp = new Date().toLocaleString();
  const logMsg = `[${timestamp}] ${message}`;
  logs.push(logMsg);
  console.log(logMsg);
}

// Serve HTML files
function serveFile(filePath, res) {
  fs.readFile(path.join(__dirname, filePath), (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end("404 Not Found");
    } else {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(data);
    }
  });
}

// HTTP server
const server = http.createServer((req, res) => {
  if (req.url === "/" || req.url === "/dashboard.html") {
    serveFile("dashboard.html", res);
  } else if (req.url === "/secret.html") {
    serveFile("secret.html", res);
  } else if (req.url === "/api/login" && req.method === "POST") {
    let body = "";
    req.on("data", chunk => body += chunk.toString());
    req.on("end", () => {
      try {
        const data = JSON.parse(body);
        if (data.password !== SECRET_PASSWORD) {
          res.writeHead(401, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ success: false }));
          return;
        }

        const token = crypto.randomBytes(32).toString("hex");
        secretTokens.add(token);
        res.writeHead(200, {
          "Content-Type": "application/json",
          "Set-Cookie": `secretToken=${token}; HttpOnly; Secure; SameSite=Strict; Path=/`
        });
        res.end(JSON.stringify({ success: true }));
      } catch (err) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ success: false }));
      }
    });
  } else if (req.url === "/logs" && req.method === "GET") {
    const cookies = Object.fromEntries(
      (req.headers.cookie || "").split(";").map(cookie => {
        const separator = cookie.indexOf("=");
        return separator === -1
          ? ["", ""]
          : [cookie.slice(0, separator).trim(), cookie.slice(separator + 1).trim()];
      })
    );
    if (!secretTokens.has(cookies.secretToken)) {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Unauthorized" }));
      return;
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(logs));
  } else if (req.url === "/api/status" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ botSettings, botVersion: BOT_VERSION }));
  } else if (req.url === "/api/update" && req.method === "GET") {
    checkForUpdates().then(update => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(update));
    }).catch(error => {
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: error.message }));
    });
  } else if (req.url.startsWith("/update-status") && req.method === "POST") {
    // parse POST data
    let body = "";
    req.on("data", chunk => body += chunk.toString());
    req.on("end", () => {
      try {
        const data = JSON.parse(body);
        if (data.statusMessage) botSettings.statusMessage = data.statusMessage;
        addLog(`Status updated to: ${botSettings.statusMessage}`);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ success: true }));
      } catch (err) {
        res.writeHead(400);
        res.end("Invalid JSON");
      }
    });
  } else {
    res.writeHead(404);
    res.end("404 Not Found");
  }
});

// Exported function to start server
function startServer(callback) {
  server.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}/dashboard.html`);
    if (callback) callback();
  });
}

module.exports = {
  botSettings,
  logs,
  addLog,
  startServer
};
