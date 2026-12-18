const Ticket = require("../models/Ticket");
const User = require("../models/User");
const { detectSeverity, PRIORITIES } = require("../services/severity");
const { sendEmail } = require("../services/emailService");

async function sendNotifications(recipients, subject, text) {
    const warnings = [];
    const uniqueRecipients = [...new Set(recipients.filter(Boolean))];

    if (!uniqueRecipients.length) {
        return ["No email recipients are available for this notification."];
    }

    for (const recipient of uniqueRecipients) {
        try {
            await sendEmail({ to: recipient, subject, text });
        } catch (error) {
            console.error(`Email notification failed for ${recipient}:`, error);
            warnings.push(`Email to ${recipient} failed: ${error.message}`);
        }
    }

    return warnings;
}

function notificationFields(warnings) {
    return warnings.length ? { notificationWarning: warnings.join(" ") } : {};
}

function canAccessTicket(user, ticket) {
    return user.role === "admin" ||
        (user.role === "staff" && ticket.user_id === user.id) ||
        (user.role === "technician" && ticket.technician_id === user.id);
}

exports.suggestSeverity = (req, res) => {
    const { subject, category, description } = req.body;
    if (
        typeof subject !== "string" ||
        typeof category !== "string" ||
        typeof description !== "string"
    ) {
        return res.status(400).json({
            success: false,
            message: "Subject, category, and description must be text."
        });
    }

    return res.json({
        success: true,
        priority: detectSeverity({ subject, category, description })
    });
};

