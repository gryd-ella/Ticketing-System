const fs = require("fs");
const os = require("os");
const path = require("path");

const databasePath = path.join(os.tmpdir(), `ticketing-conversation-${process.pid}.db`);
process.env.DATABASE_PATH = databasePath;

jest.mock("../services/emailService", () => ({
    sendEmail: jest.fn().mockResolvedValue({})
}));

const { sendEmail } = require("../services/emailService");
const db = require("../config/db");
const User = require("../models/User");
const Ticket = require("../models/Ticket");
const ticketController = require("../controllers/ticketController");

function createResponse() {
    return {
        statusCode: 200,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        }
    };
}

describe("ticket conversation", () => {
    let requester;
    let otherRequester;
    let technician;
    let ticketId;

    beforeAll(async () => {
        await db.ready;
        requester = {
            id: (await User.create(
                "Requester", "requester-conversation@example.test", "Password123!", "staff"
            )).lastInsertRowid,
            name: "Requester",
            role: "staff"
        };
        otherRequester = {
            id: (await User.create(
                "Other Requester", "other-conversation@example.test", "Password123!", "staff"
            )).lastInsertRowid,
            name: "Other Requester",
            role: "staff"
        };
        technician = {
            id: (await User.create(
                "Technician", "technician-conversation@example.test", "Password123!", "technician"
            )).lastInsertRowid,
            name: "Technician",
            role: "technician"
        };

        const ticket = await Ticket.create({
            user_id: requester.id,
            subject: "Printer outage",
            category: "Hardware",
            priority: "Medium",
            priority_source: "Automatic",
            description: "Printer is offline."
        });
        ticketId = ticket.lastInsertRowid;
        await Ticket.assignTechnician(ticketId, technician.id);
    });

    afterAll(async () => {
        await db.close();
        for (const suffix of ["", "-journal", "-wal", "-shm"]) {
            const file = databasePath + suffix;
            if (fs.existsSync(file)) fs.unlinkSync(file);
        }
    });

    test("allows the requester and assigned technician to exchange messages", async () => {
        sendEmail.mockClear();
        const requesterResponse = createResponse();
        await ticketController.addTicketMessage({
            params: { id: String(ticketId) },
            body: { message: "Can you check the printer?" },
            session: { user: requester }
        }, requesterResponse);

        expect(requesterResponse.statusCode).toBe(201);

        const technicianResponse = createResponse();
        await ticketController.addTicketMessage({
            params: { id: String(ticketId) },
            body: { message: "I am checking it now." },
            session: { user: technician }
        }, technicianResponse);

        expect(technicianResponse.statusCode).toBe(201);
        expect(sendEmail).not.toHaveBeenCalled();
        await expect(Ticket.getConversationMessages(ticketId)).resolves.toEqual(
            expect.arrayContaining([
                expect.objectContaining({ sender_role: "staff", message: "Can you check the printer?" }),
                expect.objectContaining({ sender_role: "technician", message: "I am checking it now." })
            ])
        );
    });

    test("keeps explicitly composed ticket email available", async () => {
        const response = createResponse();
        await ticketController.sendTicketEmail({
            params: { id: String(ticketId) },
            body: { message: "A direct email update." },
            session: { user: technician }
        }, response);

        expect(response.statusCode).toBe(201);
        expect(sendEmail).toHaveBeenCalledWith({
            to: "requester-conversation@example.test",
            subject: `Update on ticket #${ticketId}: Printer outage`,
            text: "A direct email update."
        });
        await expect(Ticket.getEmailMessages(ticketId)).resolves.toEqual(
            expect.arrayContaining([
                expect.objectContaining({ message: "A direct email update." })
            ])
        );
    });

    test("does not allow another requester to read or post in the ticket", async () => {
        const response = createResponse();
        await ticketController.addTicketMessage({
            params: { id: String(ticketId) },
            body: { message: "Unauthorized message" },
            session: { user: otherRequester }
        }, response);

        expect(response.statusCode).toBe(403);
    });

    test("locks technician assignment after the ticket is resolved", async () => {
        const replacementTechnician = await User.create(
            "Replacement Technician",
            "replacement-technician@example.test",
            "Password123!",
            "technician"
        );
        await Ticket.updateStatus(ticketId, "Resolved", technician.id);

        const response = createResponse();
        await ticketController.assignTechnician({
            params: { id: String(ticketId) },
            body: { technician_id: replacementTechnician.lastInsertRowid },
            session: { user: { id: 1, role: "admin" } }
        }, response);

        expect(response.statusCode).toBe(409);
        expect(response.body.message).toMatch(/assignment is locked/i);
        await expect(Ticket.findById(ticketId)).resolves.toMatchObject({
            technician_id: technician.id,
            status: "Resolved"
        });
    });
});
