const db = require("../config/db");

const Ticket = {

    // Submit new ticket
    create: (ticket) => {
        const result = db.prepare(`
            INSERT INTO tickets (
                user_id,
                subject,
                category,
                priority,
                description
            )
            VALUES (?, ?, ?, ?, ?)
        `).run(
            ticket.user_id,
            ticket.subject,
            ticket.category,
            ticket.priority,
            ticket.description
        );

        // Record initial status
        db.prepare(`
            INSERT INTO ticket_history (
                ticket_id,
                old_status,
                new_status,
                changed_by
            )
            VALUES (?, NULL, 'Open', ?)
        `).run(result.lastInsertRowid, ticket.user_id);

        return result;
    },

    // Get all tickets
    getAll: () => {
        return db.prepare(`
            SELECT
                tickets.*,
                users.name AS requester_name,
                technicians.name AS technician_name
            FROM tickets
            JOIN users ON tickets.user_id = users.id
            LEFT JOIN users AS technicians
                ON tickets.technician_id = technicians.id
            ORDER BY tickets.created_at DESC
        `).all();
    },

    // Get ticket by ID
    findById: (id) => {
        return db.prepare(`
            SELECT
                tickets.*,
                users.name AS requester_name,
                technicians.name AS technician_name
            FROM tickets
            JOIN users ON tickets.user_id = users.id
            LEFT JOIN users AS technicians
                ON tickets.technician_id = technicians.id
            WHERE tickets.id = ?
        `).get(id);
    },

    // Get tickets submitted by a user
    getByUser: (userId) => {
        return db.prepare(`
            SELECT *
            FROM tickets
            WHERE user_id = ?
            ORDER BY created_at DESC
            
        `).all(userId);
    },
       getByTechnician: (technicianId) => {
    return db.prepare(`
        SELECT
            tickets.*,
            users.name AS requester_name,
            technicians.name AS technician_name
        FROM tickets
        JOIN users ON tickets.user_id = users.id
        LEFT JOIN users AS technicians
            ON tickets.technician_id = technicians.id
        WHERE tickets.technician_id = ?
        ORDER BY tickets.created_at DESC
    `).all(technicianId);
},
     
    // Assign technician
    assignTechnician: (ticketId, technicianId) => {
        return db.prepare(`
            UPDATE tickets
            SET technician_id = ?
            WHERE id = ?
        `).run(technicianId, ticketId);
    },

    // Record first response
    recordFirstResponse: (id) => {
        return db.prepare(`
            UPDATE tickets
            SET first_response_at = COALESCE(
                first_response_at,
                CURRENT_TIMESTAMP
            ),
            status = 'In Progress'
            WHERE id = ?
        `).run(id);
    },

    // Update ticket status
    updateStatus: (id, status, userId) => {
        const ticket = Ticket.findById(id);

        if (!ticket) {
            throw new Error("Ticket not found.");
        }

        const update = db.transaction(() => {
            db.prepare(`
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
            `).run(status, status, status, id);

            db.prepare(`
                INSERT INTO ticket_history (
                    ticket_id,
                    old_status,
                    new_status,
                    changed_by
                )
                VALUES (?, ?, ?, ?)
            `).run(id, ticket.status, status, userId);
        });

        update();
        return { success: true };
    },

    // Get ticket history
    getHistory: (ticketId) => {
        return db.prepare(`
            SELECT
                ticket_history.*,
                users.name AS changed_by_name
            FROM ticket_history
            JOIN users ON ticket_history.changed_by = users.id
            WHERE ticket_id = ?
            ORDER BY changed_at ASC
        `).all(ticketId);
    },
    // Add technician note
    addNote: (ticketId, technicianId, note) => {
    const saveResponse = db.transaction(() => {

        // Save technician response
        db.prepare(`
            INSERT INTO ticket_notes (ticket_id, technician_id, note)
            VALUES (?, ?, ?)
        `).run(ticketId, technicianId, note);

        const ticket = Ticket.findById(ticketId);

        // Record first response and update status if still Open
        db.prepare(`
            UPDATE tickets
            SET first_response_at = COALESCE(first_response_at, CURRENT_TIMESTAMP),
                status = CASE
                    WHEN status = 'Open' THEN 'In Progress'
                    ELSE status
                END
            WHERE id = ?
        `).run(ticketId);

        // Add history only if status changed
        if (ticket.status === "Open") {
            db.prepare(`
                INSERT INTO ticket_history (
                    ticket_id, old_status, new_status, changed_by
                )
                VALUES (?, 'Open', 'In Progress', ?)
            `).run(ticketId, technicianId);
        }
    });

    return saveResponse();
},

// Get technician notes
getNotes: (ticketId) => {
    return db.prepare(`
        SELECT
            ticket_notes.*,
            users.name AS technician_name
        FROM ticket_notes
        JOIN users ON ticket_notes.technician_id = users.id
        WHERE ticket_notes.ticket_id = ?
        ORDER BY ticket_notes.created_at DESC
    `).all(ticketId);
},

    
// Calculate response and resolution time
getResponseTime: (id) => {
    return db.prepare(`
        SELECT
            id,
            subject,
            status,
            created_at,
            first_response_at,
            resolved_at,

            ROUND(
                (julianday(first_response_at) -
                julianday(created_at)) * 1440, 2
            ) AS response_time_minutes,

            ROUND(
                (julianday(resolved_at) -
                julianday(created_at)) * 1440, 2
            ) AS resolution_time_minutes

        FROM tickets
        WHERE id = ?
    `).get(id);
},


    // Get overdue tickets (unresolved for more than 24 hours)
    getOverdue: () => {
        return db.prepare(`
            SELECT *
            FROM tickets
            WHERE status != 'Resolved'
            AND datetime(created_at) < datetime('now', '-24 hours')
            ORDER BY created_at ASC
        `).all();
    }

};

module.exports = Ticket;