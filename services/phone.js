function normalizePhone(phone) {
    if (phone === undefined || phone === null || phone === "") {
        return { value: null };
    }

    if (typeof phone !== "string") {
        return { error: "Enter a valid phone number." };
    }

    const trimmed = phone.trim();
    const digitCount = (trimmed.match(/\d/g) || []).length;
    if (
        !/^\+?[0-9().\-\s]{7,20}$/.test(trimmed) ||
        digitCount < 7 ||
        digitCount > 15
    ) {
        return { error: "Enter a valid phone number with 7 to 15 digits." };
    }

    return { value: trimmed };
}

module.exports = { normalizePhone };
