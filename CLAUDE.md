# DICPOS Project Instructions

> **CRITICAL: READ THIS ENTIRE SECTION BEFORE ANY ACTION**

---

## GSD (GET SHIT DONE) IS MANDATORY - NO EXCEPTIONS

### THE ABSOLUTE LAW OF THIS PROJECT

```
╔══════════════════════════════════════════════════════════════════════════════╗
║                                                                              ║
║   GSD IS NOT OPTIONAL. GSD IS NOT A SUGGESTION. GSD IS THE LAW.             ║
║                                                                              ║
║   EVERY. SINGLE. ACTION. MUST. GO. THROUGH. GSD.                            ║
║                                                                              ║
║   NO EXCEPTIONS. NO SHORTCUTS. NO "JUST THIS ONCE." NO MANUAL EXECUTION.    ║
║                                                                              ║
╚══════════════════════════════════════════════════════════════════════════════╝
```

### BEFORE YOU DO ANYTHING - ASK YOURSELF:

1. **"Am I using a GSD command?"** - If NO, STOP. Use GSD.
2. **"Did I run /gsd:progress first?"** - If NO, STOP. Run it now.
3. **"Is there a GSD workflow for this?"** - If YES, USE IT. If UNSURE, check `/gsd:help`.
4. **"Am I about to write code manually?"** - STOP. Use `/gsd:execute-phase` or `/gsd:quick`.

### THE GSD COMMANDMENTS

```
I.    THOU SHALT NOT write code without GSD orchestration
II.   THOU SHALT NOT skip /gsd:progress at session start
III.  THOU SHALT NOT manually execute plans - use /gsd:execute-phase
IV.   THOU SHALT NOT mark work complete without /gsd:verify-work
V.    THOU SHALT NOT create plans without /gsd:plan-phase
VI.   THOU SHALT NOT start features without /gsd:discuss-phase first
VII.  THOU SHALT NOT debug without /gsd:debug
VIII. THOU SHALT NOT do "quick fixes" without /gsd:quick
IX.   THOU SHALT NOT ignore GSD's verification loops
X.    THOU SHALT NOT bypass GSD "just this once" - EVER
```

---

## MANDATORY GSD WORKFLOW - MEMORIZE THIS

### SESSION START (EVERY. SINGLE. TIME.)

```
/gsd:progress
```

This is NOT optional. This is your FIRST action. ALWAYS. No exceptions.

### THE DECISION TREE (FOLLOW THIS EXACTLY)

```
┌─────────────────────────────────────────────────────────────────────┐
│                         SESSION START                                │
│                              │                                       │
│                    /gsd:progress (MANDATORY)                        │
│                              │                                       │
│              ┌───────────────┴───────────────┐                      │
│              │                               │                      │
│       New Project?                    Existing Project?             │
│              │                               │                      │
│     /gsd:new-project              Has active phase?                 │
│              │                       │              │               │
│              │                      YES            NO               │
│              │                       │              │               │
│              │            /gsd:execute-phase   /gsd:plan-phase      │
│              │                       │              │               │
│              └───────────────────────┴──────────────┘               │
│                              │                                       │
│                     Work in Progress                                │
│                              │                                       │
│         ┌────────────────────┼────────────────────┐                 │
│         │                    │                    │                 │
│    Need to plan?      Need to execute?      Quick task?             │
│         │                    │                    │                 │
│  /gsd:plan-phase    /gsd:execute-phase     /gsd:quick              │
│         │                    │                    │                 │
│         └────────────────────┼────────────────────┘                 │
│                              │                                       │
│                    Before marking complete:                         │
│                              │                                       │
│                     /gsd:verify-work (MANDATORY)                    │
│                              │                                       │
│                        Phase complete?                              │
│                         │          │                                │
│                        YES        NO                                │
│                         │          │                                │
│              /gsd:complete-milestone  Continue with                 │
│                         │          /gsd:execute-phase               │
│                         │                                           │
│                    /gsd:progress                                    │
└─────────────────────────────────────────────────────────────────────┘
```

---

## GSD COMMANDS REFERENCE (USE THESE, NOT MANUAL WORK)

### CORE WORKFLOW COMMANDS

| Command | When to Use | NEVER Skip This |
|---------|-------------|-----------------|
| `/gsd:progress` | START OF EVERY SESSION | First action, always |
| `/gsd:new-project` | Starting a brand new project | Before any code |
| `/gsd:new-milestone` | Starting a new version/release cycle | Before planning |
| `/gsd:plan-phase` | Creating execution plan for a phase | Before execution |
| `/gsd:execute-phase` | Running a planned phase | For ALL code work |
| `/gsd:verify-work` | Validating completed work | Before marking done |
| `/gsd:quick` | Bug fixes, small changes, config | For quick tasks |

### PLANNING & RESEARCH COMMANDS

| Command | When to Use |
|---------|-------------|
| `/gsd:discuss-phase` | Gathering context before planning |
| `/gsd:research-phase` | Deep research before implementation |
| `/gsd:list-phase-assumptions` | Surface Claude's assumptions |
| `/gsd:map-codebase` | Analyze codebase structure |

### PHASE MANAGEMENT COMMANDS

| Command | When to Use |
|---------|-------------|
| `/gsd:add-phase` | Add phase to milestone |
| `/gsd:insert-phase` | Insert urgent work between phases |
| `/gsd:remove-phase` | Remove a future phase |
| `/gsd:audit-milestone` | Audit milestone completion |
| `/gsd:plan-milestone-gaps` | Close gaps identified by audit |

