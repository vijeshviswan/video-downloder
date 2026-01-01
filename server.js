const express = require("express");
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;

const downloadsDir = path.join(__dirname, "downloads");
if (!fs.existsSync(downloadsDir)) fs.mkdirSync(downloadsDir);

app.use(express.json());
app.use(express.static("public"));

/**
 * Start download
 */
app.post("/download", (req, res) => {
  const { url } = req.body;
  if (!url) return res.status(400).json({ error: "No URL" });

  const id = crypto.randomUUID();
  res.json({ id });
});

/**
 * Progress stream (SSE)
 */
app.get("/progress/:id", (req, res) => {
  const { id } = req.params;
  const url = req.query.url;

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  // Get thumbnail + title first
  const info = spawn("yt-dlp", [
    "--dump-json",
    "--skip-download",
    url
  ]);

  let meta = "";
  info.stdout.on("data", d => meta += d.toString());

  info.on("close", () => {
    let data;
    try {
      data = JSON.parse(meta);
    } catch {
      res.write(`event: error\ndata: Metadata error\n\n`);
      return res.end();
    }

    res.write(`event: meta\ndata: ${JSON.stringify({
      title: data.title,
      thumbnail: data.thumbnail
    })}\n\n`);

    // Start download
    const output = path.join(downloadsDir, "%(title)s.%(ext)s");

    const dl = spawn("yt-dlp", [
      "-f", "bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]",
      "--merge-output-format", "mp4",
      "--progress-template", "%(progress._percent_str)s",
      "-o", output,
      url
    ]);

    dl.stdout.on("data", chunk => {
      const percent = chunk.toString().trim().replace("%", "");
      res.write(`event: progress\ndata: ${percent}\n\n`);
    });

    dl.on("close", () => {
      res.write(`event: done\ndata: complete\n\n`);
      res.end();
    });
  });
});

app.listen(PORT, () =>
  console.log(`Server running → http://localhost:${PORT}`)
);
