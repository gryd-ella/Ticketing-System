const db = require("../config/db");
const bcrypt = require("bcryptjs");

const User = {

    // Register new user
    create: async (name, email, password, role = "staff", phone = null) => {
        const hashedPassword = bcrypt.hashSync(password, 10);

        return db.run(`
            INSERT INTO users (name, email, password, role, phone)
            VALUES (?, ?, ?, ?, ?)
            RETURNING id
        `, [
            name,
            email.toLowerCase().trim(),
            hashedPassword,
            role,
            phone
        ]);
    },

    // Find user by email
    findByEmail: email => {
        return db.one(`
            SELECT * FROM users
            WHERE email = ?
        `, [email.toLowerCase().trim()]);
    },

    // Find user by ID
    findById: id => {
        return db.one(`
            SELECT id, name, email, phone, role, created_at
            FROM users
            WHERE id = ?
        `, [id]);
    },

    // Verify password
    verifyPassword: (password, hashedPassword) => {
        return bcrypt.compareSync(password, hashedPassword);
    },

    // Get all users
    getAll: () => {
        return db.all(`
            SELECT id, name, email, phone, role, created_at
            FROM users
            ORDER BY id DESC
        `);
    },

    // Get technicians
    getTechnicians: () => {
        return db.all(`
            SELECT id, name, email, phone
            FROM users
            WHERE role = 'technician'
            ORDER BY name ASC
        `);
    },

    hasAdmin: async () => {
        return Boolean(await db.one(`
            SELECT 1
            FROM users
            WHERE role = 'admin'
            LIMIT 1
        `));
    },

    getAdmins: () => {
        return db.all(`
            SELECT id, name, email
            FROM users
            WHERE role = 'admin'
            ORDER BY id ASC
        `);
    },

    updatePhone: (id, phone) => {
        return db.run(`
            UPDATE users
            SET phone = ?
            WHERE id = ?
        `, [phone, id]);
    }

};

module.exports = User;