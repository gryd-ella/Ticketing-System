# IT Help Desk Ticketing System

## Project Overview

The **IT Help Desk Ticketing System with Response-Time Tracking** is a web-based application developed to help organizations manage IT support requests efficiently.

The system allows staff members to submit IT-related concerns as tickets, technicians to respond to and resolve assigned tickets, and administrators to monitor ticket activity and support performance.

It helps prevent support requests from getting buried in chat messages by organizing them in one centralized system.

## Features

### Staff
- Register and log in to the system.
- Submit IT support tickets.
- Select ticket category and priority.
- View submitted tickets.
- Monitor ticket status.
- View response and resolution times.

### Technician
- Log in to the technician dashboard.
- View assigned tickets.
- View ticket details.
- Add response notes.
- Update ticket status.
- Track first response and resolution time.
- View ticket history.

### Administrator
- Access the admin dashboard.
- View all submitted tickets.
- Assign and reassign technicians.
- Manage user accounts.
- Monitor ticket status.
- Generate response-time reports.
- Filter reports by ticket status.
- Search tickets by subject.

## Technologies Used

- **Node.js** – JavaScript runtime environment
- **Express.js** – Web application framework
- **SQLite** – Database management
- **EJS** – View templating engine
- **Tailwind CSS** – User interface styling
- **Chart.js** – Data visualization
- **bcryptjs** – Password hashing
- **express-session** – User session management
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

## Deploying on Render

This repository includes a Render Blueprint (`render.yaml`) configured for the Free Node.js web service. To deploy:

1. Push the repository to GitHub and create a new **Blueprint** in Render using that repository.
2. Deploy the Blueprint. Render generates `SESSION_SECRET`; the app creates the SQLite database and its directory on startup.
3. In Render's **Environment** settings, reveal the generated `ADMIN_SETUP_TOKEN`.
4. Visit `https://<your-service>.onrender.com/setup-admin`, enter your account details and setup token, then sign in.

The admin setup page is available only while no admin account exists and requires the secret `ADMIN_SETUP_TOKEN`. The Free service uses an ephemeral filesystem, so SQLite users and tickets can be lost when the service restarts or redeploys. Free services can also spin down after inactivity; after a database reset, repeat the admin setup. Use this setup for demos or testing, not for important data.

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
│   └── Ticket.js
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
