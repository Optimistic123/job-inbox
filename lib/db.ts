import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
const cache = globalThis as unknown as {
  dbPool?: pg.Pool;
  dbLocal?: Promise<PGlite>;
  dbSchemaReady?: boolean;
  dbSchemaPromise?: Promise<void>;
};

export function resetSchemaCache(): void {
  cache.dbSchemaReady = false;
  cache.dbSchemaPromise = undefined;
}

export function isUndefinedTable(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = "code" in error ? String(error.code) : "";
  const message = "message" in error ? String(error.message) : String(error);
  return code === "42P01" || /relation .* does not exist/i.test(message);
}

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (databaseUrl !== "") {
    cache.dbPool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    await ensureSchema();
    try {
      return (await cache.dbPool.query(text, params)).rows as T[];
    } catch (error) {
      if (!isUndefinedTable(error)) throw error;
      resetSchemaCache();
      await ensureSchema();
      return (await cache.dbPool.query(text, params)).rows as T[];
    }
  }
  cache.dbLocal ??= startLocal().catch((error: unknown) => {
    cache.dbLocal = undefined;
    throw error;
  });
  const local = await cache.dbLocal;
  await ensureLocalSchema(local);
  try {
    return (await local.query<T>(text, params)).rows;
  } catch (error) {
    if (!isUndefinedTable(error)) throw error;
    resetSchemaCache();
    await ensureLocalSchema(local);
    return (await local.query<T>(text, params)).rows;
  }
}

async function ensureSchema(): Promise<void> {
  if (cache.dbSchemaReady) return;
  cache.dbSchemaPromise ??= applyPostgresMigrations()
    .then(() => {
      cache.dbSchemaReady = true;
    })
    .catch((error: unknown) => {
      cache.dbSchemaPromise = undefined;
      throw error;
    });
  await cache.dbSchemaPromise;
}

async function applyPostgresMigrations(): Promise<void> {
  const files = await migrationFiles();
  if (files.length === 0) return;
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL_UNPOOLED?.trim() || databaseUrl,
  });
  await client.connect();
  try {
    await client.query("set lock_timeout = '60s'");
    await client.query("select pg_advisory_lock(7272741)");
    await client.query(
      "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
    );
    const done = new Set(
      (await client.query<{ name: string }>("select name from schema_migrations")).rows.map((row) => row.name),
    );
    for (const file of files.filter((name) => !done.has(name))) {
      const migration = await readFile(`migrations/${file}`, "utf8");
      await client.query("begin");
      try {
        await client.query(migration);
        await client.query("insert into schema_migrations (name) values ($1)", [file]);
        await client.query("commit");
      } catch (error) {
        await client.query("rollback");
        throw error;
      }
    }
  } finally {
    await client.end();
  }
}

async function migrationFiles(): Promise<string[]> {
  return (await readdir("migrations").catch(() => [])).filter((file) => file.endsWith(".sql")).sort();
}

async function ensureLocalSchema(db: PGlite): Promise<void> {
  if (cache.dbSchemaReady) return;
  cache.dbSchemaPromise ??= applyLocalMigrations(db)
    .then(() => {
      cache.dbSchemaReady = true;
    })
    .catch((error: unknown) => {
      cache.dbSchemaPromise = undefined;
      throw error;
    });
  await cache.dbSchemaPromise;
}

async function applyLocalMigrations(db: PGlite): Promise<void> {
  await db.exec("create table if not exists schema_migrations (name text primary key)");
  const done = new Set(
    (await db.query<{ name: string }>("select name from schema_migrations")).rows.map((row) => row.name),
  );
  const files = await migrationFiles();
  for (const file of files.filter((name) => !done.has(name))) {
    const migration = await readFile(`migrations/${file}`, "utf8");
    await db.transaction(async (tx) => {
      await tx.exec(migration);
      await tx.query("insert into schema_migrations (name) values ($1)", [file]);
    });
  }
}

async function startLocal(): Promise<PGlite> {
  const db = new PGlite(process.env.NODE_ENV === "production" ? undefined : ".pglite");
  try {
    await applyLocalMigrations(db);
    cache.dbSchemaReady = true;
    return db;
  } catch (error) {
    await db.close().catch(() => undefined);
    throw error;
  }
}
