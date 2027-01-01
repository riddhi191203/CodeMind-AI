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

# Screenshots

![Dashboard with recent activity, saved reports and daily usage](docs/screenshots/dashboard.png)

| Code translator | Side-by-side diff |
|---|---|
| ![Translating Python to JavaScript](docs/screenshots/translator.png) | ![Comparing original and generated code](docs/screenshots/code-diff.png) |

---

# Features

**AI tools**
- Code review with a quality score, security risks and suggestions
- Error solver, refactoring engine and complexity analyzer with a Big-O chart
- Code translator between nine languages, with notes on behaviour differences
- Automatic language detection when you paste code
- Streaming chat that keeps conversation context, with a stop button
- Monaco editor with code execution (JDoodle)
- Command palette (Ctrl K or ⌘K) to jump to any page, and a collapsible sidebar

**Workspace**
- Projects (off by default): upload a ZIP and browse it in Monaco; dependencies, binaries and secret files are left out
- Search a project's code and ask questions about it; answers cite files and lines, and citations are checked
- Dashboard built from your own data: score trend, languages and tools used
- Report page with a side-by-side code diff
- Public share links that can be revoked at any time
- Search, filter, compare, download (Markdown / PDF) and delete reports

**Security**
- Password policy, bcrypt hashing and one-time emailed reset links
- New accounts confirm their email before using AI, code running or uploads
- Daily limits per user and for the whole app
- Changing or resetting a password signs out every other session
- Per-user rate limits on AI and code execution, stricter limits on sign-in
- Input validation and size limits on every write route; shared reports never expose the owner
- Content-Security-Policy on the frontend; images named in AI output are never loaded
- Structured logs that leave out tokens, query strings and reset links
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

# Client: unit tests
cd client && npm test

# Browser: start the API and `npm run dev` first
cd client && npx playwright install chromium
npm run test:e2e
```

The signed-in browser test runs only when `E2E_EMAIL` and `E2E_PASSWORD` are set.
`E2E_BASE_URL` and `E2E_API_URL` override the default local addresses.
It calls the real AI service and removes the reports it creates.

GitHub Actions runs the API and client tests, lint and build on every push.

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
- React Flow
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
- Tree-sitter (WebAssembly)
- Zod
- Pino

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

```bash
cd server
npm install
```

Create `server/.env`:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=a_long_random_string
CLIENT_URL=http://localhost:5173

GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-120b
# Turns on projects. Set VITE_ENABLE_PROJECTS=true for the client too.
ENABLE_PROJECTS=true
# Optional: debug, info (default), warn, error or silent
LOG_LEVEL=info

# Optional GitHub import; all six are needed (see "GitHub import" below)
GITHUB_APP_ID=
GITHUB_APP_SLUG=
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
GITHUB_PRIVATE_KEY=
GITHUB_WEBHOOK_SECRET=

# Code execution (https://www.jdoodle.com/compiler-api)
JDOODLE_CLIENT_ID=your_client_id
JDOODLE_CLIENT_SECRET=your_client_secret

# Password reset emails (https://www.brevo.com)
BREVO_API_KEY=your_brevo_api_key
EMAIL_FROM=your_verified_sender@example.com

# Optional daily limits (defaults shown) and the cap on all stored project text
DAILY_AI_PER_USER=25
DAILY_AI_TOTAL=200
DAILY_RUNS_PER_USER=10
DAILY_RUNS_TOTAL=200
DAILY_UPLOADS_PER_USER=10
DAILY_UPLOADS_TOTAL=50
# Source text across all projects; the database uses about 4x this with the search index
MAX_TOTAL_PROJECT_MB=75
# How much code is sent with each project question, in characters
ASK_CONTEXT_CHARS=12000
# The same for debugging and for pull request review
DEBUG_CONTEXT_CHARS=12000
PR_CONTEXT_CHARS=12000
```

```bash
npm run dev      # http://localhost:5000
```

---

# Frontend Setup

```bash
cd client
npm install
```

Create `client/.env`:

```env
VITE_API_URL=http://localhost:5000
VITE_ENABLE_PROJECTS=true
```

```bash
npm run dev      # http://localhost:5173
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
POST   /api/auth/verify-email
POST   /api/auth/resend-verification
GET    /api/auth/usage
```

Email confirmation is required only when `BREVO_API_KEY`, `EMAIL_FROM` and `CLIENT_URL`
are all set. Accounts created before it existed stay confirmed.
Daily limits count successful requests and reset at midnight UTC.

---

## AI Review Routes

