# CodeMind AI

CodeMind AI is a full-stack AI-powered developer workspace built with React, Node.js, Express, MongoDB, Groq AI, Monaco Editor, and Tailwind CSS.

It helps developers review code, solve errors, refactor applications, analyze complexity, chat with AI, and manage reports inside a modern SaaS-style interface.

---

# Live Deployment

## Frontend

https://code-mind-ai-rho.vercel.app

## Backend API

https://codemind-ai-3gd7.onrender.com

## GitHub Repository

https://github.com/riddhi191203/CodeMind-AI

---

# Features

**AI tools**
- Code review with a quality score, security risks and suggestions
- Error solver, refactoring engine and complexity analyzer with a Big-O chart
- Code translator between nine languages, with notes on behaviour differences
- Automatic language detection when you paste code
- Streaming chat that keeps conversation context, with a stop button
- Monaco editor with code execution (JDoodle)

**Workspace**
- Dashboard built from your own data: score trend, languages and tools used
- Report page with a side-by-side code diff
- Public share links that can be revoked at any time
- Search, filter, compare, download (Markdown / PDF) and delete reports

**Security**
- Password policy, bcrypt hashing and one-time emailed reset links
- Changing or resetting a password signs out every other session
- Per-user rate limits on AI and code execution, stricter limits on sign-in
- Input validation on auth routes; shared reports never expose the owner
- Account deletion removes all of the user's reports

---

# Architecture

```mermaid
flowchart LR
  A[React + Vite<br/>Vercel] -->|JWT / REST + streaming| B[Express API<br/>Render]
  B --> C[(MongoDB Atlas)]
  B --> D[Groq LLM]
  B --> E[JDoodle]
  B --> F[Brevo email]
```

---

# Tests

```bash
# API: unit + integration tests on an in-memory MongoDB
cd server && npm test

# Browser: start the API and `npm run dev` first
cd client && npx playwright install chromium
npm run test:e2e
```

The signed-in browser test runs only when `E2E_EMAIL` and `E2E_PASSWORD` are set.
`E2E_BASE_URL` and `E2E_API_URL` override the default local addresses.
It calls the real AI service and removes the reports it creates.

GitHub Actions runs the API tests, lint and build on every push.

---

# Supported Languages

- JavaScript
- TypeScript
- Python
- Java
- C++
- C
- Go
- Rust
- PHP

---

# Tech Stack

## Frontend

- React.js
- Vite
- Tailwind CSS
- Framer Motion
- Monaco Editor
- React Markdown
- Axios
- React Router DOM
- Lucide React

---

## Backend

- Node.js
- Express.js
- MongoDB
- Mongoose
- JWT Authentication
- Groq AI SDK
- Multer
- bcrypt.js

---

# Project Structure

```txt
CodeMind-AI/
│
├── client/     React + Vite Frontend
│
└── server/     Express + MongoDB Backend
```

---

# Installation

## Clone Repository

```bash
git clone https://github.com/riddhi191203/CodeMind-AI.git

cd CodeMind-AI
```

---

# Backend Setup

## Install Dependencies

```bash
cd server

npm install
```

---

## Create `.env`

```env
PORT=5000

MONGO_URI=your_mongodb_connection_string

JWT_SECRET=your_jwt_secret

GROQ_API_KEY=your_groq_api_key

GROQ_MODEL=openai/gpt-oss-120b

# Code execution (https://www.jdoodle.com/compiler-api)
JDOODLE_CLIENT_ID=your_client_id
JDOODLE_CLIENT_SECRET=your_client_secret

CLIENT_URL=https://code-mind-ai-rho.vercel.app

# Password reset emails (https://www.brevo.com)
BREVO_API_KEY=your_brevo_api_key
EMAIL_FROM=your_verified_sender@example.com
```

---

## Run Backend

```bash
npm run dev
```

Backend runs on:

```txt
http://localhost:5000
```

---

# Frontend Setup

## Install Dependencies

```bash
cd client

npm install
```

---

## Create `.env`

```env
VITE_API_URL=https://codemind-ai-3gd7.onrender.com
```

---

## Run Frontend

```bash
npm run dev
```

Frontend runs on:

```txt
http://localhost:5173
```

---

# Main API Routes

## Authentication Routes

```txt
POST   /api/auth/register
POST   /api/auth/login
GET    /api/auth/profile
PUT    /api/auth/profile
POST   /api/auth/forgot-password
PUT    /api/auth/reset-password/:token
PUT    /api/auth/password
DELETE /api/auth/account
```

---

## AI Review Routes

```txt
POST   /api/review/analyze
POST   /api/review/error-solver
POST   /api/review/refactor
POST   /api/review/complexity
POST   /api/review/format
POST   /api/review/translate
```

---

## Reports Routes

```txt
GET      /api/review/history
GET      /api/review/:id
DELETE   /api/review/:id
POST     /api/review/compare
GET      /api/review/stats
POST     /api/review/:id/share
DELETE   /api/review/:id/share
GET      /api/review/shared/:shareId   (public)
```

---

## Chat Route

```txt
POST   /api/chat
```

---

# Deployment

## Frontend Deployment

- Vercel

## Backend Deployment

- Render

## Database

- MongoDB Atlas

---

# Build Commands

## Frontend Build

```bash
npm run build
```

---

## Backend Syntax Check

```bash
node --check server.js
```

---

# Environment Variables

## Server

```env
PORT=
MONGO_URI=
JWT_SECRET=
GROQ_API_KEY=
GROQ_MODEL=
CLIENT_URL=
```

---

## Client

```env
VITE_API_URL=
```

---

# Local Development

## Start Backend

```bash
cd server
npm run dev
```

---

## Start Frontend

```bash
cd client
npm run dev
```

---

# Author

## Riddhi Jain

CodeMind AI — AI Engineering Workspace for intelligent code analysis, debugging, optimization, and developer productivity.

---

# License

MIT License