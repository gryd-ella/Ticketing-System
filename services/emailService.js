const nodemailer = require("nodemailer");

function createTransport() {
    const { EMAIL_HOST, EMAIL_PORT, EMAIL_SECURE, EMAIL_USER, EMAIL_PASS } = process.env;
    const from = process.env.EMAIL_FROM;

    if (!EMAIL_HOST || !from) {
        throw new Error("Email delivery is not configured. Set EMAIL_HOST and EMAIL_FROM.");
    }

    if (Boolean(EMAIL_USER) !== Boolean(EMAIL_PASS)) {
        throw new Error("Set both EMAIL_USER and EMAIL_PASS, or leave both unset.");
    }

    const port = EMAIL_PORT ? Number(EMAIL_PORT) : 587;
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error("EMAIL_PORT must be a valid TCP port.");
    }

    return {
        from,
        transport: nodemailer.createTransport({
            host: EMAIL_HOST,
            port,
            secure: EMAIL_SECURE === "true",
            connectionTimeout: 10000,
            greetingTimeout: 10000,
            socketTimeout: 20000,
            ...(EMAIL_USER ? { auth: { user: EMAIL_USER, pass: EMAIL_PASS } } : {})
        })
    };
}

async function sendEmail({ to, subject, text }) {
    if (!to || !subject || !text) {
        throw new Error("Email recipient, subject, and message are required.");
    }

    const { from, transport } = createTransport();
    return transport.sendMail({ from, to, subject, text });
}

module.exports = { sendEmail };