```txt
POST   /api/review/analyze
POST   /api/review/error-solver
POST   /api/review/refactor
POST   /api/review/complexity
POST   /api/review/format
POST   /api/review/translate
GET    /api/review/languages           (public)
POST   /api/editor/run                 runs code with JDoodle
```

---

## Reports Routes

```txt
GET      /api/review/history
GET      /api/review/:id
GET      /api/review/:id/download
DELETE   /api/review/:id
POST     /api/review/compare
GET      /api/review/stats
POST     /api/review/:id/share
DELETE   /api/review/:id/share
GET      /api/review/shared/:shareId   (public)
```

---

## Limits

| Input | Maximum |
|---|---|
| Code to analyze or translate | 14,000 characters |
| Code to run | 50,000 characters |
| Notes / error message / stack trace | 2,000 / 4,000 / 8,000 characters |

Longer input is rejected, never cut.

`GET /api/review/history` accepts `search`, `mode`, `language`, `limit` (1-50) and `cursor`
(the `nextCursor` of the previous page). Without `limit` it returns every report.

`GET /health` returns 200 when the API can reach the database.

---

## Project Routes

Available when `ENABLE_PROJECTS=true`. A project is visible only to its owner.

```txt
GET      /api/projects
POST     /api/projects
GET      /api/projects/:id            status and progress
PATCH    /api/projects/:id
DELETE   /api/projects/:id
POST     /api/projects/:id/upload     ZIP, field name "archive"
GET      /api/projects/:id/tree
GET      /api/projects/:id/file?path=   with symbols, imports and importers
GET      /api/projects/:id/search?q=
GET      /api/projects/:id/architecture?depth=   folder graph, cycles, coupling
POST     /api/projects/:id/ask          streams one JSON event per line
POST     /api/projects/:id/debug        cause and suggested patch for an error
GET      /api/projects/:id/debug        earlier bugs; DELETE /:sessionId removes one
GET      /api/projects/:id/docs         which documents exist and are out of date
POST     /api/projects/:id/docs/:kind   write: overview, onboarding, api or reference
PUT      /api/projects/:id/docs/:kind   save an edit; GET reads it
GET      /api/projects/:id/tests        files that can be tested; /file?path= for one
POST     /api/projects/:id/tests        write tests for one file
POST     /api/projects/:id/tests/fix    correct a written test that failed
POST     /api/projects/:id/debug/:sessionId/test   write a test for a suggested fix
GET      /api/projects/:id/runs         earlier test runs; /runs/setup and /runs/:runId
POST     /api/projects/:id/runs         run a test or check a fix on GitHub
GET      /api/projects/:id/conversations
GET      /api/projects/:id/conversations/:conversationId
DELETE   /api/projects/:id/conversations/:conversationId
```

### GitHub import

Projects can be imported from GitHub and follow their default branch. It needs a GitHub App
(GitHub > Settings > Developer settings > GitHub Apps > New GitHub App):

| Setting | Value |
| --- | --- |
| Callback URL | `<client address>/github/callback` |
| Request user authorization (OAuth) during installation | On |
| Webhook URL | `<API address>/api/webhooks/github`, content type JSON |
| Webhook secret | A long random string |
| Repository permissions | Contents: read-only, Metadata: read-only, Pull requests: read and write, Actions: read and write (only for running tests) |
| Subscribe to events | Push |

Then set the six `GITHUB_*` variables on the API. `GITHUB_PRIVATE_KEY` takes the whole `.pem`
file, or the same in base64. The client needs no settings.

- No GitHub token is stored. Each import and sync uses a short-lived installation token, after
  checking that the connected person can still see the repository.
- A push queues a sync; only files whose contents changed are indexed again.
- A sleeping free server can miss a push. The Sync button on the project fetches the latest code.

```txt
GET      /api/github/status
GET      /api/github/connect-url
POST     /api/github/connect             finishes linking, from the client's callback page
DELETE   /api/github/connection
GET      /api/github/repositories?installationId=&page=
POST     /api/github/import
POST     /api/github/projects/:id/sync
POST     /api/webhooks/github            signed by GitHub
GET      /api/github/projects/:id/pulls
GET      /api/github/projects/:id/pulls/:number
POST     /api/github/projects/:id/pulls/:number/review     writes a draft
POST     /api/github/projects/:id/pulls/:number/publish    posts the chosen comments
```

### Pull request review

For imported repositories. The AI writes a draft from the diff; nothing is posted until the user
chooses comments and confirms. Reviews are posted as comments only, never as an approval or a
request for changes, and posting needs write access to the repository.

- One review is one AI request. Whole files are added until `PR_CONTEXT_CHARS` (default 12000)
  is reached; files left out are listed.
