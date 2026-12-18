const fs = require("fs");
const path = require("path");

const usePostgres = Boolean(process.env.DATABASE_URL);
let sqlite;
let pool;
let ready = Promise.resolve();
let sqliteQueue = Promise.resolve();

if (usePostgres) {
    const { Pool } = require("pg");
    pool = new Pool({
        connectionString: process.env.DATABASE_URL,
        max: 5,
        connectionTimeoutMillis: 10000,
        idleTimeoutMillis: 30000
    });
    ready = initializePostgres();
} else {
    if (process.env.NODE_ENV === "production") {
        throw new Error("DATABASE_URL must be set in production to prevent data loss.");
    }

    const Database = require("better-sqlite3");
    const dbPath = path.resolve(
        process.env.DATABASE_PATH || path.join(__dirname, "../database/helpdesk.db")
    );
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    sqlite = new Database(dbPath);
    sqlite.pragma("foreign_keys = ON");
    initializeSqlite();
}

function initializeSqlite() {
    sqlite.exec(`
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            phone TEXT,
            password TEXT NOT NULL,
            role TEXT NOT NULL CHECK(role IN ('staff', 'technician', 'admin')),
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS tickets (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            technician_id INTEGER,
            subject TEXT NOT NULL,
            category TEXT NOT NULL,
            priority TEXT NOT NULL CHECK(priority IN ('Low', 'Medium', 'High', 'Urgent')),
            priority_source TEXT NOT NULL DEFAULT 'Manual'
                CHECK(priority_source IN ('Automatic', 'Manual')),
            description TEXT NOT NULL,
            status TEXT DEFAULT 'Open',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            first_response_at DATETIME,
            resolved_at DATETIME,
            FOREIGN KEY (user_id) REFERENCES users(id),
            FOREIGN KEY (technician_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS ticket_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ticket_id INTEGER NOT NULL,
            old_status TEXT,
            new_status TEXT NOT NULL,
            changed_by INTEGER NOT NULL,
            changed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (ticket_id) REFERENCES tickets(id),
            FOREIGN KEY (changed_by) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS ticket_notes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ticket_id INTEGER NOT NULL,
            technician_id INTEGER NOT NULL,
            note TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (ticket_id) REFERENCES tickets(id),
            FOREIGN KEY (technician_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS ticket_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ticket_id INTEGER NOT NULL,
            sender_id INTEGER NOT NULL,
            recipient_email TEXT NOT NULL,
            subject TEXT NOT NULL,
            message TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (ticket_id) REFERENCES tickets(id),
            FOREIGN KEY (sender_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS ticket_conversation_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ticket_id INTEGER NOT NULL,
            sender_id INTEGER NOT NULL,
            sender_role TEXT NOT NULL CHECK(sender_role IN ('staff', 'technician', 'admin')),
            message TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (ticket_id) REFERENCES tickets(id),
            FOREIGN KEY (sender_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS technician_shifts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            technician_id INTEGER NOT NULL,
            shift_type TEXT NOT NULL CHECK(shift_type IN ('weekly', 'one_off')),
            day_of_week INTEGER,
            shift_date TEXT,
            start_time TEXT NOT NULL,
            end_time TEXT NOT NULL,
            created_by INTEGER NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            CHECK (
                (shift_type = 'weekly' AND day_of_week IS NOT NULL
                    AND day_of_week BETWEEN 0 AND 6 AND shift_date IS NULL)
                OR (shift_type = 'one_off' AND day_of_week IS NULL AND shift_date IS NOT NULL)
            ),
            FOREIGN KEY (technician_id) REFERENCES users(id),
            FOREIGN KEY (created_by) REFERENCES users(id)
        );
    `);

    addSqliteColumnIfMissing("users", "phone", "TEXT");
    addSqliteColumnIfMissing(
        "tickets",
        "priority_source",
        "TEXT NOT NULL DEFAULT 'Manual' CHECK(priority_source IN ('Automatic', 'Manual'))"
    );
    console.log("SQLite database connected successfully!");
}

