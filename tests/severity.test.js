const { detectSeverity } = require("../services/severity");

describe("detectSeverity", () => {
    test("prioritizes widespread outages and security incidents as urgent", () => {
        expect(detectSeverity({
            subject: "Security breach detected",
            category: "Network",
            description: "Multiple users are affected"
        })).toBe("Urgent");
    });

    test("detects high and medium impact issues", () => {
        expect(detectSeverity({
            subject: "Network down",
            description: "Cannot access shared files"
        })).toBe("High");
        expect(detectSeverity({
            subject: "Application is slow",
            description: "Intermittent error"
        })).toBe("Medium");
    });

    test("uses low priority when no impact keywords match", () => {
        expect(detectSeverity({
            subject: "Request for a new keyboard",
            category: "Hardware",
            description: "Please provide a replacement."
        })).toBe("Low");
    });
});
