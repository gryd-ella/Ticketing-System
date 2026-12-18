const db = require("../config/db");

const TechnicianShift = {
    findById: id => db.one(`
        SELECT * FROM technician_shifts WHERE id = ?
    `, [id]),

    getAll: technicianId => {
        const filter = technicianId ? "WHERE technician_id = ?" : "";
        const params = technicianId ? [technicianId] : [];
        return db.all(`
            SELECT
                technician_shifts.*,
                users.name AS technician_name,
                users.email AS technician_email
            FROM technician_shifts
            JOIN users ON technician_shifts.technician_id = users.id
            ${filter}
            ORDER BY shift_type, day_of_week, shift_date, start_time
        `, params);
    },

    create: shift => db.run(`
        INSERT INTO technician_shifts (
            technician_id, shift_type, day_of_week, shift_date,
            start_time, end_time, created_by
        )
        VALUES (?, ?, ?, ?, ?, ?, ?)
        RETURNING id
    `, [
        shift.technician_id,
        shift.shift_type,
        shift.day_of_week,
        shift.shift_date,
        shift.start_time,
        shift.end_time,
        shift.created_by
    ]),

    update: (id, shift) => db.run(`
        UPDATE technician_shifts
        SET technician_id = ?, shift_type = ?, day_of_week = ?,
            shift_date = ?, start_time = ?, end_time = ?
        WHERE id = ?
    `, [
        shift.technician_id,
        shift.shift_type,
        shift.day_of_week,
        shift.shift_date,
        shift.start_time,
        shift.end_time,
        id
    ]),

    delete: id => db.run(`
        DELETE FROM technician_shifts WHERE id = ?
    `, [id])
};

module.exports = TechnicianShift;
