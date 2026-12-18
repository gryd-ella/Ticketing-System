const PRIORITIES = ["Low", "Medium", "High", "Urgent"];

const severityRules = [
    {
        priority: "Urgent",
        pattern: /\b(all users|entire (company|office|organization)|organization[- ]wide|security breach|security incident|ransomware|data loss|production down|business stopped|emergency|system[- ]wide outage)\b/i
    },
    {
        priority: "High",
        pattern: /\b(outage|server down|network down|internet down|multiple users|work blocked|unable to work|can't work|cannot work|locked out|cannot access|can't access|critical)\b/i
    },
    {
        priority: "Medium",
        pattern: /\b(error|not working|broken|failed|failure|slow|intermittent|issue|problem)\b/i
    }
];

function detectSeverity({ subject = "", category = "", description = "" }) {
    const text = `${subject} ${category} ${description}`;
    const matchingRule = severityRules.find(rule => rule.pattern.test(text));
    return matchingRule ? matchingRule.priority : "Low";
}

module.exports = { PRIORITIES, detectSeverity };
