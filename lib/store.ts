import fs from "fs";
import os from "os";
import path from "path";
import { HttpError } from "@/lib/http";
import type { Database } from "@/lib/types";

const cacheKey = "db";
const cacheTtlSeconds = 60 * 60 * 24 * 365;

let resolvedFile = "";

function emptyDb(): Database {
  return { clients: [], records: [], tickets: [], counters: { S: 0, A: 0, U: 0 } };
}

function normalize(parsed: Partial<Database> | null | undefined): Database {
  return {
    clients: Array.isArray(parsed?.clients) ? parsed.clients : [],
    records: Array.isArray(parsed?.records) ? parsed.records : [],
    tickets: Array.isArray(parsed?.tickets) ? parsed.tickets : [],
    counters: {
      S: parsed?.counters?.S || 0,
      A: parsed?.counters?.A || 0,
      U: parsed?.counters?.U || 0,
    },
  };
}

function candidateFiles() {
  return [
    process.env.PDS_DATA_DIR ? path.join(process.env.PDS_DATA_DIR, "db.json") : "",
    path.join(process.cwd(), "data", "db.json"),
    path.join(os.tmpdir(), "pds-system", "db.json"),
  ].filter(Boolean);
}

function writableFile() {
  if (resolvedFile) return resolvedFile;
  for (const candidate of candidateFiles()) {
    const probe = path.join(path.dirname(candidate), ".write-probe");
    try {
      fs.mkdirSync(path.dirname(candidate), { recursive: true });
      fs.writeFileSync(probe, "ok");
      fs.unlinkSync(probe);
      resolvedFile = candidate;
      return candidate;
    } catch {
      try {
        fs.unlinkSync(probe);
      } catch {
        // The probe never landed.
      }
    }
  }
  throw new HttpError(500, "The counter cannot save records on this server.");
}

function readDisk(): Database | null {
  for (const candidate of candidateFiles()) {
    try {
      if (!fs.existsSync(candidate)) continue;
      return normalize(JSON.parse(fs.readFileSync(candidate, "utf8")) as Partial<Database>);
    } catch {
      // Try the next location. A locked or partial file must not hide a readable copy.
    }
  }
  return null;
}

function writeDisk(db: Database) {
  const file = writableFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db));
  fs.renameSync(tmp, file);
}

function unwrapShared(value: unknown): Database | null {
  if (!value || typeof value !== "object") return null;
  const wrapped = value as { db?: Partial<Database> };
  if (wrapped.db && typeof wrapped.db === "object") return normalize(wrapped.db);
  return normalize(value as Partial<Database>);
}

async function sharedCache() {
  const { getCache } = await import("@vercel/functions");
  return getCache({ namespace: "automated-pds-system" });
}

async function readShared(): Promise<Database | null> {
  if (!process.env.VERCEL) return null;
  try {
    return unwrapShared(await (await sharedCache()).get(cacheKey));
  } catch (error) {
    console.error(error);
    return null;
  }
}

async function writeShared(db: Database) {
  if (JSON.stringify(db).length > 1_800_000) {
    throw new HttpError(500, "The hosted counter has reached the storage limit for saved PDS records.");
  }
  const cache = await sharedCache();
  const revision = crypto.randomUUID();
  await cache.set(cacheKey, { revision, db }, { ttl: cacheTtlSeconds, name: "pds-db" });
  const stored = (await cache.get(cacheKey)) as { revision?: string } | null;
  if (!stored || stored.revision !== revision) {
    throw new HttpError(500, "The hosted counter could not keep this PDS. Try the import again.");
  }
}

async function load(): Promise<Database> {
  if (process.env.VERCEL) {
    const shared = await readShared();
    if (shared) return shared;
  }
  return readDisk() || emptyDb();
}

async function save(db: Database) {
  let diskError: unknown = null;
  try {
    writeDisk(db);
  } catch (error) {
    diskError = error;
  }
  if (process.env.VERCEL) {
    try {
      await writeShared(db);
      return;
    } catch (error) {
      if (diskError) console.error(diskError);
      throw error;
    }
  }
  if (diskError) throw diskError;
}

let chain: Promise<unknown> = Promise.resolve();

export function mutate<T>(fn: (db: Database) => T): Promise<T> {
  const run = chain.then(async () => {
    const draft = structuredClone(await load());
    const result = fn(draft);
    await save(draft);
    return result;
  });
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export function read<T>(fn: (db: Database) => T): Promise<T> {
  const run = chain.then(async () => fn(structuredClone(await load())));
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}