- A comment is kept only if it can be tied to a line in the diff.
- If the pull request changes after the draft, it has to be reviewed again before posting.

### Debugging

Paste an error, stack trace or log. The files and lines it names are matched to the project without
AI, repeated log errors are grouped, and the AI suggests a cause and edits. Each edit must match the
file exactly once, is checked for new syntax errors and is offered as a patch for `git apply`.

Nothing is run, so every fix is labelled **suggested, not verified**. A bug allows five attempts and a
project keeps its latest 20. Pasted text has common key formats removed before it is sent or stored.

### Documentation

| Document | How it is made |
| --- | --- |
| API routes | From the code, including prefixes added with `app.use`. No AI |
| Code reference | Functions and classes with their first line. No AI |
| Overview, Onboarding | One AI request each, from file names, package details, settings, routes and README |

Names the AI writes that are nowhere in the project are marked in the text; check the rest before
publishing. Documents can be edited, copied and downloaded, and show which files changed since they
were written. Writing again replaces edits.

### Test generation

Choose a file (and, if it is long, which functions). The framework and the place for the new file are
taken from the project: the nearest `package.json` and existing tests for JavaScript and TypeScript,
with pytest or unittest, Go, Rust, JUnit and PHPUnit for the others.

Tests are **not run**. CodeMind checks syntax, and for JavaScript and TypeScript that imports
resolve, imported names are exported and packages are listed. A test can pass these checks and still
expect the wrong value, so run it and review any failure. Each file costs one AI request.

### Running tests

For projects imported from GitHub, with JavaScript, TypeScript (node:test, Jest, Vitest, Mocha) or Python (pytest, unittest) tests. Nothing runs on the CodeMind server: the test is sent to a workflow in your own repository, on your GitHub Actions minutes.

1. Give the GitHub App the **Actions: Read and write** repository permission, and accept it on each installation.
2. Add `.github/workflows/codemind-tests.yml` to the default branch (the app shows the file and a link that adds it).
3. Press **Run on GitHub** under a written test, or **Run before and after** under a suggested fix.

If a written test fails, **Fix this test** sends the failure back to the AI. It corrects the test only when the test is at fault; when the code looks wrong, it says so and leaves the test alone.

A fix is shown as verified only when a test fails without the change and passes with it. The job has a read-only token and no secrets, but it does have network access, so read the test before running it. Running needs write access to the repository. Coverage is not reported.

### Architecture view

Built from the same imports, with no AI calls: a diagram of which folders import which (also
copyable as Mermaid), circular imports with one example loop each, and the most connected files.
Only JavaScript, TypeScript and Python imports are followed. Type-only and on-demand imports count,
so a reported cycle may not cause a problem when the code runs.

### How answers are grounded

Files are parsed with Tree-sitter (JavaScript, TypeScript, Python, Java, Go, Rust, PHP, C and C++);
other text files are searched as plain text. Imports are linked for JavaScript, TypeScript and Python.
Search matches words in the code, including the parts of `camelCase` names. It does not understand
synonyms, so questions that use the code's own words work best. The model gets only the retrieved
pieces; citations to anything else, and file names that don't exist, are flagged.

Limits: 5 projects per user; a ZIP of 25 MB; 2,000 source files and 10 MB of text per project;
200 KB per file. Uploads are processed by a job queue in MongoDB that runs inside the API.

---

## Workspace

- **Snippets:** save code from the editor, then reopen it, send it to Code Review, copy or delete it. Up to 50 per account, 20,000 characters each. Saving uses no AI and no daily limit.
- **Activity:** the 30 latest reports, snippets, questions, debugging sessions, documents, test drafts and pull request reviews, each linking back to where it lives.
- **Editor settings:** theme, font size and line wrapping, kept in the browser.

| Method | Route | What it does |
|---|---|---|
| GET, POST | `/api/snippets` | List (without code), or save one |
| GET, PUT, DELETE | `/api/snippets/:id` | Read, change or delete one |
| GET | `/api/activity` | Latest work across the tools |

## Chat Route

```txt
POST   /api/chat
```

---

# Deployment

| Part | Host | Settings |
|---|---|---|
| Frontend | Vercel | Root `client`, set `VITE_API_URL` to the API address |
| API | Render | Root `server`, start `npm start`, set the server variables above with `CLIENT_URL` as the frontend address |
| Database | MongoDB Atlas | Used through `MONGO_URI` |

---

If the API address changes, update `connect-src` in `client/vercel.json` as well,
or the browser will block the requests.

---

# Author

## Riddhi Jain

CodeMind AI — AI Engineering Workspace for intelligent code analysis, debugging, optimization, and developer productivity.

---

# License

[MIT](LICENSE)
