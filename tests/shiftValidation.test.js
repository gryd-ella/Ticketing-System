const { validateShift } = require("../services/shiftValidation");

describe("validateShift", () => {
    test("accepts a recurring shift and normalizes its weekday", () => {
        expect(validateShift({
            technician_id: "12",
            shift_type: "weekly",
            day_of_week: "1",
            start_time: "09:00",
            end_time: "17:00"
        })).toEqual({
            value: {
                technician_id: 12,
                shift_type: "weekly",
                day_of_week: 1,
                shift_date: null,
                start_time: "09:00",
                end_time: "17:00"
            }
        });
    });

    test("rejects invalid dates and non-positive shift durations", () => {
        expect(validateShift({
            technician_id: 12,
            shift_type: "one_off",
            shift_date: "2026-02-30",
            start_time: "09:00",
            end_time: "17:00"
        }).error).toMatch(/valid date/);

        expect(validateShift({
            technician_id: 12,
            shift_type: "weekly",
            day_of_week: 1,
            start_time: "17:00",
            end_time: "09:00"
        }).error).toMatch(/end after the start/);
    });
});
