
const express = require("express");
const router = express.Router();

const adminController = require("../controllers/adminController");

const {
    isAuthenticated,
    authorizeRole
} = require("../middleware/auth");

// All routes below require admin login
router.use(isAuthenticated, authorizeRole("admin"));

// Dashboard statistics
router.get("/dashboard", adminController.getDashboard);

// View all users
router.get("/users", adminController.getAllUsers);

// View technicians
router.get("/technicians", adminController.getTechnicians);

// View overdue tickets
router.get("/overdue-tickets", adminController.getOverdueTickets);

// Response-time report
router.get("/response-time-report", adminController.getResponseTimeReport);

module.exports = router;