// SUBMIT NEW TICKET
exports.createTicket = async (req, res) => {
    try {
        const { subject, category, priority, description } = req.body;

        if (
            typeof subject !== "string" || !subject.trim() ||
            typeof category !== "string" || !category.trim() ||
            typeof description !== "string" || !description.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Subject, category, and description are required."
            });
        }

        const automaticPriority = priority === undefined ||
            priority === null ||
            priority === "" ||
            priority === "auto" ||
            priority === "Auto";
        const selectedPriority = automaticPriority
            ? detectSeverity({ subject, category, description })
            : priority;

        if (!PRIORITIES.includes(selectedPriority)) {
            return res.status(400).json({
                success: false,
                message: "Invalid ticket priority."
            });
        }

        const result = await Ticket.create({
            user_id: req.session.user.id,
            subject: subject.trim(),
            category: category.trim(),
            priority: selectedPriority,
            priority_source: automaticPriority ? "Automatic" : "Manual",
            description: description.trim()
        });

        const ticketId = result.lastInsertRowid;
        const admins = await User.getAdmins();
        const notificationWarning = await sendNotifications(
            admins.map(admin => admin.email),
            `New ${selectedPriority} ticket #${ticketId}: ${subject.trim()}`,
            `A new ticket was submitted.\n\nTicket: #${ticketId}\nSubject: ${subject.trim()}\nCategory: ${category.trim()}\nPriority: ${selectedPriority}\n\n${description.trim()}`
        );

        return res.status(201).json({
            success: true,
            message: "Ticket submitted successfully.",
            ticketId,
            priority: selectedPriority,
            prioritySource: automaticPriority ? "Automatic" : "Manual",
            ...notificationFields(notificationWarning)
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
exports.getMyTickets = async (req, res) => {
    try {
        const tickets = await Ticket.getByUser(req.session.user.id);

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
exports.getAllTickets = async (req, res) => {
    try {
        const tickets = await Ticket.getAll();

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
exports.getTicketById = async (req, res) => {
    try {
        const ticket = await Ticket.findById(req.params.id);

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
exports.assignTechnician = async (req, res) => {
    try {
        const { technician_id } = req.body;
        const ticketId = req.params.id;

        if (!technician_id) {
            return res.status(400).json({
                success: false,
                message: "Technician ID is required."
            });
        }

        const technician = await User.findById(technician_id);

        if (!technician || technician.role !== "technician") {
            return res.status(400).json({
                success: false,
                message: "Invalid technician."
            });
        }

        const ticket = await Ticket.findById(ticketId);

        if (!ticket) {
            return res.status(404).json({
                success: false,
                message: "Ticket not found."
            });
        }

        const previousTechnicianId = ticket.technician_id;
        await Ticket.assignTechnician(ticketId, technician_id);

        let notificationWarning = [];
        if (String(previousTechnicianId || "") !== String(technician_id)) {
            const previousTechnician = previousTechnicianId
                ? await User.findById(previousTechnicianId)
                : null;
            notificationWarning = await sendNotifications(
                [technician.email, previousTechnician?.email, ticket.requester_email],
                `Ticket #${ticket.id} assigned: ${ticket.subject}`,
                `Ticket #${ticket.id} has been assigned to ${technician.name}.\n\nSubject: ${ticket.subject}\nPriority: ${ticket.priority}\nStatus: ${ticket.status}`
            );
        }

        return res.json({
            success: true,
            message: "Technician assigned successfully.",
            ...notificationFields(notificationWarning)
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
exports.getAssignedTickets = async (req, res) => {
    try {
        const technicianId = req.session.user.id;
        const tickets = await Ticket.getByTechnician(technicianId);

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
 
exports.updateTicketStatus = async (req, res) => {
    try {
        const { status } = req.body;
        const ticketId = req.params.id;

        const ticket = await Ticket.findById(ticketId);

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

        await Ticket.updateStatus(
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
exports.getTicketHistory = async (req, res) => {
    try {
        const ticket = await Ticket.findById(req.params.id);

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

        const history = await Ticket.getHistory(req.params.id);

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
exports.getTicketResponseTime = async (req, res) => {
    try {
        const ticket = await Ticket.findById(req.params.id);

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

        const responseTime = await Ticket.getResponseTime(req.params.id);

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
exports.addTicketNote = async (req, res) => {
    try {
        const ticketId = req.params.id;
        const technicianId = req.session.user.id;
        const { note } = req.body;

        if (typeof note !== "string" || !note.trim()) {
            return res.status(400).json({
                success: false,
                message: "Response cannot be empty."
            });
        }
        if (note.trim().length > 5000) {
            return res.status(400).json({
                success: false,
                message: "Response must be 5000 characters or fewer."
            });
        }

        const ticket = await Ticket.findById(ticketId);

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

        await Ticket.addNote(ticketId, technicianId, note.trim());
        const notificationWarning = await sendNotifications(
            [ticket.requester_email],
            `Update on ticket #${ticket.id}: ${ticket.subject}`,
            `Your technician sent an update on ticket #${ticket.id}.\n\n${note.trim()}`
        );

        return res.status(201).json({
            success: true,
            message: "Response sent successfully.",
            ...notificationFields(notificationWarning)
        });

    } catch (error) {
        console.error("Add ticket response error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to send response."
        });
    }
};

exports.sendTicketEmail = async (req, res) => {
    try {
        const ticket = await Ticket.findById(req.params.id);
        if (!ticket) {
            return res.status(404).json({ success: false, message: "Ticket not found." });
        }

        if (!canAccessTicket(req.session.user, ticket)) {
            return res.status(403).json({ success: false, message: "You cannot access this ticket." });
        }

        const { message } = req.body;
        if (typeof message !== "string" || !message.trim()) {
            return res.status(400).json({ success: false, message: "Email message cannot be empty." });
        }
        if (message.trim().length > 5000) {
            return res.status(400).json({ success: false, message: "Email message must be 5000 characters or fewer." });
        }
        if (!ticket.requester_email) {
            return res.status(409).json({ success: false, message: "The requester has no email address." });
        }

        const subject = `Update on ticket #${ticket.id}: ${ticket.subject}`;
        await sendEmail({
            to: ticket.requester_email,
            subject,
            text: message.trim()
        });
        await Ticket.addEmailMessage(
            ticket.id,
            req.session.user.id,
            ticket.requester_email,
            subject,
            message.trim()
        );

        return res.status(201).json({
            success: true,
            message: `Email sent to ${ticket.requester_email}.`
        });
    } catch (error) {
        console.error("Send ticket email error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to send ticket email."
        });
    }
};

exports.getTicketEmails = async (req, res) => {
    try {
        const ticket = await Ticket.findById(req.params.id);
        if (!ticket) {
            return res.status(404).json({ success: false, message: "Ticket not found." });
        }

        if (!canAccessTicket(req.session.user, ticket)) {
            return res.status(403).json({ success: false, message: "You cannot access this ticket." });
        }

        const messages = await Ticket.getEmailMessages(ticket.id);
        return res.json({ success: true, messages });
    } catch (error) {
        console.error("Get ticket emails error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve ticket emails."
        });
    }
};

exports.addTicketMessage = async (req, res) => {
    try {
        const ticket = await Ticket.findById(req.params.id);
        if (!ticket) {
            return res.status(404).json({ success: false, message: "Ticket not found." });
        }

        const user = req.session.user;
        if (!canAccessTicket(user, ticket)) {
            return res.status(403).json({ success: false, message: "You cannot access this ticket." });
        }

        const { message } = req.body;
        if (typeof message !== "string" || !message.trim()) {
            return res.status(400).json({ success: false, message: "Message cannot be empty." });
        }
        if (message.trim().length > 5000) {
            return res.status(400).json({ success: false, message: "Message must be 5000 characters or fewer." });
        }

        await Ticket.addConversationMessage(
            ticket.id,
            user.id,
            user.role,
            message.trim()
        );

        const recipientEmail = user.role === "staff"
            ? ticket.technician_email
            : ticket.requester_email;
        const recipientLabel = user.role === "staff" ? "technician" : "requester";
        const notificationWarning = await sendNotifications(
            [recipientEmail],
            `New ${user.role} message on ticket #${ticket.id}: ${ticket.subject}`,
            `${user.name} sent a message on ticket #${ticket.id}.\n\n${message.trim()}`
        );

        return res.status(201).json({
            success: true,
            message: "Message added to the ticket conversation.",
            ...(notificationWarning.length
                ? { notificationWarning: `Your message was saved, but the ${recipientLabel} email notification could not be sent. ${notificationWarning.join(" ")}` }
                : {})
        });
    } catch (error) {
        console.error("Add ticket message error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to send ticket message."
        });
    }
};

exports.getTicketConversation = async (req, res) => {
    try {
        const ticket = await Ticket.findById(req.params.id);
        if (!ticket) {
            return res.status(404).json({ success: false, message: "Ticket not found." });
        }

        if (!canAccessTicket(req.session.user, ticket)) {
            return res.status(403).json({ success: false, message: "You cannot access this ticket." });
        }

        const messages = await Ticket.getConversationMessages(ticket.id);
        return res.json({ success: true, messages });
    } catch (error) {
        console.error("Get ticket conversation error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve ticket conversation."
        });
    }
};

// GET TICKET RESPONSES
exports.getTicketNotes = async (req, res) => {
    try {
        const ticketId = req.params.id;
        const ticket = await Ticket.findById(ticketId);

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

        const notes = await Ticket.getNotes(ticketId);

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
    