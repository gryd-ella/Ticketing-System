# IT Help Desk Ticketing System

## Project Overview

The **IT Help Desk Ticketing System with Response-Time Tracking** is a web-based application developed to help organizations manage IT support requests efficiently.

The system allows staff members to submit IT-related concerns as tickets, technicians to respond to and resolve assigned tickets, and administrators to monitor ticket activity and support performance.

It helps prevent support requests from getting buried in chat messages by organizing them in one centralized system.

## Features

### Staff
- Register and log in to the system.
- Submit IT support tickets.
- Get a suggested ticket priority from the subject, category, and description, with an option to override it.
- View submitted tickets.
- Monitor ticket status.
- Exchange messages with the assigned technician from ticket details.
- View response and resolution times.
- Add a phone number to their profile for click-to-call support.

### Technician
- Log in to the technician dashboard.
- View assigned tickets.
- View ticket details.
- Exchange messages with ticket requesters.
- Update ticket status.
- Track first response and resolution time.
- View ticket history.
- Email requesters, call them from ticket details, and view assigned shifts.

### Administrator
- Access the admin dashboard.
- View all submitted tickets.
- Assign and reassign technicians.
- Manage user accounts.
- Monitor ticket status.
- Generate response-time reports.
- Filter reports by ticket status.
- Search tickets by subject.
- Schedule recurring weekly and one-off technician shifts.
- Receive ticket notifications by email.

## Technologies Used

- **Node.js** – JavaScript runtime environment
- **Express.js** – Web application framework
- **SQLite** – Local development database
- **PostgreSQL** – Persistent production database via `DATABASE_URL`
- **pg** – PostgreSQL client
- **EJS** – View templating engine
- **Tailwind CSS** – User interface styling
- **Chart.js** – Data visualization
- **bcryptjs** – Password hashing
- **express-session** – User session management
- **Nodemailer** – SMTP email delivery
- **Jest and Supertest** – Testing tools

## User Roles

| Role | Description |
|---|---|
| Staff | Submits and monitors support tickets |
| Technician | Handles assigned tickets and updates their status |
| Admin | Manages users, tickets, assignments, and reports |

## Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/jeangamba055-gif/Ticketing_System.git
```

### 2. Open the Project Folder

```bash
cd "Ticketing _Node.js"
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Start the Application

```bash
npm run dev
```

### 5. Open the System

Visit the following address in your browser:

```text
http://localhost:3000
```

### Create the First Administrator

Regular registration creates staff or technician accounts, not administrators. In Codespaces or local development, run `node scripts/createAccounts.js` and enter `admin` for the role. Alternatively, add a private `ADMIN_SETUP_TOKEN` value to `.env`, restart the app, and visit `http://localhost:3000/setup-admin`. On Render, use the generated `ADMIN_SETUP_TOKEN` from the service's Environment settings. The setup page is disabled after the first admin is created.

## Deploying on Render

The Render Blueprint keeps the web service on the Free plan and connects it to an external PostgreSQL database:

1. Create a PostgreSQL database with a provider that allows connections from Render.
2. In Render, set the web service's `DATABASE_URL` environment variable to that database's connection string. Keep it private.
3. Deploy the Blueprint. It generates `SESSION_SECRET` and `ADMIN_SETUP_TOKEN`; production startup requires `DATABASE_URL` and will not silently fall back to temporary local storage.
4. Visit `https://<your-service>.onrender.com/setup-admin`, enter the generated setup token and create the first admin.

Render's Free web-service filesystem is temporary. Ticketing data is stored in PostgreSQL so it survives service restarts and redeploys; select a database provider/tier whose retention and backup policies meet your needs.

Local development continues to use SQLite by default. To import an existing local SQLite database into an empty PostgreSQL database, set `DATABASE_URL` and optionally `SQLITE_DATABASE_PATH`, then run:

```bash
node scripts/migrateSqliteToPostgres.js
```

The importer refuses to write into non-empty destination tables. A Render SQLite database that has already been lost after a restart cannot be recovered by this script.

Run the importer from a trusted machine that can reach both databases. The source defaults to `database/helpdesk.db`; set `SQLITE_DATABASE_PATH` to another SQLite file if needed. Run it before registering new users in PostgreSQL.

## Database Configuration

- Local development: omit `DATABASE_URL` to use `database/helpdesk.db`.
- Production: set `DATABASE_URL` to a PostgreSQL connection string. The application creates/updates its tables at startup.
- Never commit database credentials or add them directly to `render.yaml`; configure them in Render's Environment settings.

## Ticket Status

The system uses the following ticket statuses:

- **Open** – A newly submitted ticket awaiting action.
- **In Progress** – A technician has started handling the ticket.
- **Resolved** – The reported issue has been resolved.
- **Closed** – A completed ticket has been closed.

## Response-Time Tracking

The system records:

- **First Response Time** – The time between ticket submission and the technician's first response.
- **Resolution Time** – The time between ticket submission and ticket resolution.

Administrators can monitor these values through the Response-Time Reports page.

## Email and Technician Contact Setup

Configure SMTP delivery with environment variables; never commit SMTP credentials:

| Variable | Description |
|---|---|
| `EMAIL_HOST` | SMTP server hostname |
| `EMAIL_PORT` | SMTP port (defaults to `587`) |
| `EMAIL_SECURE` | Set to `true` for implicit TLS, otherwise `false` |
| `EMAIL_USER` / `EMAIL_PASS` | Optional SMTP credentials; set both or neither |
| `EMAIL_FROM` | Sender address shown on outgoing messages |

Requesters and assigned technicians can exchange messages in the ticket conversation. Messages are saved in the application and email notifications are sent to the other participant when SMTP is configured. If SMTP is unavailable, messages still save and the UI reports that the notification failed. Composed ticket emails require SMTP delivery to succeed. New-ticket notifications go to administrators; assignments and technician responses notify the relevant technician/requester. Users can add or update phone numbers through **Profile**; ticket details show click-to-call links when a number is available.

Admins manage recurring weekly and one-off technician shifts from **Technician Shifts**. Technicians can view their own schedules. Shift times are recorded as the organization's local wall-clock times.

## Project Structure

```text
Ticketing _Node.js/
│
├── config/
│   └── db.js
│
├── controllers/
│   ├── authController.js
│   ├── ticketController.js
│   └── adminController.js
│
├── database/
│   └── helpdesk.db
│
├── middleware/
│   └── auth.js
│
├── models/
│   ├── User.js
│   ├── Ticket.js
│   └── TechnicianShift.js
│
├── scripts/
│   ├── createAccounts.js
│   └── migrateSqliteToPostgres.js
│
├── public/
│   ├── css/
│   └── js/
│
├── routes/
│   ├── authRoutes.js
│   ├── ticketRoutes.js
│   └── adminRoutes.js
│
├── tests/
│
├── views/
│
├── server.js
├── package.json
└── README.md
```

## Project Purpose

This project was developed as part of the ELEC3 / CS-11 coursework to demonstrate the development of a web-based IT Help Desk Ticketing System with response-time tracking using Node.js.