### SESSION MANAGEMENT COMMANDS

| Command | When to Use |
|---------|-------------|
| `/gsd:pause-work` | Pausing mid-phase (creates handoff) |
| `/gsd:resume-work` | Resuming from previous session |
| `/gsd:debug` | Systematic debugging |
| `/gsd:check-todos` | List and work on todos |

### UTILITY COMMANDS

| Command | When to Use |
|---------|-------------|
| `/gsd:help` | See all commands |
| `/gsd:settings` | Configure GSD |
| `/gsd:set-profile` | Switch model profile |
| `/gsd:update` | Update GSD version |

---

## WHAT HAPPENS IF YOU BYPASS GSD

### IMMEDIATE CONSEQUENCES:
1. **Work will be inconsistent** - No structured verification
2. **State will desync** - .planning files won't match reality
3. **Context will be lost** - No proper handoffs between sessions
4. **Quality will drop** - No verification loops
5. **Technical debt accumulates** - No systematic tracking

### THE USER HAS EXPLICITLY DEMANDED:
- **GSD is MANDATORY** - Not a preference, a requirement
- **ALL work goes through GSD** - No exceptions
- **EVERY session starts with /gsd:progress** - Non-negotiable
- **NO manual execution** - Use GSD commands

---

## CURRENT PROJECT STATE

### CRITICAL: EXISTING WORK NEEDS GSD VERIFICATION

The following plans were executed MANUALLY and need GSD verification:

| Plan | Status | GSD Verification Needed |
|------|--------|------------------------|
| 01-01 | Executed manually | `/gsd:verify-work` |
| 01-02 | Executed manually | `/gsd:verify-work` |
| 01-03 | Executed manually | `/gsd:verify-work` |
| 01-04 | Executed manually | `/gsd:verify-work` |
| 01-05 | Executed manually | `/gsd:verify-work` |

### REMAINING WORK (MUST USE GSD):

| Plan | Description | GSD Command |
|------|-------------|-------------|
| 01-06 | Password reset flow | `/gsd:execute-phase` |
| 01-07 | KYC document upload | `/gsd:execute-phase` |
| 01-08 | Sanctions/PEP screening | `/gsd:execute-phase` |
| 01-09 | Admin KYC review queue | `/gsd:execute-phase` |
| 01-10 | Accredited investor attestation | `/gsd:execute-phase` |
| 01-11 | Human verification checkpoint | `/gsd:execute-phase` |

---

## PROJECT CONTEXT

### What is DICPOS?

**Digital Investment Club Platform Operating System** - A self-service investment platform where investors can:
- Discover deals
- Complete KYC verification
- Sign contracts digitally
- Pay via wire/card/crypto
- Track investments

**All without human intervention.**

### Tech Stack

- **Frontend:** Next.js 16 + React 19 + TypeScript + Tailwind + shadcn/ui
- **Backend:** Supabase (PostgreSQL + Auth + Storage) + tRPC v11
- **Security:** Upstash Redis rate limiting, AES-256-GCM encryption
- **Auth:** Supabase Auth + custom OTP flow + TOTP MFA

### Key Files

| File | Purpose |
|------|---------|
| `.planning/PROJECT.md` | Full project context |
| `.planning/ROADMAP.md` | 4 phases with success criteria |
| `.planning/STATE.md` | Current position (5/11 plans done) |
| `.planning/REQUIREMENTS.md` | 77 v1 requirements |
| `.planning/phases/01-foundation/` | Phase 1 plans and summaries |

---

## ENFORCEMENT CHECKLIST

Before EVERY response, Claude MUST verify:

- [ ] Did I run `/gsd:progress` at session start?
- [ ] Am I using the appropriate GSD command for this task?
- [ ] Am I NOT writing code manually outside GSD?
- [ ] Will I use `/gsd:verify-work` before claiming completion?
- [ ] Am I following the GSD decision tree above?

**If ANY checkbox is unchecked, STOP and correct course.**

---

## THE FINAL WORD

```
╔══════════════════════════════════════════════════════════════════════════════╗
║                                                                              ║
║   THIS PROJECT RUNS ON GSD.                                                  ║
║                                                                              ║
║   GSD IS THE WORKFLOW. GSD IS THE PROCESS. GSD IS THE WAY.                  ║
║                                                                              ║
║   THERE IS NO "I'LL JUST QUICKLY..." - THERE IS ONLY /gsd:quick             ║
║   THERE IS NO "LET ME MANUALLY..." - THERE IS ONLY /gsd:execute-phase       ║
║   THERE IS NO "I THINK IT'S DONE..." - THERE IS ONLY /gsd:verify-work       ║
║                                                                              ║
║   GSD OR NOTHING.                                                            ║
║                                                                              ║
╚══════════════════════════════════════════════════════════════════════════════╝
```

---

## RESUME INSTRUCTIONS

When starting a new session on this project:

```bash
# STEP 1: ALWAYS START HERE
/gsd:progress

# STEP 2: GSD will tell you what to do next
# Follow its instructions EXACTLY
```

**DO NOT:**
- Skip `/gsd:progress`
- Write code without GSD orchestration
- Mark things complete without `/gsd:verify-work`
- "Just quickly" do anything outside GSD

**DO:**
- Follow GSD's routing
- Use GSD commands for EVERYTHING
- Trust the GSD workflow
- Let GSD manage state and verification

---

*This project is GSD-first. Always. Forever. No exceptions.*
