# CodeMind AI: UI/UX audit

Audited `main` at `89b7cb9`. No application code was changed.

## How this was checked

- Read the routes, layouts, pages, components and `index.css`.
- Ran the production build locally with an in-memory database and a fake AI and GitHub.
- Captured every screen at 1440, 1024, 390 and 360px; measured overflow and editor size at 1280 and 768 as well.
- Ran axe (WCAG 2 A/AA and best practices) on every screen at 1440 and 390px. Monaco's own markup was excluded.
- Ran the existing browser tests in `client/e2e`.

**Limits:** the signed-in live site was not inspected. Editor screenshots use the Light editor theme because the capture run selected it in Settings; the default is dark. No screen reader and no real phone were used.

## Summary

The base is sound: no horizontal page overflow at any of the six widths, no page errors, one shared layout, and a small set of shared classes (`.panel`, `.field`, `.btn`). The problems are consistency and space. In order of impact:

1. **The editor is squeezed.** The project code pane is 312px wide on a 1280px laptop.
2. **Chrome comes before work.** Titles appear twice, and tool controls push editors down the page.
3. **Each screen has its own styling**, so the product reads as several apps.
4. **AI output is hard to use:** code blocks have no copy button, and the chat box takes one line only.
5. **Accessibility gaps:** low-contrast text on 26 screens, unlabelled controls, and a mobile menu Escape does not close.

## 1. Existing screens and components

### Screens

| Route | Screen | Main file |
|---|---|---|
| `/` | Landing page | `LandingPage.jsx` |
| `/login`, `/register`, `/forgot-password`, `/reset-password/:token`, `/verify-email/:token` | Account | `Login`, `Register`, `PasswordReset`, `VerifyEmail` |
| `/share/:shareId` | Public report | `SharedReport.jsx` |
| `/dashboard` | Stats and tool links | `Dashboard.jsx` |
| `/history`, `/report/:id` | Saved reports, one report | `History.jsx`, `Report.jsx` |
| `/activity` | Recent work | `Activity.jsx` |
| `/reviewer` | Review, bug fix, explain, optimize | `Reviewer.jsx` |
| `/error-solver`, `/refactor`, `/complexity`, `/editor` | Tools and code runner | `ToolPages.jsx` (four pages in one file) |
| `/translate` | Translator | `Translator.jsx` |
| `/chat` | AI chat (not saved) | `Chat.jsx` |
| `/projects`, `/projects/:id` | Projects; Workspace, Debug, Tests, Architecture, Docs, Pull requests | `Projects.jsx`, `Project.jsx`, `components/projects/*` |
| `/snippets` | Saved code | `Snippets.jsx` |
| `/profile` | Settings | `Profile.jsx` |
| `/github/callback`, `*` | GitHub return, not found | |

**Not in the product:** a separate "code generation" tool (chat is the nearest thing), saved chat history, notifications, dialogs, tooltips, and an app-wide theme switch. Only the Monaco theme can be changed. The redesign should not imply any of these.

### How it is put together

- **Layout:** `MainLayout` = `Sidebar` (240px) + `Navbar` + content capped at 1400px.
- **State:** `AuthContext` only; each page keeps its own.
- **Data:** an Axios client in `api/api.js`; chat and project questions use `fetch` for streaming.
- **Monaco:** used in Reviewer, Editor, Translator, Project viewer and the report diff. Includes language detection on paste, cited-line highlighting, and theme, font size and wrap from Settings.
- **Styling:** Tailwind 4 utilities plus `.panel`, `.field`, `.btn` in `index.css`.

## 2. Current UI/UX problems

### Editor and workspace space

| Screen | Measurement |
|---|---|
| Project workspace, 1280×800 | Code pane **312×560**: sidebar 240 + files 260 + ask 380 take the rest |
| Project workspace, 1440×900 | Code pane 472×660 |
| Project workspace, 1024 and below | Files, Code and Ask become separate tabs |
| Code Review, 1440×900 | Editor starts 356px down; 578px wide |
| Code Review, 1280×800 | Editor 495px wide |
| Code Editor, 1440×900 | Editor starts 309px down with a fixed 700px height, so the page scrolls |

- No panel can be resized or collapsed, including the sidebar.
- Project pages stack a picker row, a view row and then panels before any code.

### Hierarchy and navigation

- The top bar repeats the page title ("Code Review" above "AI Code Review").
- "AI Tools" lists six items with equal weight; Settings sits under "Workspace".
- The dashboard is statistics plus a grid repeating the sidebar. It shows no projects, snippets or recent work, although the data already exists.
- On Saved Reports, the card title is a hidden "select for compare" button, not a link.
- Refactor has two "run" buttons: one in the header, one round unlabelled one between the panes.

### AI assistant and results

