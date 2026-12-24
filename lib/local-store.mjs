import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";

/**
 * Isolated filesystem adapter for local development, automated testing,
 * and preview environments without a dedicated isolated Blob store.
 *
 * Production uses @vercel/blob exclusively. This module never touches
 * Vercel Blob or production credentials.
 */
function dataRoot() {
  return process.env.LAKSHYA_DATA_DIR
    ? path.resolve(process.env.LAKSHYA_DATA_DIR)
    : path.resolve(process.cwd(), ".lakshya-local");
}

function safePath(pathname) {
  const clean = String(pathname || "").replace(/^\/+/, "");
  if (!clean || clean.includes("..") || clean.includes("\0")) {
    throw new Error("Invalid storage path");
  }
  return path.join(dataRoot(), clean);
}

function atomicWrite(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2)}.tmp`;
  fs.writeFileSync(tmp, content, "utf8");
  fs.renameSync(tmp, filePath);
}

function readJson(filePath) {
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, "utf8");
  return JSON.parse(raw);
}

function walkFiles(dir, rootDir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, rootDir, out);
    } else if (entry.isFile() && !entry.name.endsWith(".tmp")) {
      out.push(path.relative(rootDir, full).split(path.sep).join("/"));
    }
  }
  return out;
}

export function localTableRead(tablePath) {
  const full = safePath(tablePath);
  if (!fs.existsSync(full)) return { exists: false, rows: [], etag: "" };
  const raw = fs.readFileSync(full, "utf8");
  const rows = JSON.parse(raw);
  const etag = createHash("sha256").update(raw).digest("hex");
  return { exists: true, rows: Array.isArray(rows) ? rows : [], etag };
}

/**
 * @param {string} tablePath
 * @param {any[]} rows
 * @param {string | null} [expectedEtag]
 */
export function localTableWrite(tablePath, rows, expectedEtag = null) {
  const full = safePath(tablePath);
  if (fs.existsSync(full)) {
    const current = localTableRead(tablePath);
    if (expectedEtag !== null && current.etag !== expectedEtag) {
      throw new Error("Precondition etag conflict");
    }
  }
  atomicWrite(full, JSON.stringify(rows));
}

export const localIO = {
  async list(prefix) {
    const root = dataRoot();
    const all = walkFiles(path.join(root, prefix), root);
    return all.filter((p) => p.startsWith(prefix)).sort();
  },
  async read(pathname) {
    return readJson(safePath(pathname));
  },
  async create(pathname, data) {
    const full = safePath(pathname);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    // Exclusive create mirrors Blob allowOverwrite: false.
    let fd;
    try {
      fd = fs.openSync(full, "wx");
      fs.writeFileSync(fd, JSON.stringify(data), "utf8");
    } catch (err) {
      if (err && err.code === "EEXIST") {
        throw new Error("Blob already exists conflict");
      }
      throw err;
    } finally {
      if (fd !== undefined) fs.closeSync(fd);
    }
  },
  async remove(paths) {
    for (const p of paths) {
      try {
        const full = safePath(p);
        if (fs.existsSync(full)) {
          const st = fs.statSync(full);
          if (Date.now() - st.mtimeMs > 86400000) fs.unlinkSync(full);
        }
      } catch {
        // Ignore pruning failures.
      }
    }
  },
};

export function storageMode() {
  if (process.env.LAKSHYA_STORAGE_MODE === "local") return "local";
  const isPreview = process.env.VERCEL_ENV === "preview";
  const allowPreviewBlob = process.env.LAKSHYA_ALLOW_PREVIEW_BLOB === "true";
  const hasBlob = Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
  if (isPreview && !allowPreviewBlob) {
    // Hard safety guard: preview deployments must NEVER touch production Blob.
    return "local";
  }
  if (process.env.LAKSHYA_STORAGE_MODE === "blob" && hasBlob) return "blob";
  if (hasBlob) return "blob";
  return "local";
}

export function isSandboxMode() {
  return storageMode() === "local";
}

export function demoSeedEnabled() {
  return isSandboxMode() && process.env.LAKSHYA_SEED_DEMO === "true";
}
