const fs = require("fs");
const os = require("os");
const path = require("path");

const databasePath = path.join(os.tmpdir(), `ticketing-auth-${process.pid}.db`);
process.env.DATABASE_PATH = databasePath;
process.env.ADMIN_SETUP_TOKEN = "test-only-admin-setup-token";

const authController = require("../controllers/authController");
const User = require("../models/User");
const db = require("../config/db");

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

describe("account registration persistence", () => {
    beforeAll(async () => {
        await db.ready;
    });

    afterAll(async () => {
        await db.close();
        for (const suffix of ["", "-journal", "-wal", "-shm"]) {
            const file = databasePath + suffix;
            if (fs.existsSync(file)) fs.unlinkSync(file);
        }
    });

    test("saves a registered staff account", async () => {
        const response = createResponse();
        await authController.register({
            body: {
                name: "Test Staff",
                email: "staff@example.test",
                password: "Password123!",
                role: "staff",
                phone: ""
            }
        }, response);

        expect(response.statusCode).toBe(201);
        await expect(User.findByEmail("staff@example.test")).resolves.toMatchObject({
            name: "Test Staff",
            role: "staff",
            phone: null
        });
    });

    test("does not allow normal registration to create an admin", async () => {
        const response = createResponse();
        await authController.register({
            body: {
                name: "Unapproved Admin",
                email: "unapproved@example.test",
                password: "Password123!",
                role: "admin"
            }
        }, response);

        expect(response.statusCode).toBe(400);
        await expect(User.findByEmail("unapproved@example.test")).resolves.toBeUndefined();
    });

    test("creates the first admin only with the setup token", async () => {
        const invalidResponse = createResponse();
        await authController.setupAdmin({
            body: {
                name: "Test Admin",
                email: "admin@example.test",
                password: "Password123!",
                setupToken: "wrong-token"
            }
        }, invalidResponse);

        expect(invalidResponse.statusCode).toBe(403);
        await expect(User.hasAdmin()).resolves.toBe(false);

        const validResponse = createResponse();
        await authController.setupAdmin({
            body: {
                name: "Test Admin",
                email: "admin@example.test",
                password: "Password123!",
                setupToken: process.env.ADMIN_SETUP_TOKEN
            }
        }, validResponse);

        expect(validResponse.statusCode).toBe(201);
        await expect(User.findByEmail("admin@example.test")).resolves.toMatchObject({
            role: "admin"
        });
    });
});