- The composer is a single-line input, so multi-line code cannot be typed and pasted code loses its layout.
- Chat code blocks have no copy button. Elsewhere "Copy" copies the whole report.
- A failed reply shows only a toast: no inline error and no retry.
- Large bubbles with avatars and shadows use space that long technical answers need.
- Project "Ask", Chat and report views render the same kind of content three ways.

### Feedback and states

- Loading is shown as spinners, bouncing dots, pulsing blocks or text depending on the screen.
- Empty states differ in size, icon and weight.
- Toasts cover the top bar on phones.

## 3. Inconsistent design patterns

| Pattern | Now |
|---|---|
| Colour | 29 different hex values written into components (68 uses), plus Tailwind palettes: violet, indigo, emerald, rose, amber, sky |
| Corner radius | Seven values from `rounded` to `rounded-3xl` |
| Text size | 11 sizes; page titles range from `text-xl` to `text-3xl`, in `bold` or `black` |
| Buttons | `.btn` in some places, hand-styled buttons in History, Report, Chat, Reviewer and Editor |
| Inputs | `.field` in some places; 14 hand-styled `#0b0e20` controls elsewhere |
| Tabs | Four different styles (report, project views, mobile project panes, docs) |
| Page header | `PageHeader` on most pages; Reviewer, Chat and Report build their own |
| Code text | Monaco, Prism, and plain `<pre>` with different sizes and backgrounds |
| Effects | Gradients, large shadows and entrance animations on some screens only |

Dead code: `ui/CodeBlock.jsx`, `services/review.api.js`, `assets/hero.png` and several unused classes in `index.css` (`.glass`, `.soft-shadow`, `.float`). `ProtectedRoute` holds a light-themed loading card that never appears.

## 4. Components that can be reused

| Component | Note |
|---|---|
| `MainLayout`, `Sidebar`, `Navbar`, `nav.js` | Keep the structure; restyle and add collapse |
| `.btn`, `.field`, `.panel` | Become the base of the design system |
| `PageHeader` | Extend with breadcrumbs and actions |
| `Markdown` | One renderer for all AI output; add copy per block |
| `FileTree`, `SearchPanel`, `useAsk` | Logic is good as it is |
| `TestRunner`, `UsageSummary`, `EditorSettings`, `SnippetSaver`, `PasswordInput` | Restyle only |
| `utils/*`, `services/*`, `api/api.js`, `editorPrefs` | No change |
| `FolderDiagram`, `components/charts/*` | Recolour with tokens |

## 5. Components that need redesign

| Component or screen | Work |
|---|---|
| Project workspace | Resizable, collapsible panes; one compact header; more editor width |
| Code Editor | Editor fills the height; toolbar and output docked; save in the toolbar |
| Code Review | One-row toolbar; optional notes and upload collapsed; editor and result split |
| Chat | Multi-line composer; flat message layout; copy code; inline errors and retry |
| Dashboard | Recent projects, snippets, activity and quick actions first; statistics compact |
| Error Solver, Refactor, Complexity | One shared tool layout; split `ToolPages.jsx` |
| Saved Reports, Report, `ScoreCard` | Dense list instead of large cards; clear selection |
| Debug, Tests, Docs, Architecture, Pull requests | Shared tabs, status labels, code and diff blocks |
| Projects, Snippets, Activity, Settings | Same list, form and empty-state patterns |
| Landing and account pages | Apply the tokens; keep the layout |

## 6. Responsive issues

No screen overflows sideways at 1440, 1280, 1024, 768, 390 or 360px. The problems are about usable space:

| Width | Issue |
|---|---|
| 1280 | 312px project code pane |
| 1024 | The fixed 240px sidebar leaves project pages on tabs, with much empty space |
| 768 | Sidebar is hidden but layouts are stretched phone layouts |
| 390 / 360 | On Code Review the editor starts 510px down; the result is far below it |
| 390 / 360 | Project pages use two rows of view buttons plus a row of pane tabs before content |
| 390 / 360 | Five project workspace controls are under 32px tall |
| 390 | Architecture diagram is cut off and has to be scrolled, with no hint |

## 7. Accessibility issues

| Severity | Issue | Where |
|---|---|---|
| Critical | Selects without a name | Code Review language picker |
| Critical | Button without a name | Refactor round button |
| Critical | Text areas without labels | Refactor, Complexity |
| Serious | Text below 4.5:1 contrast (grey `#62748e` measures 3.9–4.2:1) | 26 screens |
| Serious | Invalid `<dl>` markup | Settings usage list |
| Serious | Scrolling code not reachable by keyboard | Landing page |
| Moderate | No `h1` | All project views |
| Moderate | No `main` landmark | Not found page |
| Moderate | Heading levels skip | Report |
| Not from axe | Escape does not close the mobile menu; no focus trap | Sidebar drawer |
| Not from axe | No "skip to content" link | All signed-in pages |

Already good: visible focus outline, reduced-motion support, `aria-current` in navigation.

## 8. Recommended redesign structure

### Visual direction

