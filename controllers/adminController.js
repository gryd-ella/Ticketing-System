
const Ticket = require("../models/Ticket");
const User = require("../models/User");

// GET ADMIN DASHBOARD STATISTICS
exports.getDashboard = async (req, res) => {
    try {
        const tickets = await Ticket.getAll();

        const statistics = {
            totalTickets: tickets.length,
            openTickets: tickets.filter(t => t.status === "Open").length,
            inProgressTickets: tickets.filter(t => t.status === "In Progress").length,
            resolvedTickets: tickets.filter(t => t.status === "Resolved").length,
            overdueTickets: (await Ticket.getOverdue()).length
        };

        return res.json({
            success: true,
            statistics
        });

    } catch (error) {
        console.error("Dashboard error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to load dashboard."
        });
    }
};

// GET ALL USERS
exports.getAllUsers = async (req, res) => {
    try {
        const users = await User.getAll();

        return res.json({
            success: true,
            users
        });

    } catch (error) {
        console.error("Get users error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve users."
        });
    }
};

// GET ALL TECHNICIANS
exports.getTechnicians = async (req, res) => {
    try {
        const technicians = await User.getTechnicians();

        return res.json({
            success: true,
            technicians
        });

    } catch (error) {
        console.error("Get technicians error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve technicians."
        });
    }
};

// GET OVERDUE TICKETS
exports.getOverdueTickets = async (req, res) => {
    try {
        const overdueTickets = await Ticket.getOverdue();

        return res.json({
            success: true,
            total: overdueTickets.length,
            overdueTickets
        });

    } catch (error) {
        console.error("Overdue tickets error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve overdue tickets."
        });
    }
};

// GET RESPONSE TIME REPORT
exports.getResponseTimeReport = async (req, res) => {
    try {
        const tickets = await Ticket.getAll();
        const report = await Promise.all(
            tickets.map(ticket => Ticket.getResponseTime(ticket.id))
        );

        return res.json({
            success: true,
            report
        });

    } catch (error) {
        console.error("Response time report error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to generate response time report."
        });
    }
};
