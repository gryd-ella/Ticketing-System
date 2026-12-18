
const User = require("../models/User");
const crypto = require("crypto");
const { normalizePhone } = require("../services/phone");

function isValidSetupToken(token) {
    const expectedToken = process.env.ADMIN_SETUP_TOKEN;
    if (typeof token !== "string" || !expectedToken) {
        return false;
    }

    const provided = Buffer.from(token);
    const expected = Buffer.from(expectedToken);
    return provided.length === expected.length &&
        crypto.timingSafeEqual(provided, expected);
}

// USER REGISTRATION
exports.register = async (req, res) => {
    try {
        const { name, email, password, role, phone } = req.body;

        if (!name || !email || !password || !role) {
            return res.status(400).json({
                success: false,
                message: "All fields are required."
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters."
            });
        }

        const allowedRoles = ["staff", "technician"];

        if (!allowedRoles.includes(role.toLowerCase())) {
            return res.status(400).json({
                success: false,
                message: "Invalid account role."
            });
        }

        const normalizedPhone = normalizePhone(phone);
        if (normalizedPhone.error) {
            return res.status(400).json({
                success: false,
                message: normalizedPhone.error
            });
        }

        if (await User.findByEmail(email.trim())) {
            return res.status(409).json({
                success: false,
                message: "Email already registered."
            });
        }

        await User.create(
            name.trim(),
            email.trim(),
            password,
            role.toLowerCase(),
            normalizedPhone.value
        );

        return res.status(201).json({
            success: true,
            message: "Registration successful."
        });

    } catch (error) {
        console.error("Registration error:", error);
        return res.status(500).json({
            success: false,
            message: "Registration failed."
        });
    }
};

exports.setupAdmin = async (req, res) => {
    try {
        if (!process.env.ADMIN_SETUP_TOKEN || await User.hasAdmin()) {
            return res.status(404).json({
                success: false,
                message: "Admin setup is unavailable."
            });
        }

        const { name, email, password, setupToken } = req.body;
        if (
            typeof name !== "string" || !name.trim() ||
            typeof email !== "string" || !email.trim() ||
            typeof password !== "string" || !password ||
            typeof setupToken !== "string" || !setupToken
        ) {
            return res.status(400).json({
                success: false,
                message: "All fields are required."
            });
        }

        if (!isValidSetupToken(setupToken)) {
            return res.status(403).json({
                success: false,
                message: "Invalid setup token."
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters."
            });
        }

        if (await User.findByEmail(email.trim())) {
            return res.status(409).json({
                success: false,
                message: "Email already registered."
            });
        }

        await User.create(name.trim(), email.trim(), password, "admin");

        return res.status(201).json({
            success: true,
            message: "Admin account created. You can now log in."
        });
    } catch (error) {
        console.error("Admin setup error:", error);
        return res.status(500).json({
            success: false,
            message: "Admin setup failed."
        });
    }
};

// USER LOGIN
exports.login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required."
            });
        }

        const user = await User.findByEmail(email);

        if (!user || !User.verifyPassword(password, user.password)) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        req.session.user = {
            id: user.id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            role: user.role
        };

        return res.json({
            success: true,
            message: "Login successful.",
            user: req.session.user
        });

    } catch (error) {
        console.error("Login error:", error);
        return res.status(500).json({
            success: false,
            message: "Login failed."
        });
    }
};

exports.updateProfile = async (req, res) => {
    const normalizedPhone = normalizePhone(req.body.phone);
    if (normalizedPhone.error) {
        return res.status(400).json({
            success: false,
            message: normalizedPhone.error
        });
    }

    try {
        await User.updatePhone(req.session.user.id, normalizedPhone.value);
        req.session.user.phone = normalizedPhone.value;
        return res.json({
            success: true,
            message: "Phone number updated.",
            user: req.session.user
        });
    } catch (error) {
        console.error("Update profile error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update profile."
        });
    }
};

// USER LOGOUT
exports.logout = (req, res) => {
    req.session.destroy((error) => {
        if (error) {
            return res.status(500).json({
                success: false,
                message: "Logout failed."
            });
        }

        res.clearCookie("connect.sid");

        return res.json({
            success: true,
            message: "Logout successful."
        });
    });
};

// GET CURRENT USER
exports.getCurrentUser = (req, res) => {
    if (!req.session.user) {
        return res.status(401).json({
            success: false,
            message: "Not logged in."
        });
    }

    return res.json({
        success: true,
        user: req.session.user
    });
};
