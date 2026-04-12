# AGENTS.md

This file provides guidance to **Antigravity** (Google Deepmind AI) when working with this Avada Shopify application.

## Tech Stack

- **Backend**: Node.js, Firebase Functions, Firestore
- **Frontend**: React, Shopify Polaris v12+
- **APIs**: Shopify GraphQL Admin API, Shopify REST API
- **Analytics**: BigQuery
- **Extensions**: Checkout UI, Customer Account, Theme App Extensions

## Project Structure

```
packages/
├── functions/src/        # Backend (Firebase Functions)
│   ├── handlers/         # Controllers - orchestrate ONLY, no business logic
│   ├── services/         # Business logic
│   ├── repositories/     # ONE Firestore collection per repo
│   ├── helpers/          # Utilities
│   └── presenters/       # Output formatting
├── assets/src/           # Frontend (React/Polaris)
│   ├── components/       # Reusable components
│   ├── pages/            # Page components
│   └── hooks/            # Custom hooks
├── scripttag/src/        # Storefront widget (Preact, lightweight)
extensions/
└── theme-extension/      # Theme App Extension (Liquid blocks)
firestore-indexes/        # Compound query indexes (run yarn firestore:build)
```

## Skills (Reference Documentation)

> **IMPORTANT:** Before implementing any feature, read the relevant skill file using `view_file` tool on the SKILL.md.
> Skills are located in `.agent/skills/<name>/SKILL.md`

| Skill Folder | Use For |
|---|---|
| `.agent/skills/backend/` | Async patterns, Firebase functions, Pub/Sub, webhooks |
| `.agent/skills/frontend/` | React/Polaris admin app patterns |
| `.agent/skills/firestore/` | Queries, batching, TTL, indexes |
| `.agent/skills/bigquery/` | Partitioning, clustering, cost control |
| `.agent/skills/shopify-api/` | API selection, rate limits, webhooks |
| `.agent/skills/shopify-bulk-operations/` | Bulk mutations, JSONL, staged uploads |
| `.agent/skills/shopify-functions/` | Shopify Functions (discounts, validation) |
| `.agent/skills/scripttag/` | Storefront widget (Preact, lightweight) |
| `.agent/skills/theme-extension/` | Theme App Extension (Liquid blocks) |
| `.agent/skills/storefront-data/` | Storefront data layer patterns |
| `.agent/skills/polaris/` | Polaris v12+ component patterns |
| `.agent/skills/api-design/` | REST API design, validation, responses |
| `.agent/skills/redis-caching/` | Redis caching, TTL, circuit breaker |
| `.agent/skills/cloud-tasks/` | Cloud Tasks background processing |
| `.agent/skills/security/` | Auth, IDOR prevention, webhook verification |
| `.agent/skills/langchain/` | LangChain, multi-agent architecture |

## Workflows

> **IMPORTANT:** Always follow the appropriate workflow for the task type.
> Workflows are located in `.agent/workflows/`

| Workflow | Use For |
|---|---|
| `.agent/workflows/plan.md` | Creating implementation plans |
| `.agent/workflows/fix.md` | Analyzing and fixing issues |
| `.agent/workflows/debug.md` | Investigating problems |
| `.agent/workflows/review.md` | Code review |
| `.agent/workflows/refactor.md` | Refactoring code |
| `.agent/workflows/test.md` | Running tests and validation |
| `.agent/workflows/perf.md` | Performance audit |
| `.agent/workflows/impact.md` | MR impact analysis |
| `.agent/workflows/commit.md` | Commit message generation |
| `.agent/workflows/typedoc.md` | JSDoc and TypeScript types update |
| `.agent/workflows/label.md` | Polaris content guidelines check |
| `.agent/workflows/translate.md` | Update translations after label changes |
| `.agent/workflows/security.md` | Security audit |
| `.agent/workflows/browser-test.md` | Browser testing |
| `.agent/workflows/learn-from-mr.md` | Extract patterns from MR to update skills |

## Key Rules

