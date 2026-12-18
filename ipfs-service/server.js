import express from "express";
import cors from "cors";
import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { createHelia } from "helia";
import { unixfs } from "@helia/unixfs";
import { FsBlockstore } from "blockstore-fs";
import { FsDatastore } from "datastore-fs";
import { CID } from "multiformats/cid";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "ipfs-data");
const BLOCKS_DIR = path.join(DATA_DIR, "blocks");
const DATASTORE_DIR = path.join(DATA_DIR, "datastore");
const META_FILE = path.join(DATA_DIR, "pins.json");

fs.mkdirSync(BLOCKS_DIR, { recursive: true });
fs.mkdirSync(DATASTORE_DIR, { recursive: true });

function loadPins() {
  if (!fs.existsSync(META_FILE)) return {};
  try {
    return JSON.parse(fs.readFileSync(META_FILE, "utf8"));
  } catch {
    return {};
  }
}

function savePins(pins) {
  fs.writeFileSync(META_FILE, JSON.stringify(pins, null, 2));
}

const blockstore = new FsBlockstore(BLOCKS_DIR);
const datastore = new FsDatastore(DATASTORE_DIR);

// Start a local Helia IPFS node with persistent UnixFS blockstore
const helia = await createHelia({
  blockstore,
  datastore,
  start: false,
});
const fsUnix = unixfs(helia);

const app = express();
app.use(cors());
app.use(express.json());

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

app.get("/health", async (_req, res) => {
  const pins = loadPins();
  let peerId = "local-unixfs-blockstore";
  try {
    peerId = helia.libp2p?.peerId?.toString?.() || peerId;
  } catch {
    // start: false keeps libp2p offline while local UnixFS blockstore remains active
  }
  res.json({
    status: "ok",
    engine: "helia-unixfs-local",
    peerId,
    pinnedCount: Object.keys(pins).length,
    storagePath: DATA_DIR,
  });
});

app.post("/add", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const bytes = new Uint8Array(req.file.buffer);
    const cid = await fsUnix.addBytes(bytes);
    const cidStr = cid.toString();

    const pins = loadPins();
    pins[cidStr] = {
      cid: cidStr,
      filename: req.file.originalname,
      contentType: req.file.mimetype || "application/octet-stream",
      size: req.file.size,
      addedAt: new Date().toISOString(),
    };
    savePins(pins);

    res.json({
      cid: cidStr,
      filename: req.file.originalname,
      contentType: req.file.mimetype || "application/octet-stream",
      size: req.file.size,
      engine: "helia-unixfs-local",
      gatewayPath: `/cat/${cidStr}`,
    });
  } catch (err) {
    console.error("IPFS /add error:", err);
    res.status(500).json({ error: err.message || "Failed to add file to IPFS" });
  }
});

app.get("/cat/:cid", async (req, res) => {
  try {
    const cidStr = req.params.cid;
    const cid = CID.parse(cidStr);
    const chunks = [];
    for await (const chunk of fsUnix.cat(cid)) {
      chunks.push(chunk);
    }
    const buffer = Buffer.concat(chunks);
    const pins = loadPins();
    const meta = pins[cidStr];

    if (meta?.contentType) {
      res.setHeader("Content-Type", meta.contentType);
    } else {
      res.setHeader("Content-Type", "application/octet-stream");
    }
    if (meta?.filename) {
      res.setHeader("Content-Disposition", `inline; filename="${meta.filename}"`);
    }
    res.send(buffer);
  } catch (err) {
    console.error("IPFS /cat error:", err);
    res.status(404).json({ error: `CID not found or invalid: ${err.message}` });
  }
});

app.get("/stat/:cid", async (req, res) => {
  try {
    const cidStr = req.params.cid;
    const cid = CID.parse(cidStr);
    const stat = await fsUnix.stat(cid);
    const pins = loadPins();
    res.json({
      cid: cidStr,
      type: stat.type,
      fileSize: Number(stat.fileSize ?? 0),
      dagSize: Number(stat.dagSize ?? 0),
      metadata: pins[cidStr] || null,
    });
  } catch (err) {
    res.status(404).json({ error: `CID stat failed: ${err.message}` });
  }
});

const PORT = process.env.IPFS_PORT || 5005;
app.listen(PORT, "127.0.0.1", () => {
  console.log(`FinChain Forge IPFS (Helia UnixFS) service running on http://127.0.0.1:${PORT}`);
});
