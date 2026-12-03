# WorkSphere

### Multi-Tenant Project Management and Workflow Automation SaaS Platform

WorkSphere is a multi-tenant project management and workflow automation platform designed to help organizations manage teams, projects, milestones, tasks, and workflows from a centralized workspace.



Each organization operates within its own workspace, with role-based access and organization-scoped data.

---

## Key Features

- User authentication and JWT-based authorization
- Multi-tenant organization management
- Organization memberships and role-based access
- Team creation and team member management
- Project and milestone management
- Task and subtask management
- Task comments and attachments
- Notifications and activity logs
- Workflow rules and workflow execution tracking
- Analytics service
- Redis-based background job infrastructure
- Email integration using Brevo
- Docker-based development environment

## Technology Stack

| Layer            | Technology                      |
| ---------------- | ------------------------------- |
| Frontend         | Next.js, React, TypeScript      |
| Styling          | Tailwind CSS                    |
| Backend          | Node.js, Express.js, TypeScript |
| Analytics        | Python, FastAPI                 |
| Database         | PostgreSQL                      |
| Queue / Cache    | Redis, BullMQ                   |
| Authentication   | JWT                             |
| Email            | Brevo                           |
| Containerization | Docker, Docker Compose          |
| Deployment       | Vercel, Render                  |
| Version Control  | Git, GitHub                     |

## System Architecture
```
                    WorkSphere
                        |
              Next.js Frontend
                   Port 3000
                        |
                Express Backend
                   Port 5000
                        |
          +-------------+-------------+
          |             |             |
      PostgreSQL      Redis       FastAPI
       Port 5432     Port 6379    Port 8001
                        |
                  BullMQ Worker
```

## Project Modules

### 1. Authentication

- User registration and login
- JWT-based authentication
- Password reset functionality
- Email delivery integration

### 2. Organizations

- Organization creation and management
- Organization memberships
- Organization-specific data access

### 3. Teams

- Create and manage teams
- Assign organization members to teams
- Manage team memberships

### 4. Projects and Milestones

- Create and manage projects
- Track project status and priority
- Create project milestones
- Track milestone due dates

### 5. Tasks and Subtasks

- Create and manage tasks
- Assign tasks
- Track task status
- Create subtasks

### 6. Collaboration

- Task comments
- File attachments
- Notifications
- Activity tracking

### 7. Workflow Automation

- Workflow rules
- Workflow execution records
- Background processing infrastructure

### 8. Analytics

- Separate FastAPI analytics service
- Analytics API health endpoint
- Analytics processing infrastructure

## User Roles

The platform supports the following role categories:

- Platform Administrator
- Organization Owner
- Project Manager
- Team Member
- Auditor

Access to organization and project resources is intended to be controlled through role-based permissions and tenant-scoped authorization.

## Database

WorkSphere uses PostgreSQL as its primary database.



The current database includes tables for:

- Users
- Organizations
- Organization memberships
- Organization invitations
- Teams and team members
- Projects and milestones
- Tasks and subtasks
- Task comments and attachments
- Notifications
- Activity logs
- Workflow rules and executions
- Password reset tokens

## Local Development Setup

### Prerequisites

- Node.js
- Docker Desktop
- Git
- PostgreSQL-compatible database environment

### 1. Clone the repository
```
git clone https://github.com/arnav-1208/WorkSphere.git
cd WorkSphere
```

### 2. Configure environment variables

Configure the required environment variables in:
```
backend/.env
```

Set the database, authentication, frontend, Redis, email, and service configuration values required by your environment.



Do not commit `.env` files, passwords, API keys, or other secrets to GitHub.

### 3. Start the application with Docker Compose
```
docker compose --env-file backend/.env up -d --build
```

### 4. Check running containers
```
docker compose --env-file backend/.env ps
```

### 5. Stop the application
```
docker compose down
```

## Local Service URLs

| Service          | URL                                                          |
| ---------------- | ------------------------------------------------------------ |
| Frontend         | [http://localhost:3000](http://localhost:3000)               |
| Backend API      | [http://localhost:5000](http://localhost:5000)               |
| Backend Health   | [http://localhost:5000/health](http://localhost:5000/health) |
| Analytics        | [http://localhost:8001](http://localhost:8001)               |
| Analytics Health | [http://localhost:8001/health](http://localhost:8001/health) |

## Testing and Verification

The following basic checks have been performed in the local Docker environment:

- Docker containers started successfully.
- Frontend application routes were checked.
- Backend health endpoint responded successfully.
- Analytics health endpoint responded successfully.
- PostgreSQL connectivity was verified.
- Redis connectivity was verified.
- Organization and team creation were tested.
- Team member assignment was tested.
- Project and milestone creation were tested.
- Task and subtask creation were tested.
- Comments and attachments were tested.

### Remaining Verification

The following areas require further end-to-end testing:

- Complete role-based access control validation
- Multi-tenant data isolation and security
- Workflow automation execution
- Notification delivery
- Activity log verification
- Analytics functionality
- Real-time updates
- Background worker job processing
- Brevo password-reset email delivery
- Automated test suite and production build

**Known issue:** Brevo SMTP currently reports `525 5.7.1 Unauthorized IP address` during password-reset email delivery. The Brevo account's authorized IP configuration and SMTP connectivity need to be verified.



The checks above represent development verification, not a claim that every module or assessment is fully complete.

## Deployment

The project has been configured for deployment using:

- Vercel for the frontend
- Render for backend services

Production deployment requires the correct environment variables, database configuration, service URLs, and security settings.

## Repository

GitHub: [https://github.com/arnav-1208/WorkSphere](https://github.com/arnav-1208/WorkSphere)

## Project Objective

The objective of WorkSphere is to provide organizations with a centralized, scalable, and secure platform for managing projects, teams, tasks, milestones, and workflow operations.

---

**WorkSphere — Manage Work. Connect Teams. Deliver Projects.**
