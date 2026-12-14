const db = require("../config/db");
const bcrypt = require("bcryptjs");

const User = {

    // Register new user
    create: (name, email, password, role = "staff") => {
        const hashedPassword = bcrypt.hashSync(password, 10);

        return db.prepare(`
            INSERT INTO users (name, email, password, role)
            VALUES (?, ?, ?, ?)
        `).run(
            name,
            email.toLowerCase().trim(),
            hashedPassword,
            role
        );
    },

    // Find user by email
    findByEmail: (email) => {
        return db.prepare(`
            SELECT * FROM users
            WHERE email = ?
        `).get(email.toLowerCase().trim());
    },

    // Find user by ID
    findById: (id) => {
        return db.prepare(`
            SELECT id, name, email, role, created_at
            FROM users
            WHERE id = ?
        `).get(id);
    },

    // Verify password
    verifyPassword: (password, hashedPassword) => {
        return bcrypt.compareSync(password, hashedPassword);
    },

    // Get all users
    getAll: () => {
        return db.prepare(`
            SELECT id, name, email, role, created_at
            FROM users
            ORDER BY id DESC
        `).all();
    },

    // Get technicians
    getTechnicians: () => {
        return db.prepare(`
            SELECT id, name, email
            FROM users
            WHERE role = 'technician'
            ORDER BY name ASC
        `).all();
    },

    hasAdmin: () => {
        return Boolean(db.prepare(`
            SELECT 1
            FROM users
            WHERE role = 'admin'
            LIMIT 1
        `).get());
    }

};

module.exports = User;