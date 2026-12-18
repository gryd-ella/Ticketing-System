
const express = require("express");
const router = express.Router();

const ticketController = require("../controllers/ticketController");

const {
    isAuthenticated,
    authorizeRole
} = require("../middleware/auth");

// Staff submits a ticket
router.post(
    "/severity",
    isAuthenticated,
    authorizeRole("staff"),
    ticketController.suggestSeverity
);

router.post(
    "/",
    isAuthenticated,
    authorizeRole("staff"),
    ticketController.createTicket
);

// View tickets submitted by logged-in staff
router.get(
    "/my-tickets",
    isAuthenticated,
    authorizeRole("staff"),
    ticketController.getMyTickets
  
    

);

// Admin and technician view all tickets
router.get(
    "/assigned",
    isAuthenticated,
    authorizeRole( "technician"),
    ticketController.getAssignedTickets
);
  
// Admin views all tickets
router.get(
    "/all",
    isAuthenticated,
    authorizeRole("admin"),
    ticketController.getAllTickets
);

// View one ticket
router.get(
    "/:id",
    isAuthenticated,
    ticketController.getTicketById
);

// Assign technician (admin only)
router.patch(
    "/:id/assign",
    isAuthenticated,
    authorizeRole("admin"),
    ticketController.assignTechnician
);

// Update ticket status (admin or technician)
router.patch(
    "/:id/status",
    isAuthenticated,
    authorizeRole("admin", "technician"),
    ticketController.updateTicketStatus
);

// View ticket history
router.get(
    "/:id/history",
    isAuthenticated,
    ticketController.getTicketHistory
);

// View response and resolution time
router.get(
    "/:id/response-time",
    isAuthenticated,
    ticketController.getTicketResponseTime
);

// Technician sends a response
router.post(
    "/:id/notes",
    isAuthenticated,
    authorizeRole("technician"),
    ticketController.addTicketNote
);

router.post(
    "/:id/email",
    isAuthenticated,
    authorizeRole("admin", "technician"),
    ticketController.sendTicketEmail
);

router.get(
    "/:id/email",
    isAuthenticated,
    ticketController.getTicketEmails
);

router.get(
    "/:id/messages",
    isAuthenticated,
    ticketController.getTicketConversation
);

router.post(
    "/:id/messages",
    isAuthenticated,
    authorizeRole("admin", "staff", "technician"),
    ticketController.addTicketMessage
);

// Staff, technician, and admin view responses
router.get(
    "/:id/notes",
    isAuthenticated,
    ticketController.getTicketNotes
);

module.exports = router;
