require("dotenv").config();

const fs = require("fs");
const path = require("path");
const Database = require("better-sqlite3");
const db = require("../config/db");

const sourcePath = path.resolve(
    process.env.SQLITE_DATABASE_PATH || path.join(__dirname, "../database/helpdesk.db")
);
const tables = [
    "users",
    "tickets",
    "ticket_history",
    "ticket_notes",
    "ticket_messages",
    "technician_shifts"
];
const tableColumns = {
    users: ["id", "name", "email", "phone", "password", "role", "created_at"],
    tickets: [
        "id", "user_id", "technician_id", "subject", "category", "priority",
        "priority_source", "description", "status", "created_at",
        "first_response_at", "resolved_at"
    ],
    ticket_history: [
        "id", "ticket_id", "old_status", "new_status", "changed_by", "changed_at"
    ],
    ticket_notes: ["id", "ticket_id", "technician_id", "note", "created_at"],
    ticket_messages: [
        "id", "ticket_id", "sender_id", "recipient_email", "subject", "message", "created_at"
    ],
    technician_shifts: [
        "id", "technician_id", "shift_type", "day_of_week", "shift_date",
        "start_time", "end_time", "created_by", "created_at"
    ]
};

async function migrate() {
    if (db.dialect !== "postgres") {
        throw new Error("Set DATABASE_URL to the destination PostgreSQL database.");
    }
    if (!fs.existsSync(sourcePath)) {
        throw new Error(`SQLite source database does not exist: ${sourcePath}`);
    }

    await db.ready;
    const source = new Database(sourcePath, { readonly: true, fileMustExist: true });

    try {
        const sourceTables = new Set(source.prepare(`
            SELECT name FROM sqlite_master WHERE type = 'table'
        `).all().map(row => row.name));

        for (const table of tables) {
            const count = await db.one(`SELECT COUNT(*) AS count FROM ${table}`);
            if (Number(count.count) !== 0) {
                throw new Error(`Destination table "${table}" is not empty; migration stopped without importing.`);
            }
        }

        const counts = {};
        await db.transaction(async tx => {
            for (const table of tables) {
                if (!sourceTables.has(table)) {
                    counts[table] = 0;
                    continue;
                }

                const rows = source.prepare(`SELECT * FROM ${table}`).all();
                counts[table] = rows.length;
                for (const row of rows) {
                    const columns = tableColumns[table].filter(column =>
                        Object.prototype.hasOwnProperty.call(row, column)
                    );
                    const placeholders = columns.map(() => "?").join(", ");
                    await tx.run(
                        `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${placeholders})`,
                        columns.map(column => row[column])
                    );
                }
            }

            for (const table of tables) {
                await tx.run(`
                    SELECT setval(
                        pg_get_serial_sequence('${table}', 'id'),
                        COALESCE(MAX(id), 1),
                        MAX(id) IS NOT NULL
                    )
                    FROM ${table}
                `);
            }
        });

        console.log("SQLite data imported into PostgreSQL:", counts);
    } finally {
        source.close();
    }
}

migrate()
    .catch(error => {
        console.error("SQLite to PostgreSQL migration failed:", error.message);
        process.exitCode = 1;
    })
    .finally(async () => {
        try {
            await db.close();
        } catch (error) {
            console.error("Database shutdown failed:", error.message);
            process.exitCode = 1;
        }
    });
