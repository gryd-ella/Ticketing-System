const { normalizePhone } = require("../services/phone");

describe("normalizePhone", () => {
    test("accepts optional international phone numbers", () => {
        expect(normalizePhone("+1 (555) 123-4567")).toEqual({
            value: "+1 (555) 123-4567"
        });
        expect(normalizePhone("")).toEqual({ value: null });
    });

    test("rejects phone numbers outside the supported digit range", () => {
        expect(normalizePhone("123")).toHaveProperty("error");
        expect(normalizePhone("abc 555-1234")).toHaveProperty("error");
    });
});
