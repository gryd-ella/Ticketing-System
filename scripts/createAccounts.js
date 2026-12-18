 require("dotenv").config();

const readline = require("readline");
const User = require("../models/User");
const db = require("../config/db");

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function ask(question) {
    return new Promise(resolve => {
        rl.question(question, answer => resolve(answer.trim()));
    });
}

async function createAccount() {
    try {
        console.log("\n===== IT HELP DESK ACCOUNT SETUP =====");

        const name = await ask("Enter full name: ");
        const email = await ask("Enter email: ");
        const password = await ask("Enter password (minimum 8 characters): ");
        const role = await ask("Enter role (admin/technician): ");

        if (!name || !email || !password || !role) {
            throw new Error("All fields are required.");
        }

        if (password.length < 8) {
            throw new Error("Password must be at least 8 characters.");
        }

        if (!["admin", "technician"].includes(role.toLowerCase())) {
            throw new Error("Role must be admin or technician.");
        }

        if (await User.findByEmail(email)) {
            throw new Error("Email already registered.");
        }

        await User.create(name, email, password, role.toLowerCase());

        console.log(`\n${role.toUpperCase()} account created successfully!`);

    } catch (error) {
        console.error("\nError:", error.message);
        process.exitCode = 1;
    } finally {
        rl.close();
        await db.close();
    }
}

createAccount();