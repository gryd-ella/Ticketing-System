
const express = require("express");
const router = express.Router();

const authController = require("../controllers/authController");
const { isAuthenticated } = require("../middleware/auth");

// Register
router.post("/register", authController.register);

// One-time initial admin setup
router.post("/setup-admin", authController.setupAdmin);

// Login
router.post("/login", authController.login);

// Logout
router.post("/logout", isAuthenticated, authController.logout);

// Get current logged-in user
router.get("/me", isAuthenticated, authController.getCurrentUser);
router.patch("/profile", isAuthenticated, authController.updateProfile);

module.exports = router;
