const TechnicianShift = require("../models/TechnicianShift");
const User = require("../models/User");
const { validateShift } = require("../services/shiftValidation");

async function prepareShift(input, createdBy) {
    const result = validateShift(input);
    if (result.error) {
        return result;
    }

    const technician = await User.findById(result.value.technician_id);
    if (!technician || technician.role !== "technician") {
        return { error: "Selected user is not a technician." };
    }

    return {
        value: { ...result.value, created_by: createdBy }
    };
}

exports.list = async (req, res) => {
    try {
        const technicianId = req.session.user.role === "technician"
            ? req.session.user.id
            : (req.query.technician_id ? Number(req.query.technician_id) : null);

        if (technicianId !== null && (!Number.isInteger(technicianId) || technicianId < 1)) {
            return res.status(400).json({ success: false, message: "Invalid technician ID." });
        }

        const shifts = await TechnicianShift.getAll(technicianId);
        return res.json({
            success: true,
            shifts
        });
    } catch (error) {
        console.error("List technician shifts error:", error);
        return res.status(500).json({ success: false, message: "Failed to retrieve shifts." });
    }
};

exports.create = async (req, res) => {
    try {
        const prepared = await prepareShift(req.body, req.session.user.id);
        if (prepared.error) {
            return res.status(400).json({ success: false, message: prepared.error });
        }

        const result = await TechnicianShift.create(prepared.value);
        return res.status(201).json({
            success: true,
            message: "Technician shift created.",
            shiftId: result.lastInsertRowid
        });
    } catch (error) {
        console.error("Create technician shift error:", error);
        return res.status(500).json({ success: false, message: "Failed to create shift." });
    }
};

exports.update = async (req, res) => {
    try {
        const shiftId = Number(req.params.id);
        if (!Number.isInteger(shiftId) || shiftId < 1 || !await TechnicianShift.findById(shiftId)) {
            return res.status(404).json({ success: false, message: "Shift not found." });
        }

        const prepared = await prepareShift(req.body, req.session.user.id);
        if (prepared.error) {
            return res.status(400).json({ success: false, message: prepared.error });
        }

        await TechnicianShift.update(shiftId, prepared.value);
        return res.json({ success: true, message: "Technician shift updated." });
    } catch (error) {
        console.error("Update technician shift error:", error);
        return res.status(500).json({ success: false, message: "Failed to update shift." });
    }
};

exports.remove = async (req, res) => {
    try {
        const shiftId = Number(req.params.id);
        if (!Number.isInteger(shiftId) || shiftId < 1 || !await TechnicianShift.findById(shiftId)) {
            return res.status(404).json({ success: false, message: "Shift not found." });
        }

        await TechnicianShift.delete(shiftId);
        return res.json({ success: true, message: "Technician shift deleted." });
    } catch (error) {
        console.error("Delete technician shift error:", error);
        return res.status(500).json({ success: false, message: "Failed to delete shift." });
    }
};
