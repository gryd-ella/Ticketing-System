
async function sendEmail({ to, subject, text }) {
    if (!to || !subject || !text) {
        throw new Error("Email recipient, subject, and message are required.");
    }

    if (!process.env.RESEND_API_KEY) {
        throw new Error("RESEND_API_KEY is not configured.");
    }

    if (!process.env.EMAIL_FROM) {
        throw new Error("EMAIL_FROM is not configured.");
    }

    const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${process.env.RESEND_API_KEY}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            from: process.env.EMAIL_FROM,
            to: [to],
            subject: subject,
            text: text
        })
    });

    const result = await response.json();

    if (!response.ok) {
        console.error("Email sending failed:", result);
        throw new Error(result.message || "Email delivery failed.");
    }

    console.log("Email sent successfully:", result.id);

    return result;
}

module.exports = { sendEmail };
