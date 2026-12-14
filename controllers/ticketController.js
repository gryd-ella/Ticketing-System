const Ticket = require("../models/Ticket");
const User = require("../models/User");
// SUBMIT NEW TICKET
exports.createTicket = (req, res) => {
    try {
        const { subject, category, priority, description } = req.body;

        if (!subject || !category || !priority || !description) {
            return res.status(400).json({
                success: false,
                message: "All ticket fields are required."
            });
        }

        const validPriorities = ["Low", "Medium", "High", "Urgent"];

        if (!validPriorities.includes(priority)) {
            return res.status(400).json({
                success: false,
                message: "Invalid ticket priority."
            });
        }

        const result = Ticket.create({
            user_id: req.session.user.id,
            subject: subject.trim(),
            category: category.trim(),
            priority,
            description: description.trim()
        });

        return res.status(201).json({
            success: true,
            message: "Ticket submitted successfully.",
            ticketId: result.lastInsertRowid
        });

    } catch (error) {
        console.error("Create ticket error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to submit ticket."
        });
    }
};

// GET LOGGED-IN USER'S TICKETS
exports.getMyTickets = (req, res) => {
    try {
        const tickets = Ticket.getByUser(req.session.user.id);

        return res.json({
            success: true,
            tickets
        });

    } catch (error) {
        console.error("Get my tickets error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve tickets."
        });
    }
};

// GET ALL TICKETS (ADMIN AND TECHNICIAN)
exports.getAllTickets = (req, res) => {
    try {
        const tickets = Ticket.getAll();

        return res.json({
            success: true,
            tickets
        });

    } catch (error) {
        console.error("Get all tickets error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve tickets."
        });
    }
};

// GET SINGLE TICKET
exports.getTicketById = (req, res) => {
    try {
        const ticket = Ticket.findById(req.params.id);

        if (!ticket) {
            return res.status(404).json({
                success: false,
                message: "Ticket not found."
            });
        }

        const user = req.session.user;

        if (
            user.role === "staff" &&
            ticket.user_id !== user.id
        ) {
            return res.status(403).json({
                success: false,
                message: "You cannot access this ticket."
            });
        }
       
        if (
    user.role === "technician" &&
    ticket.technician_id !== user.id
) {
    return res.status(403).json({
        success: false,
        message: "You can only view tickets assigned to you."
    });
}

        return res.json({
            success: true,
            ticket
        });

    } catch (error) {
        console.error("Get ticket error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve ticket."
        });
    }
};

// ASSIGN TECHNICIAN (ADMIN ONLY)
exports.assignTechnician = (req, res) => {
    try {
        const { technician_id } = req.body;
        const ticketId = req.params.id;

        if (!technician_id) {
            return res.status(400).json({
                success: false,
                message: "Technician ID is required."
            });
        }

        const technician = User.findById(technician_id);

        if (!technician || technician.role !== "technician") {
            return res.status(400).json({
                success: false,
                message: "Invalid technician."
            });
        }

        const ticket = Ticket.findById(ticketId);

        if (!ticket) {
            return res.status(404).json({
                success: false,
                message: "Ticket not found."
            });
        }

        Ticket.assignTechnician(ticketId, technician_id);

        return res.json({
            success: true,
            message: "Technician assigned successfully."
        });

    } catch (error) {
        console.error("Assign technician error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to assign technician."
        });
    }
};


// GET ASSIGNED TICKETS (TECHNICIAN ONLY)
exports.getAssignedTickets = (req, res) => {
    try {
        const technicianId = req.session.user.id;
        const tickets = Ticket.getByTechnician(technicianId);

        return res.json({
            success: true,
            tickets
        });

    } catch (error) {
        console.error("Get assigned tickets error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve assigned tickets."
        });
    }
};

// UPDATE TICKET STATUS
 
exports.updateTicketStatus = (req, res) => {
    try {
        const { status } = req.body;
        const ticketId = req.params.id;

        const ticket = Ticket.findById(ticketId);

        if (!ticket) {
            return res.status(404).json({
                success: false,
                message: "Ticket not found."
            });
        }

        if (
            req.session.user.role === "technician" &&
            ticket.technician_id !== req.session.user.id
        ) {
            return res.status(403).json({
                success: false,
                message: "You can only update tickets assigned to you."
            });
        }

        const validStatuses = [
            "Open",
            "In Progress",
            "Resolved"
        ];

        if (!validStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid ticket status."
            });
        }

        Ticket.updateStatus(
            ticketId,
            status,
            req.session.user.id
        );

        return res.json({
            success: true,
            message: "Ticket status updated successfully."
        });

    } catch (error) {
        console.error("Update status error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update ticket status."
        });
    }
     };


