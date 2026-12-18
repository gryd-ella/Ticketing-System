const fs = require("fs");
const os = require("os");
const path = require("path");

const databasePath = path.join(os.tmpdir(), `ticketing-models-${process.pid}.db`);
process.env.DATABASE_PATH = databasePath;

const db = require("../config/db");
const User = require("../models/User");
const Ticket = require("../models/Ticket");
const TechnicianShift = require("../models/TechnicianShift");

describe("async models", () => {
    let requesterId;
    let technicianId;
    let adminId;

    beforeAll(async () => {
        await db.ready;
        requesterId = (await User.create(
            "Requester", "requester@example.test", "Password123!", "staff", "+15551234567"
        )).lastInsertRowid;
        technicianId = (await User.create(
            "Technician", "technician@example.test", "Password123!", "technician", "+15557654321"
        )).lastInsertRowid;
        adminId = (await User.create(
            "Admin", "admin@example.test", "Password123!", "admin"
        )).lastInsertRowid;
    });

    afterAll(async () => {
        await db.close();
        for (const suffix of ["", "-journal", "-wal", "-shm"]) {
            const file = databasePath + suffix;
            if (fs.existsSync(file)) fs.unlinkSync(file);
        }
    });

    test("persists ticket activity, contact details, and technician shifts", async () => {
        const created = await Ticket.create({
            user_id: requesterId,
            subject: "Network down",
            category: "Network",
            priority: "High",
            priority_source: "Automatic",
            description: "Office network is unavailable"
        });

        const ticket = await Ticket.findById(created.lastInsertRowid);
        expect(ticket).toMatchObject({
            requester_email: "requester@example.test",
            requester_phone: "+15551234567",
            priority_source: "Automatic"
        });

        await Ticket.addNote(ticket.id, technicianId, "I am investigating.");
        await Ticket.addConversationMessage(ticket.id, requesterId, "staff", "Any update?");
        await Ticket.addConversationMessage(ticket.id, technicianId, "technician", "I am checking it now.");
        await Ticket.addEmailMessage(
            ticket.id, technicianId, "requester@example.test", "Ticket update", "Work is underway."
        );
        await Ticket.updateStatus(ticket.id, "Resolved", technicianId);

        await expect(Ticket.getNotes(ticket.id)).resolves.toHaveLength(1);
        await expect(Ticket.getConversationMessages(ticket.id)).resolves.toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    sender_name: "Requester",
                    sender_role: "staff",
                    message: "Any update?"
                }),
                expect.objectContaining({
                    sender_name: "Technician",
                    sender_role: "technician",
                    message: "I am checking it now."
                })
            ])
        );
        await expect(Ticket.getEmailMessages(ticket.id)).resolves.toHaveLength(1);
        await expect(Ticket.getHistory(ticket.id)).resolves.toHaveLength(3);
        await expect(Ticket.getResponseTime(ticket.id)).resolves.toMatchObject({
            status: "Resolved"
        });

        const shift = await TechnicianShift.create({
            technician_id: technicianId,
            shift_type: "weekly",
            day_of_week: 1,
            shift_date: null,
            start_time: "09:00",
            end_time: "17:00",
            created_by: adminId
        });
        await expect(TechnicianShift.getAll(technicianId)).resolves.toHaveLength(1);
        await TechnicianShift.update(shift.lastInsertRowid, {
            technician_id: technicianId,
            shift_type: "one_off",
            day_of_week: null,
            shift_date: "2026-12-18",
            start_time: "10:00",
            end_time: "14:00"
        });
        await expect(TechnicianShift.findById(shift.lastInsertRowid)).resolves.toMatchObject({
            shift_type: "one_off",
            shift_date: "2026-12-18"
        });
        await TechnicianShift.delete(shift.lastInsertRowid);
        await expect(TechnicianShift.getAll(technicianId)).resolves.toHaveLength(0);
    });
});
