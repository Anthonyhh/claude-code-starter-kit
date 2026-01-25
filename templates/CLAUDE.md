# CLAUDE.md - Project Instructions for Claude Code

> **Claude Code automatically reads this file.** Keep it updated with project-specific instructions.

## Project Overview

**Name:** [PROJECT_NAME]
**Type:** [web-app | mobile-app | api | cli | library | monorepo]
**Stack:** [e.g., Next.js 15, React 19, TypeScript, Tailwind CSS]

---

## Agent Instructions (3-Layer Architecture)

> This architecture separates concerns to maximize reliability. LLMs are probabilistic; business logic is deterministic. This system fixes that mismatch.

### The 3 Layers

**Layer 1: Directive (What to do)**
- SOPs written in Markdown, live in `directives/`
- Define goals, inputs, tools/scripts to use, outputs, and edge cases
- Natural language instructions, like you'd give a mid-level employee

**Layer 2: Orchestration (Decision making)**
- This is you (the AI). Your job: intelligent routing.
- Read directives, call execution tools in the right order, handle errors, ask for clarification, update directives with learnings
- You're the glue between intent and execution. Don't try doing work yourself—read the directive and run the appropriate script from `execution/`

**Layer 3: Execution (Doing the work)**
- Deterministic Python scripts in `execution/`
- Environment variables, API tokens stored in `.env`
- Handle API calls, data processing, file operations, database interactions
- Reliable, testable, fast. Well-commented.

**Why this works:** If you do everything yourself, errors compound. 90% accuracy per step = 59% success over 5 steps. Push complexity into deterministic code. Focus on decision-making.

### Operating Principles

**1. Check for tools first**
Before writing a script, check `execution/` per your directive. Only create new scripts if none exist.

**2. Self-anneal when things break**
- Read error message and stack trace
- Fix the script and test it again (unless it uses paid tokens/credits—check with user first)
- Update the directive with what you learned (API limits, timing, edge cases)

**3. Update directives as you learn**
Directives are living documents. When you discover API constraints, better approaches, common errors—update the directive. Don't create or overwrite directives without asking unless explicitly told to.

### Self-Annealing Loop

When something breaks:
1. Fix it
2. Update the tool
3. Test tool, make sure it works
4. Update directive to include new flow
5. System is now stronger

### Directory Structure

```
project/
├── directives/           # SOPs in Markdown (the instruction set)
├── execution/            # Python scripts (deterministic tools)
├── .tmp/                 # Intermediate files (gitignored, regeneratable)
├── .env                  # Environment variables and API keys
└── credentials.json      # OAuth credentials (gitignored)
```

**Key principle:** Local files are only for processing. Deliverables live in cloud services (Google Sheets, Slides, etc.) where the user can access them. Everything in `.tmp/` can be deleted and regenerated.

---

## Tech Stack

### Frontend
- **Framework:** [Next.js / React / Vue / etc.]
- **Styling:** [Tailwind CSS / styled-components / etc.]
- **Components:** [shadcn/ui / Material UI / etc.]

### Backend
- **Runtime:** [Node.js / Python / Go / etc.]
- **Database:** [PostgreSQL / MongoDB / etc.]
- **ORM:** [Drizzle / Prisma / TypeORM / etc.]

### Infrastructure
- **Hosting:** [Vercel / AWS / etc.]
- **Auth:** [Firebase / Auth0 / NextAuth / etc.]
- **Payments:** [Stripe / etc.]

---

## Project Structure

```
project-root/
├── src/
│   ├── app/              # App router pages (Next.js)
│   ├── components/       # Shared UI components
│   ├── lib/              # Utilities and configurations
│   ├── modules/          # Feature modules (recommended)
│   └── hooks/            # Custom React hooks
├── public/               # Static assets
├── tests/                # Test files
└── package.json
```

---

## Modular Architecture (Recommended)

All features should be built inside `src/modules/{feature}/`:

```
modules/{feature}/
├── api/           # API routes for this feature
├── ui/            # React components
├── services/      # Business logic
├── hooks/         # React hooks
├── types/         # TypeScript types
└── index.ts       # Barrel exports (PUBLIC API)
```

### Import Rules
```typescript
// CORRECT - Use barrel exports
import { FeatureComponent, useFeature } from '@/modules/feature';

// WRONG - Never import internal files directly
import { FeatureComponent } from '@/modules/feature/ui/component';
```

---

## Code Patterns

### API Route Pattern
```typescript
import { NextResponse } from 'next/server';
import { z } from 'zod';

const RequestSchema = z.object({
  // define your schema
});

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = RequestSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  // Handle request with parsed.data
  return NextResponse.json({ success: true });
}
```

### Database Query Pattern (Multi-tenant)
```typescript
// ALWAYS include tenantId for data isolation
const results = await db
  .select()
  .from(table)
  .where(
    and(
      eq(table.tenantId, tenantId),
      isNull(table.deletedAt)  // Soft delete check
    )
  );
```

### Input Validation Pattern
```typescript
import { z } from 'zod';

const CreateItemSchema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email(),
  type: z.enum(['a', 'b', 'c']),
});

type CreateItemInput = z.infer<typeof CreateItemSchema>;
```

---

## Security Rules

1. **Multi-tenancy:** Filter ALL queries by tenantId
2. **Soft deletes:** Always check `deletedAt IS NULL`
3. **Auth:** Protect all API routes (except public ones)
4. **Validation:** Use Zod schemas for ALL inputs
5. **Secrets:** Never log API keys, passwords, or tokens
6. **SQL Injection:** Use parameterized queries (ORMs handle this)

---

## Development Commands

```bash
# Install dependencies
pnpm install

# Start dev server
pnpm dev

# Type check
pnpm type-check

# Build for production
pnpm build

# Run tests
pnpm test

# Database operations (if using Drizzle)
pnpm db:push
pnpm db:studio
```

---

## Environment Variables

Required variables (create `.env.local`):

```bash
# Database
DATABASE_URL="postgresql://..."

# Auth (example: Firebase)
FIREBASE_PROJECT_ID="..."
FIREBASE_CLIENT_EMAIL="..."
FIREBASE_PRIVATE_KEY="..."

# Add other required env vars here
```

---

## Execution Rules (Mandatory)

1. **EXECUTE, DON'T DOCUMENT** - Do the work, don't just explain how
2. **MODULAR ARCHITECTURE** - Features go in modules/{feature}/
3. **VERIFY YOUR WORK** - Prove changes with actual output
4. **NO DEFERRALS** - Don't say "we could do this later"
5. **TENANT ISOLATION** - Always filter by tenantId

---

## Task Tracking

Before starting work:
1. Read `.task-status.json` for current status
2. Read `HANDOVER.md` for recent context
3. Update both files when completing tasks

---

## Current Status

**Completion:** 0% (0/X tasks)

### Pending Tasks
1. [ ] Task 1
2. [ ] Task 2
3. [ ] Task 3

### Completed Tasks
- None yet

---

## Notes

Add project-specific notes, gotchas, and context here.