Flat graphite surfaces, 1px borders, one blue accent, no gradients or glows inside the workspace. Contrast below was calculated for these values.

| Token | Value | Use | Contrast |
|---|---|---|---|
| `bg` | `#0d0f12` | App background | |
| `surface` | `#13161a` | Panels, sidebar | |
| `raised` | `#1a1e24` | Inputs, menus, hover | |
| `border` / `border-strong` | `#262b33` / `#353c47` | Dividers, controls | |
| `text` | `#e6e8eb` | Body | 14.8:1 on surface |
| `muted` | `#9aa4b2` | Secondary | 7.2:1 on surface |
| `subtle` | `#848e9c` | Metadata | 5.0:1 on raised |
| `accent` | `#6ea8ff` | Links, focus, selection | 7.5:1 on surface |
| `accent-fill` | `#2f6fe4` | Primary button, white text | 4.7:1 |
| `success` / `warning` / `danger` | `#4ade80` / `#fbbf24` / `#f87171` | Status only | 6.6:1 or better |

- **Type:** system/Inter for the interface, one monospace stack for code and metadata. Sizes 12, 13, 14, 16, 20.
- **Spacing:** 4px steps. **Radius:** 4px controls, 6px panels, full only for status dots and switches.
- **Density:** 32px controls on desktop, 40px on touch screens.

### Shell

```
┌────────┬───────────────────────────────────────────────┐
│ Side   │ Breadcrumb / title          page actions  (me)│ 48px
│ bar    ├───────────────────────────────────────────────┤
│ 224px  │ Work area: full width on editor screens,      │
│ or     │ capped width on lists and settings            │
│ 56px   │                                               │
└────────┴───────────────────────────────────────────────┘
```

Navigation, using existing screens only:

- **Workspace:** Dashboard, Projects, Code Editor, Snippets
- **AI:** Assistant (chat), Code Review, Error Solver, Refactor, Translator, Complexity
- **History:** Saved Reports, Activity
- **Bottom:** Settings

### Project workspace

```
┌ project ▾  Code | Debug | Tests | Architecture | Docs | PRs      Sync ┐
├──────────┬───────────────────────────────────┬────────────────────────┤
│ Files    │ path  language  Explain  Review   │ Ask (can be closed)    │
│ Search   │ editor                            │                        │
└──────────┴───────────────────────────────────┴────────────────────────┘
      drag to resize; either side panel collapses
```

On phones: one pane at a time, views in a single scrolling tab bar.

### Shared components to build

`Button`, `IconButton`, `Field`, `Select`, `Tabs`, `Panel`, `Toolbar`, `SplitPane`, `Menu`, `Tooltip`, `CodeBlock` (with copy), `StatusBadge`, `Skeleton`, `EmptyState`, `ErrorState`, `ConfirmButton` (the existing two-click delete). All written in the project, with no new dependencies. A `Dialog` is not needed by any current screen.

### Phases

| Phase | Scope | Check |
|---|---|---|
| 1 | Tokens and shared components; remove dead code | Build, lint, tests |
| 2 | Shell, sidebar, top bar, mobile drawer | Every route, keyboard |
| 3 | Dashboard | New and returning user |
| 4 | Editors, project workspace, chat | Editor size at all widths, paste detection, shortcuts |
| 5 | All other screens | Every action on each |
| 6 | Responsive and accessibility pass | Six widths, axe with no critical or serious findings |
| 7 | Regression | Unit, server and browser tests; screenshots |

Each phase is a separate branch and commit. Nothing is pushed to `main` without approval, since that deploys.

## Regression baseline

| Check | Today |
|---|---|
| `e2e/app.spec.js` public pages and account lifecycle | Pass |
| `e2e/detect.spec.js`, `e2e/markdown.spec.js` | Pass |
| `e2e/app.spec.js` signed-in workspace | Review, report, diff and sharing pass; stops at chat because it needs a real AI. The editor and history steps after it did not run |

These tests find elements by label and text, so renamed buttons must be updated with them. They are not part of CI.

## Decisions for you

1. **Accent:** blue as above, or keep the current violet?
2. **Landing and account pages:** recommended to apply colours and type only.
3. **Logo text:** drop the "AI ENGINE" line under the name?

## Needs separate approval (more than a visual change)

| Idea | Why it is separate |
|---|---|
| Replace the text areas in Error Solver, Refactor and Complexity with Monaco | Changes input behaviour, and paste detection has to move with it. Recommended in phase 4 |
| "Recently opened" projects on the dashboard | Opening a project is not recorded; needs a new field. Without it, the list can only show recently *changed* projects |
| Saved chat history | New storage and API |
| Format tool | `/api/review/format` exists with no screen |
| Coverage, ZIP test runs, Google sign-in | Not built |

Included in the redesign unless you object, as they are interface only: multi-line chat input, copy per code block, retry after a failed chat reply, resizable and collapsible panes, and a remembered sidebar state (kept in the browser).
