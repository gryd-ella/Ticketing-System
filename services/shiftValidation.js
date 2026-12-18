function isValidDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validateShift(input) {
    if (!input || !["weekly", "one_off"].includes(input.shift_type)) {
        return { error: "Shift type must be weekly or one-off." };
    }

    const technicianId = Number(input.technician_id);
    if (!Number.isInteger(technicianId) || technicianId < 1) {
        return { error: "A valid technician is required." };
    }

    if (
        typeof input.start_time !== "string" ||
        typeof input.end_time !== "string" ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.start_time) ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.end_time) ||
        input.start_time >= input.end_time
    ) {
        return { error: "Enter valid same-day start and end times, with the end after the start." };
    }

    if (input.shift_type === "weekly") {
        const dayOfWeek = Number(input.day_of_week);
        if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
            return { error: "Choose a valid weekday for a recurring shift." };
        }

        return {
            value: {
                technician_id: technicianId,
                shift_type: "weekly",
                day_of_week: dayOfWeek,
                shift_date: null,
                start_time: input.start_time,
                end_time: input.end_time
            }
        };
    }

    if (!isValidDate(input.shift_date)) {
        return { error: "Choose a valid date for a one-off shift." };
    }

    return {
        value: {
            technician_id: technicianId,
            shift_type: "one_off",
            day_of_week: null,
            shift_date: input.shift_date,
            start_time: input.start_time,
            end_time: input.end_time
        }
    };
}

module.exports = { validateShift };
