/**
 * db_query — a custom tool that runs read-only SQLite queries against
 * ~/.pi/notes.sqlite. The schema is bootstrapped on first call.
 *
 * Demonstrates the canonical pi.registerTool flow: TypeBox parameter
 * schema, async execute that returns { content, details }, error path
 * via { isError: true }.
 */

import { existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import Database from "better-sqlite3";
import { defineTool, type ExtensionAPI } from "@mariozechner/pi-coding-agent";
import { Type } from "@sinclair/typebox";

const DB_PATH = join(homedir(), ".pi", "notes.sqlite");

let dbHandle: Database.Database | null = null;

function getDb(): Database.Database {
	if (dbHandle) return dbHandle;
	if (!existsSync(dirname(DB_PATH))) mkdirSync(dirname(DB_PATH), { recursive: true });
	const db = new Database(DB_PATH);
	db.pragma("journal_mode = WAL");
	db.exec(`
		CREATE TABLE IF NOT EXISTS notes (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			created_at TEXT NOT NULL DEFAULT (datetime('now')),
			topic TEXT NOT NULL,
			body TEXT NOT NULL
		);
	`);
	dbHandle = db;
	return db;
}

const dbQueryTool = defineTool({
	name: "db_query",
	label: "DB Query",
	description:
		"Run a read-only SQL query against ~/.pi/notes.sqlite (table `notes(id, created_at, topic, body)`). Returns rows as JSON.",
	parameters: Type.Object({
		sql: Type.String({ description: "SQL statement. Only SELECT is allowed." }),
		params: Type.Optional(
			Type.Array(Type.Union([Type.String(), Type.Number(), Type.Null()]), {
				description: "Positional parameters bound to ? placeholders.",
			}),
		),
	}),
	async execute(_id, { sql, params }) {
		const trimmed = sql.trim();
		if (!/^select\b/i.test(trimmed)) {
			return {
				content: [{ type: "text", text: "Only SELECT statements are permitted by db_query." }],
				details: { sql: trimmed },
				isError: true,
			};
		}
		try {
			const db = getDb();
			const stmt = db.prepare(trimmed);
			const rows = stmt.all(...(params ?? []));
			const text = rows.length === 0 ? "(no rows)" : JSON.stringify(rows, null, 2);
			return {
				content: [{ type: "text", text }],
				details: { sql: trimmed, rowCount: rows.length },
			};
		} catch (err) {
			return {
				content: [{ type: "text", text: `db_query error: ${(err as Error).message}` }],
				details: { sql: trimmed },
				isError: true,
			};
		}
	},
});

export default function (pi: ExtensionAPI) {
	pi.registerTool(dbQueryTool);
}