### Backend Architecture
- **Handlers** orchestrate only — no business logic, just call services and return
- **Services** contain all business logic
- **Repositories** handle **ONE** Firestore collection each — never mix collections
- Response format: `{success: true/false, data, error}`
- Use `ctx.req.body` (NOT `ctx.request.body`) — Firebase Functions pre-parses the body
- Use `Promise.all` for parallel operations

### Code Style
- **Early return** — avoid else/else-if, use guard clauses
- **Small functions** — single responsibility, one function does one thing
- **No mutation** — prefer `const` over `let`
- **Naming**: `camelCase` vars/functions, `PascalCase` components, `UPPER_SNAKE_CASE` constants
- **Verbs for functions**: `getUserData`, `calculatePoints`
- **Booleans**: prefix with `is/has`: `isActive`, `hasPermission`
- **JSDoc** — required for public service/handler functions
- **Data-driven conditionals**: Use object map lookups instead of 3+ switch/if-else chains

### Firestore
- Always scope queries by `shopId` (multi-tenant)
- Batch operations max 500 per batch
- Use `docs.empty` to check emptiness (not `.size` or `.length`)
- Use TTL for logs/temp collections
- Create index files in `firestore-indexes/{collection}.json` for compound queries

### Webhooks
- Must respond within **5 seconds**
- Queue heavy processing to background (Cloud Tasks / Pub/Sub)

### Shopify
- Prefer GraphQL Admin API over REST
- Use bulk operations for 500+ items
- Verify webhook HMAC signatures
- Handle rate limits with exponential backoff

### Frontend (React/Polaris)
- Functional components only
- One component per file (PascalCase)
- Use Polaris components when available
- Use React Context to avoid prop drilling
- Custom hooks for reusable logic
- BEM naming for CSS classes
- Button `url` prop for navigation (NOT `onClick` + `window.open`)

### File Size
- Keep files under 200 lines when possible
- Split large files into focused modules

### Security
- NEVER commit credentials or API keys
- Sanitize all user inputs
- Verify authentication on all endpoints
- Validate `.gitignore` includes secrets

## Development & Debugging

### Running the App

The app runs with **two separate processes**:
- `sudo yarn dev` — Frontend dev server (starts cloudflare tunnel)
- `yarn emulators` — Firebase emulators (backend)

On Windows, use the PowerShell script:
```powershell
.\start-dev.ps1
```

### Backend Logs
```bash
tail -100 firebase-debug.log           # View recent logs
grep -i "error\|warn" firebase-debug.log  # Find errors/warnings
```

### Testing the App

**Embedded App (Shopify Admin):**
- URL: `https://admin.shopify.com/store/{store}/apps/{app-handle}/embed`
- Store: from `dev_store_url` in `shopify.app.toml`

**Frontend Dev Server:**
- Cloudflare tunnel URL from `yarn dev` output

**Storefront:**
- URL: `https://{dev_store_url}` from `shopify.app.toml`

### Key Config Files
- `shopify.app.toml` — Shopify app config (store URL, app handle)
- `.env.development` — Local environment variables
- `firebase.json` — Firebase emulator settings
- `firestore.rules` — Firestore security rules

## Workflow Quick Reference

**New Feature:**
```
Plan → Implement → Lint/Test → Refactor (optional) → JSDoc → Review → Impact
```

**Bug Fix:**
```
Debug → Fix → Lint/Test → Review
```

**Before Merge:**
```
Test → Review → Perf → Impact
```

## GraphQL Query Conventions

```javascript
// Named constants at module top level
const PRODUCT_SEARCH_QUERY = `query searchProducts($query: String!, $first: Int!) { ... }`;

// Mapper function for response transformation
function mapProduct(node) {
  return { id: extractId(node.id, 'Product'), title: node.title };
}

// Service function uses both
export async function searchProducts(shopData, q, limit) {
  const result = await executeGraphQLQuery(shopData, PRODUCT_SEARCH_QUERY, undefined, {...});
  return { success: true, data: result.data.products.edges.map(e => mapProduct(e.node)) };
}
```
