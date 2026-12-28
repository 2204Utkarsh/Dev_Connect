# DevConnect 2.0

[![DevConnect CI](https://github.com/2204Utkarsh/Dev_Connect/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/2204Utkarsh/Dev_Connect/actions/workflows/ci.yml)

A full-stack, real-time developer networking and collaboration platform that enables developers to connect, share knowledge, discover projects, and collaborate within a unified community.

[Live Demo](https://devconnect-hazel.vercel.app/) · [API Documentation](https://dev-connect-api-2taz.onrender.com/docs) · [Report an Issue](https://github.com/2204Utkarsh/Dev_Connect/issues)

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express.js](https://img.shields.io/badge/Express.js-000000?style=for-the-badge&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-010101?style=for-the-badge&logo=socketdotio&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)

## Overview

DevConnect is designed to bring professional networking, community discussions, project collaboration, and real-time communication together in a single platform for developers.

Built using the MERN stack, the application combines REST APIs, WebSocket-based communication, session management, and a responsive frontend.

## Application Screenshots

### Developer Feed

![Developer Feed](docs/screenshots/feed.png)

### Developer Profile

![Developer Profile](docs/screenshots/profile.png)

### Project Collaboration

![Project Collaboration](docs/screenshots/projects.png)

### Developer Network

![Developer Network](docs/screenshots/network.png)

### Communities

![Communities](docs/screenshots/communities.png)

### Admin Dashboard

![Admin Dashboard](docs/screenshots/admin.png)

### Authentication

![Login Page](docs/screenshots/login.png)

## Key Features

### Developer Networking

- Customizable developer profiles
- Developer discovery
- Follow and connection requests
- Profile privacy controls

### Content and Community

- Create posts, discussions, resources, and projects
- Likes, bookmarks, voting, and nested comments
- Community-based discussions
- Trending content

### Project Collaboration

- Discover and publish projects
- Submit applications and invite collaborators
- Manage collaboration requests

### Real-Time Communication

- Private messaging powered by Socket.IO
- Online presence indicators
- Typing indicators
- Real-time notifications and read status

### Authentication and Security

- JWT-based authentication
- Revocable user sessions
- Role-based access control
- Protected API endpoints

### Administration

- User and role management
- Content moderation
- Report management
- Platform statistics

### Optional Integrations

- Google and GitHub OAuth
- Cloudinary image uploads
- SMTP-based email verification and password recovery

Optional integrations require additional configuration.

## Technology Stack

| Layer             | Technologies                     |
| ----------------- | -------------------------------- |
| Frontend          | React, Vite, Redux, Tailwind CSS |
| Backend           | Node.js, Express.js              |
| Database          | MongoDB Atlas, Mongoose          |
| Communication     | Socket.IO, REST API              |
| Authentication    | JWT, Role-Based Access Control   |
| API Documentation | Swagger, OpenAPI                 |
| Frontend Hosting  | Vercel                           |
| Backend Hosting   | Render                           |
| Version Control   | Git, GitHub                      |

## System Architecture

```mermaid
flowchart TD
    U[User] --> F[React Frontend - Vercel]
    F <-->|REST API| B[Express Backend - Render]
    F <-->|WebSocket| S[Socket.IO]
    S --- B
    B --> M[(MongoDB Atlas)]
    B --> A[Authentication and Authorization]
    B -.-> C[Cloudinary - Optional]
    B -.-> E[OAuth and Email - Optional]
```

## Project Structure

```text
Dev_Connect/
├── client/              # React frontend
├── server/              # Node.js and Express backend
├── docs/                # Project documentation
├── FEATURE_STATUS.md    # Feature status and limitations
├── VERIFICATION.md      # Verification documentation
├── render.yaml          # Backend deployment configuration
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites

- Node.js 20 or higher
- npm
- MongoDB connection URI
- Git

### Clone the Repository

```bash
git clone https://github.com/2204Utkarsh/Dev_Connect.git
cd Dev_Connect
```

### Backend Setup

```bash
cd server
npm ci
```

Create a `.env` file using `server/.env.example` as a template and configure the required environment variables.

```bash
npm run dev
```

Backend runs at `http://localhost:4000`.

### Frontend Setup

Open another terminal from the project root:

```bash
cd client
npm ci
```

Configure the environment variables using `client/.env.example`.

```bash
npm run dev
```

Frontend runs at `http://localhost:5173`.

Never commit environment files containing credentials.

## API Documentation

The backend provides REST APIs for authentication, networking, content, communities, messaging, notifications, and administration.

Swagger UI is available at:

```text
http://localhost:4000/docs
```

## Testing

Backend unit tests:

```bash
cd server
npm test
```

Frontend build verification:

```bash
cd client
npm run build
```

For API smoke testing and additional verification instructions, see the existing project documentation. Use a disposable test database for smoke tests.

## Deployment

| Service  | Platform      |
| -------- | ------------- |
| Frontend | Vercel        |
| Backend  | Render        |
| Database | MongoDB Atlas |

**Live application:** https://devconnect-hazel.vercel.app/

Initial backend requests may take longer when the hosting service is cold-starting.

## Future Improvements

- Automated CI/CD testing
- Improved application monitoring
- Expanded integration and end-to-end testing
- Distributed WebSocket infrastructure
- Further security and performance improvements

## Additional Documentation

- [Setup and Upgrade Guide](docs/SETUP_AND_UPGRADE.md)
- [Feature Status](FEATURE_STATUS.md)
- [Verification](VERIFICATION.md)

DevConnect is a portfolio project and is not an independently audited production system.

## Author

**Utkarsh Khandelwal**

B.Tech Computer Science and Engineering

[GitHub Profile](https://github.com/2204Utkarsh)