// GET TICKET HISTORY
exports.getTicketHistory = (req, res) => {
    try {
        const ticket = Ticket.findById(req.params.id);

        if (!ticket) {
            return res.status(404).json({
                success: false,
                message: "Ticket not found."
            });
        }

        const user = req.session.user;

        if (
            user.role === "staff" &&
            ticket.user_id !== user.id
        ) {
            return res.status(403).json({
                success: false,
                message: "Access denied."
            });
        }

        if (
    user.role === "technician" &&
    ticket.technician_id !== user.id
) {
    return res.status(403).json({
        success: false,
        message: "You can only view the history of your assigned tickets."
    });
}

        const history = Ticket.getHistory(req.params.id);

        return res.json({
            success: true,
            history
        });

    } catch (error) {
        console.error("Ticket history error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve ticket history."
        });
    }
};

// GET RESPONSE AND RESOLUTION TIME
exports.getTicketResponseTime = (req, res) => {
    try {
        const ticket = Ticket.findById(req.params.id);

        if (!ticket) {
            return res.status(404).json({
                success: false,
                message: "Ticket not found."
            });
        }

        const user = req.session.user;

        if (
            user.role === "staff" &&
            ticket.user_id !== user.id
        ) {
            return res.status(403).json({
                success: false,
                message: "Access denied."
            });
        }

         if (
         user.role === "technician" &&
         ticket.technician_id !== user.id
)         {
          return res.status(403).json({
         success: false,
         message: "You can only view response time of your assigned tickets."
       });
}

        const responseTime = Ticket.getResponseTime(req.params.id);

        return res.json({
            success: true,
            responseTime
        });
       

    } catch (error) {
        console.error("Response time error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to calculate response time."
        }); 
         
    }
    
};

// ADD TECHNICIAN RESPONSE
exports.addTicketNote = (req, res) => {

console.log("ADD TICKET NOTE FUNCTION CALLED");
console.log("Ticket ID:", req.params.id);
console.log("Logged-in user:", req.session.user);

    try {
        const ticketId = req.params.id;
        const technicianId = req.session.user.id;
        const { note } = req.body;

        if (!note || !note.trim()) {
            return res.status(400).json({
                success: false,
                message: "Response cannot be empty."
            });
        }

        const ticket = Ticket.findById(ticketId);

        if (!ticket) {
            return res.status(404).json({
                success: false,
                message: "Ticket not found."
            });
        }

        if (ticket.technician_id !== technicianId) {
            return res.status(403).json({
                success: false,
                message: "You can only respond to tickets assigned to you."
            });
        }

        console.log("MODEL FILE:", require.resolve("../models/Ticket"));
console.log("ADDNOTE FUNCTION:", Ticket.addNote.toString());

        const result = Ticket.addNote(ticketId, technicianId, note.trim());

console.log("TECHNICIAN RESPONSE SAVED:", result);
console.log("UPDATED TICKET:", Ticket.findById(ticketId));

        return res.status(201).json({
            success: true,
            message: "Response sent successfully."
        });

    } catch (error) {
        console.error("Add ticket response error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to send response."
        });
    }
};


// GET TICKET RESPONSES
exports.getTicketNotes = (req, res) => {
    try {
        const ticketId = req.params.id;
        const ticket = Ticket.findById(ticketId);

        if (!ticket) {
            return res.status(404).json({
                success: false,
                message: "Ticket not found."
            });
        }

        const user = req.session.user;

        if (user.role === "staff" && ticket.user_id !== user.id) {
            return res.status(403).json({
                success: false,
                message: "Access denied."
            });
        }

        if (user.role === "technician" && ticket.technician_id !== user.id) {
            return res.status(403).json({
                success: false,
                message: "You can only view responses on your assigned tickets."
            });
        }

        const notes = Ticket.getNotes(ticketId);

        return res.json({
            success: true,
            notes
        });

    } catch (error) {
        console.error("Get ticket responses error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve responses."
        });
    }
};
    