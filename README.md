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

This repository includes a Render Blueprint (`render.yaml`). To deploy:

1. Push the repository to GitHub and create a new **Blueprint** in Render using that repository.
2. Keep the configured **Starter** web service plan; the Blueprint attaches a persistent disk at `/var/data` for the SQLite database.
3. Deploy. Render generates `SESSION_SECRET` and sets `DATABASE_PATH` automatically.
4. In the deployed service's Shell, run `node scripts/createAccounts.js` and create the initial admin account.

The persistent disk is required to keep users and tickets between deploys and restarts. The app creates its database directory and tables on startup. If you deploy without a persistent disk, SQLite data will be lost when Render replaces the service instance.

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