async function initializePostgres() {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            phone TEXT,
            password TEXT NOT NULL,
            role TEXT NOT NULL CHECK(role IN ('staff', 'technician', 'admin')),
            created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS tickets (
            id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id),
            technician_id INTEGER REFERENCES users(id),
            subject TEXT NOT NULL,
            category TEXT NOT NULL,
            priority TEXT NOT NULL CHECK(priority IN ('Low', 'Medium', 'High', 'Urgent')),
            priority_source TEXT NOT NULL DEFAULT 'Manual'
                CHECK(priority_source IN ('Automatic', 'Manual')),
            description TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'Open',
            created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
            first_response_at TIMESTAMPTZ,
            resolved_at TIMESTAMPTZ
        );

        CREATE TABLE IF NOT EXISTS ticket_history (
            id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
            ticket_id INTEGER NOT NULL REFERENCES tickets(id),
            old_status TEXT,
            new_status TEXT NOT NULL,
            changed_by INTEGER NOT NULL REFERENCES users(id),
            changed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS ticket_notes (
            id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
            ticket_id INTEGER NOT NULL REFERENCES tickets(id),
            technician_id INTEGER NOT NULL REFERENCES users(id),
            note TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS ticket_messages (
            id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
            ticket_id INTEGER NOT NULL REFERENCES tickets(id),
            sender_id INTEGER NOT NULL REFERENCES users(id),
            recipient_email TEXT NOT NULL,
            subject TEXT NOT NULL,
            message TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS ticket_conversation_messages (
            id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
            ticket_id INTEGER NOT NULL REFERENCES tickets(id),
            sender_id INTEGER NOT NULL REFERENCES users(id),
            sender_role TEXT NOT NULL CHECK(sender_role IN ('staff', 'technician', 'admin')),
            message TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS technician_shifts (
            id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
            technician_id INTEGER NOT NULL REFERENCES users(id),
            shift_type TEXT NOT NULL CHECK(shift_type IN ('weekly', 'one_off')),
            day_of_week INTEGER,
            shift_date DATE,
            start_time TEXT NOT NULL,
            end_time TEXT NOT NULL,
            created_by INTEGER NOT NULL REFERENCES users(id),
            created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CHECK (
                (shift_type = 'weekly' AND day_of_week IS NOT NULL
                    AND day_of_week BETWEEN 0 AND 6 AND shift_date IS NULL)
                OR (shift_type = 'one_off' AND day_of_week IS NULL AND shift_date IS NOT NULL)
            )
        );

        ALTER TABLE users ADD COLUMN IF NOT EXISTS phone TEXT;
        ALTER TABLE tickets ADD COLUMN IF NOT EXISTS priority_source TEXT NOT NULL
            DEFAULT 'Manual' CHECK(priority_source IN ('Automatic', 'Manual'));
    `);
    await pool.query("SELECT 1");
    console.log("PostgreSQL database connected successfully!");
}

function addSqliteColumnIfMissing(table, column, definition) {
    const columns = sqlite.prepare(`PRAGMA table_info(${table})`).all();
    if (!columns.some(existing => existing.name === column)) {
        sqlite.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
}

function replacePlaceholders(sql) {
    let parameterIndex = 0;
    return sql.replace(/\?/g, () => `$${++parameterIndex}`);
}

function createQueryApi(executor, lockSqlite) {
    const executeSqlite = async callback => {
        await ready;
        if (!lockSqlite) return callback();
        return withSqliteLock(callback);
    };

    const executePostgres = async (sql, params) => {
        await ready;
        return executor.query(replacePlaceholders(sql), params);
    };

    return {
        all: async (sql, params = []) => {
            if (usePostgres) {
                const result = await executePostgres(sql, params);
                return result.rows;
            }
            return executeSqlite(() => sqlite.prepare(sql).all(...params));
        },
        one: async (sql, params = []) => {
            if (usePostgres) {
                const result = await executePostgres(sql, params);
                return result.rows[0];
            }
            return executeSqlite(() => sqlite.prepare(sql).get(...params));
        },
        run: async (sql, params = []) => {
            if (usePostgres) {
                const result = await executePostgres(sql, params);
                return {
                    changes: result.rowCount,
                    lastInsertRowid: result.rows[0]?.id,
                    row: result.rows[0]
                };
            }

            return executeSqlite(() => {
                const statement = sqlite.prepare(sql);
                if (/\bRETURNING\b/i.test(sql)) {
                    const row = statement.get(...params);
                    return {
                        changes: row ? 1 : 0,
                        lastInsertRowid: row?.id,
                        row
                    };
                }
                const result = statement.run(...params);
                return {
                    changes: result.changes,
                    lastInsertRowid: result.lastInsertRowid
                };
            });
        }
    };
}

async function withSqliteLock(callback) {
    let release;
    const previous = sqliteQueue;
    sqliteQueue = new Promise(resolve => {
        release = resolve;
    });
    await previous;
    try {
        return await callback();
    } finally {
        release();
    }
}

const queryApi = createQueryApi(usePostgres ? pool : null, true);

async function transaction(callback) {
    await ready;
    if (usePostgres) {
        const client = await pool.connect();
        try {
            await client.query("BEGIN");
            const result = await callback(createQueryApi(client, false));
            await client.query("COMMIT");
            return result;
        } catch (error) {
            await client.query("ROLLBACK");
            throw error;
        } finally {
            client.release();
        }
    }

    return withSqliteLock(async () => {
        sqlite.exec("BEGIN IMMEDIATE");
        try {
            const result = await callback(createQueryApi(null, false));
            sqlite.exec("COMMIT");
            return result;
        } catch (error) {
            sqlite.exec("ROLLBACK");
            throw error;
        }
    });
}

async function close() {
    if (usePostgres) {
        try {
            await ready;
        } finally {
            await pool.end();
        }
    } else {
        await ready;
        sqlite.close();
    }
}

module.exports = {
    ...queryApi,
    close,
    dialect: usePostgres ? "postgres" : "sqlite",
    ready,
    transaction
};
