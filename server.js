
require("dotenv").config();

const isProduction = process.env.NODE_ENV === "production";
const sessionSecret = process.env.SESSION_SECRET;

if (isProduction && !sessionSecret) {
    throw new Error("SESSION_SECRET must be set in production.");
}

const express = require("express");
const session = require("express-session");
const path = require("path");
const PgSession = require("connect-pg-simple")(session);


const db = require("./config/db");

const authRoutes = require("./routes/authRoutes");
const ticketRoutes = require("./routes/ticketRoutes");
const adminRoutes = require("./routes/adminRoutes");
const shiftRoutes = require("./routes/shiftRoutes");
const User = require("./models/User");

const app = express();
const PORT = process.env.PORT || 3000;

// EJS Configuration
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
if (isProduction) {
    app.set("trust proxy", 1);
}

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const sessionOptions = {
    secret: sessionSecret || "helpdesk_secret_key",
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: isProduction,
        sameSite: "lax",
        maxAge: 1000 * 60 * 60
    }
};

if (process.env.DATABASE_URL) {
    sessionOptions.store = new PgSession({
        conString: process.env.DATABASE_URL,
        createTableIfMissing: true
    });
}

app.use(session(sessionOptions));


// Static Files
app.use(express.static(path.join(__dirname, "public")));

// Page Authentication
function requirePageLogin(req, res, next) {
    if (!req.session.user) {
        return res.redirect("/login");
    }

    next();
}

// Page Role Authorization
function requirePageRole(...roles) {
    return (req, res, next) => {
        if (!req.session.user) {
            return res.redirect("/login");
        }

        if (!roles.includes(req.session.user.role)) {
            return res.status(403).send("Access denied.");
        }

        next();
    };
}

// API Routes
app.use("/auth", authRoutes);
app.use("/tickets", ticketRoutes);
app.use("/admin", adminRoutes);
app.use("/shifts", shiftRoutes);

// Home
app.get("/", (req, res) => {
    if (!req.session.user) {
        return res.redirect("/login");
    }

    res.redirect("/dashboard");
});

// Login Page
app.get("/login", async (req, res) => {
    const hasAdmin = await User.hasAdmin();
    res.render("login", {
        hasAdmin,
        adminSetupAvailable: Boolean(process.env.ADMIN_SETUP_TOKEN) && !hasAdmin
    });
});

app.get("/profile", requirePageLogin, (req, res) => {
    res.render("profile", { user: req.session.user });
});

// Registration Page
app.get("/register", (req, res) => {
    res.render("register");
});

app.get("/setup-admin", async (req, res) => {
    if (!process.env.ADMIN_SETUP_TOKEN || await User.hasAdmin()) {
        return res.status(404).send("Admin setup is unavailable.");
    }

    res.render("setup-admin");
});

// Role-Based Dashboard Redirect
app.get("/dashboard", requirePageLogin, (req, res) => {
    const role = req.session.user.role;

    if (role === "admin") {
        return res.redirect("/admin-dashboard");
    }

    if (role === "technician") {
        return res.redirect("/technician-dashboard");
    }

    return res.render("dashboard");
});

// Staff Pages
app.get(
    "/submit-ticket",
    requirePageRole("staff"),
    (req, res) => {
        res.render("submit-ticket");
    }
);

app.get(
    "/my-tickets",
    requirePageRole("staff"),
    (req, res) => {
        res.render("my-tickets");
    }
);

app.get("/assigned-tickets", requirePageRole("technician"), (req, res) => {
    res.render("assigned-tickets");
});

app.get(
    "/technician-shifts",
    requirePageRole("admin", "technician"),
    (req, res) => {
        res.render("technician-shifts", { user: req.session.user });
    }
);

app.get(
    "/technician-calendar",
    requirePageRole("technician"),
    (req, res) => {
        res.render("technician-calendar");
    }
);

// Technician Dashboard
app.get(
    "/technician-dashboard",
    requirePageRole("technician"),
    (req, res) => {
        res.render("technician-dashboard");
    }
);

// All Tickets Page
app.get(
    "/all-tickets",
    requirePageRole("admin"),
    (req, res) => {
        res.render("all-tickets");
    }
);

// Ticket Details Page
app.get(
    "/ticket-view/:id",
    requirePageLogin,
    (req, res) => {
        res.render("ticket-details", {
            user: req.session.user
        });
    }
);

// Admin Dashboard
app.get(
    "/admin-dashboard",
    requirePageRole("admin"),
    (req, res) => {
        res.render("admin-dashboard");
    }
);

// User Management
app.get(
    "/users",
    requirePageRole("admin"),
    (req, res) => {
        res.render("users");
    }
);

// Overdue Tickets Page
app.get(
    "/overdue-tickets",
    requirePageRole("admin"),
    (req, res) => {
        res.render("overdue-tickets");
    }
);

// Reports
app.get(
    "/reports",
    requirePageRole("admin"),
    (req, res) => {
        res.render("reports");
    }
);


// System Architecture Page
app.get("/architecture", (req, res) => {
    res.render("architecture");
});


// 404 Handler
app.use((req, res) => {
    res.status(404).send("Page not found!");
});

// Start Server
db.ready.then(() => {
    app.listen(PORT, () => {
        console.log(`IT Help Desk Server running at http://localhost:${PORT}`);
    });
}).catch(error => {
    console.error("Database initialization failed:", error);
    process.exitCode = 1;
});
