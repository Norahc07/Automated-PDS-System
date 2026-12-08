import fs from "fs";
import path from "path";
import type { Database } from "@/lib/types";

const file = path.join(process.cwd(), "data", "db.json");

function emptyDb(): Database {
  return { clients: [], records: [], tickets: [], counters: { S: 0, A: 0, U: 0 } };
}

function normalize(parsed: Partial<Database>): Database {
  return {
    clients: Array.isArray(parsed.clients) ? parsed.clients : [],
    records: Array.isArray(parsed.records) ? parsed.records : [],
    tickets: Array.isArray(parsed.tickets) ? parsed.tickets : [],
    counters: {
      S: parsed.counters?.S || 0,
      A: parsed.counters?.A || 0,
      U: parsed.counters?.U || 0,
    },
  };
}

function readFile(): Database {
  const raw = fs.readFileSync(file, "utf8");
  return normalize(JSON.parse(raw) as Partial<Database>);
}

function load(): Database {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (!fs.existsSync(file)) {
    const initial = emptyDb();
    save(initial);
    return initial;
  }
  try {
    return readFile();
  } catch {
    return readFile();
  }
}

function save(db: Database) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db));
  fs.renameSync(tmp, file);
}

let chain: Promise<unknown> = Promise.resolve();

export function mutate<T>(fn: (db: Database) => T): Promise<T> {
  const run = chain.then(() => {
    const draft = structuredClone(load());
    const result = fn(draft);
    save(draft);
    return result;
  });
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export function read<T>(fn: (db: Database) => T): Promise<T> {
  const run = chain.then(() => fn(structuredClone(load())));
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}
