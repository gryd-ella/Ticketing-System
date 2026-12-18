const db = require("../config/db");

const TICKET_WITH_CONTACTS = `
    SELECT
        tickets.*,
        users.name AS requester_name,
        users.email AS requester_email,
        users.phone AS requester_phone,
        technicians.name AS technician_name,
        technicians.email AS technician_email,
        technicians.phone AS technician_phone
    FROM tickets
    JOIN users ON tickets.user_id = users.id
    LEFT JOIN users AS technicians
        ON tickets.technician_id = technicians.id
`;

function minutesBetween(start, end) {
    if (!start || !end) return null;
    const parseTimestamp = value => {
        if (value instanceof Date) return value.getTime();
        const timestamp = String(value);
        const hasTimezone = /(?:Z|[+-]\d{2}:\d{2})$/i.test(timestamp);
        return new Date(hasTimezone ? timestamp : `${timestamp.replace(" ", "T")}Z`).getTime();
    };
    return Math.round(((parseTimestamp(end) - parseTimestamp(start)) / 60000) * 100) / 100;
}

const Ticket = {
    create: ticket => db.transaction(async tx => {
        const result = await tx.run(`
            INSERT INTO tickets (
                user_id, subject, category, priority, priority_source, description
            )
            VALUES (?, ?, ?, ?, ?, ?)
            RETURNING id
        `, [
            ticket.user_id,
            ticket.subject,
            ticket.category,
            ticket.priority,
            ticket.priority_source,
            ticket.description
        ]);

        await tx.run(`
            INSERT INTO ticket_history (
                ticket_id, old_status, new_status, changed_by
            )
            VALUES (?, NULL, 'Open', ?)
        `, [result.lastInsertRowid, ticket.user_id]);

        return result;
    }),

    getAll: () => db.all(`
        ${TICKET_WITH_CONTACTS}
        ORDER BY tickets.created_at DESC
    `),

    findById: id => db.one(`
        ${TICKET_WITH_CONTACTS}
        WHERE tickets.id = ?
    `, [id]),

    getByUser: userId => db.all(`
        SELECT *
        FROM tickets
        WHERE user_id = ?
        ORDER BY created_at DESC
    `, [userId]),

    getByTechnician: technicianId => db.all(`
        ${TICKET_WITH_CONTACTS}
        WHERE tickets.technician_id = ?
        ORDER BY tickets.created_at DESC
    `, [technicianId]),

    assignTechnician: (ticketId, technicianId) => db.run(`
        UPDATE tickets
        SET technician_id = ?
        WHERE id = ?
    `, [technicianId, ticketId]),

    recordFirstResponse: id => db.run(`
        UPDATE tickets
        SET first_response_at = COALESCE(first_response_at, CURRENT_TIMESTAMP),
            status = 'In Progress'
        WHERE id = ?
    `, [id]),

    updateStatus: async (id, status, userId) => {
        const ticket = await Ticket.findById(id);
        if (!ticket) {
            throw new Error("Ticket not found.");
        }

        return db.transaction(async tx => {
            await tx.run(`
                UPDATE tickets
                SET status = ?,
                    resolved_at = CASE
                        WHEN ? = 'Resolved' THEN CURRENT_TIMESTAMP
                        ELSE NULL
                    END,
                    first_response_at = CASE
                        WHEN ? IN ('In Progress', 'Resolved')
                        THEN COALESCE(first_response_at, CURRENT_TIMESTAMP)
                        ELSE first_response_at
                    END
                WHERE id = ?
            `, [status, status, status, id]);

            await tx.run(`
                INSERT INTO ticket_history (
                    ticket_id, old_status, new_status, changed_by
                )
                VALUES (?, ?, ?, ?)
            `, [id, ticket.status, status, userId]);
        });
    },

    getHistory: ticketId => db.all(`
        SELECT
            ticket_history.*,
            users.name AS changed_by_name
        FROM ticket_history
        JOIN users ON ticket_history.changed_by = users.id
        WHERE ticket_id = ?
        ORDER BY changed_at ASC
    `, [ticketId]),

    addEmailMessage: (ticketId, senderId, recipientEmail, subject, message) => db.run(`
        INSERT INTO ticket_messages (
            ticket_id, sender_id, recipient_email, subject, message
        )
        VALUES (?, ?, ?, ?, ?)
    `, [ticketId, senderId, recipientEmail, subject, message]),

    getEmailMessages: ticketId => db.all(`
        SELECT
            ticket_messages.*,
            users.name AS sender_name
        FROM ticket_messages
        JOIN users ON ticket_messages.sender_id = users.id
        WHERE ticket_id = ?
        ORDER BY ticket_messages.created_at DESC
    `, [ticketId]),

    addConversationMessage: (ticketId, senderId, senderRole, message) => db.transaction(async tx => {
        const ticket = await tx.one(`
            SELECT status FROM tickets WHERE id = ?
        `, [ticketId]);

        if (!ticket) {
            throw new Error("Ticket not found.");
        }

        const result = await tx.run(`
            INSERT INTO ticket_conversation_messages (
                ticket_id, sender_id, sender_role, message
            )
            VALUES (?, ?, ?, ?)
            RETURNING id
        `, [ticketId, senderId, senderRole, message]);

        if (senderRole === "technician" || senderRole === "admin") {
            await tx.run(`
                UPDATE tickets
                SET first_response_at = COALESCE(first_response_at, CURRENT_TIMESTAMP),
                    status = CASE
                        WHEN status = 'Open' THEN 'In Progress'
                        ELSE status
                    END
                WHERE id = ?
            `, [ticketId]);

            if (ticket.status === "Open") {
                await tx.run(`
                    INSERT INTO ticket_history (
                        ticket_id, old_status, new_status, changed_by
                    )
                    VALUES (?, 'Open', 'In Progress', ?)
                `, [ticketId, senderId]);
            }
        }

        return result;
    }),

    getConversationMessages: ticketId => db.all(`
        SELECT *
        FROM (
            SELECT
                ticket_notes.id,
                ticket_notes.ticket_id,
                ticket_notes.technician_id AS sender_id,
                users.name AS sender_name,
                'technician' AS sender_role,
                ticket_notes.note AS message,
                ticket_notes.created_at,
                0 AS is_legacy
            FROM ticket_notes
            JOIN users ON ticket_notes.technician_id = users.id
            WHERE ticket_notes.ticket_id = ?

            UNION ALL

            SELECT
                ticket_conversation_messages.id,
                ticket_conversation_messages.ticket_id,
                ticket_conversation_messages.sender_id,
                users.name AS sender_name,
                ticket_conversation_messages.sender_role,
                ticket_conversation_messages.message,
                ticket_conversation_messages.created_at,
                1 AS is_legacy
            FROM ticket_conversation_messages
            JOIN users ON ticket_conversation_messages.sender_id = users.id
            WHERE ticket_conversation_messages.ticket_id = ?
        ) AS conversation
        ORDER BY conversation.created_at ASC, conversation.is_legacy ASC, conversation.id ASC
    `, [ticketId, ticketId]),

    addNote: (ticketId, technicianId, note) => db.transaction(async tx => {
        const ticket = await tx.one(`
            SELECT status FROM tickets WHERE id = ?
        `, [ticketId]);

        if (!ticket) {
            throw new Error("Ticket not found.");
        }

        await tx.run(`
            INSERT INTO ticket_notes (ticket_id, technician_id, note)
            VALUES (?, ?, ?)
        `, [ticketId, technicianId, note]);

        await tx.run(`
            UPDATE tickets
            SET first_response_at = COALESCE(first_response_at, CURRENT_TIMESTAMP),
                status = CASE
                    WHEN status = 'Open' THEN 'In Progress'
                    ELSE status
                END
            WHERE id = ?
        `, [ticketId]);

        if (ticket.status === "Open") {
            await tx.run(`
                INSERT INTO ticket_history (
                    ticket_id, old_status, new_status, changed_by
                )
                VALUES (?, 'Open', 'In Progress', ?)
            `, [ticketId, technicianId]);
        }
    }),

    getNotes: ticketId => db.all(`
        SELECT
            ticket_notes.*,
            users.name AS technician_name
        FROM ticket_notes
        JOIN users ON ticket_notes.technician_id = users.id
        WHERE ticket_notes.ticket_id = ?
        ORDER BY ticket_notes.created_at DESC
    `, [ticketId]),

    getResponseTime: async id => {
        const ticket = await db.one(`
            SELECT
                id, subject, status, created_at, first_response_at, resolved_at
            FROM tickets
            WHERE id = ?
        `, [id]);

        if (!ticket) return undefined;
        return {
            ...ticket,
            response_time_minutes: minutesBetween(ticket.created_at, ticket.first_response_at),
            resolution_time_minutes: minutesBetween(ticket.created_at, ticket.resolved_at)
        };
    },

    getOverdue: () => db.all(`
        SELECT *
        FROM tickets
        WHERE status != 'Resolved'
        AND created_at < ${db.dialect === "postgres"
            ? "CURRENT_TIMESTAMP - INTERVAL '24 hours'"
            : "datetime('now', '-24 hours')"}
        ORDER BY created_at ASC
    `)
};

module.exports = Ticket;
