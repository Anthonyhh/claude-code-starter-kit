# Claude Code Starter Kit

> **Start every project with an unfair advantage.** This repository provides a pre-configured Claude Code environment with 54+ specialized agents, 16+ commands, 12 skill sets, best-practice templates, and a powerful plugin ecosystem.

---

## Why Use This Starter Kit?

### 1. 45 Specialized AI Agents Ready to Go

Stop context-switching between different modes of thinking. Each agent is pre-configured with domain expertise:

| Category | Agents | What They Do |
|----------|--------|--------------|
| **Development** | 6 agents | AI/ML features, backend architecture, frontend, mobile, prototyping, DevOps |
| **Testing & QA** | 4 agents | Test writing, results analysis, API testing, performance benchmarking |
| **Design & UX** | 5 agents | UI design, UX research, visual storytelling, brand consistency, delightful touches |
| **Marketing & Growth** | 7 agents | App store optimization, content, growth hacking, social media specialists |
| **Operations & Analytics** | 14 agents | Analytics, feedback, experiments, sprint planning, compliance, support, and more |

**How to use:** Reference agents like `@frontend-developer` or `@ai-engineer` to get specialized help on specific tasks.

---

### 2. Pre-Installed Plugin Ecosystem

These plugins are already configured and ready:

| Plugin | Purpose |
|--------|---------|
| **GSD (Get Shit Done)** | Meta-prompting & spec-driven development system - the workflow engine |
| **claude-mem** | AI-powered session memory - captures, compresses & injects context (~10x token savings) |
| **NotebookLM MCP** | Research with Google NotebookLM - grounded, citation-backed answers |
| **context7** | Library documentation lookup - get accurate API references |
| **frontend-design** | Production-grade UI/UX with high design quality |
| **playwright** | End-to-end testing automation |
| **supabase** | Database and auth integration |
| **vercel** | One-command deployment |
| **firebase** | Auth and backend services |
| **pyright-lsp** | Python type checking |
| **security-guidance** | Security best practices |
| **ralph-loop** | Automated development loops |
| **agent-sdk-dev** | Build custom Claude agents |
| **superpowers** | Enhanced development workflows |
| **pinecone** | Vector database for AI features |
| **laravel-boost** | PHP/Laravel development |

---

### 3. GSD (Get Shit Done) Workflow System

The most powerful addition to this starter kit. GSD is a meta-prompting and spec-driven development system that makes Claude Code reliable and consistent.

**The Problem:** AI-generated code is inconsistent. You describe what you want, but results vary wildly.

**The Solution:** GSD provides structured workflows that extract context, plan thoroughly, and execute systematically.

#### Core Commands

| Command | What It Does |
|---------|--------------|
| `/gsd:new-project` | Start a new project with deep context gathering and PROJECT.md creation |
| `/gsd:new-milestone` | Plan the next version - define → build → ship cycle |
| `/gsd:plan-phase` | Create detailed execution plans with verification loops |
| `/gsd:execute-phase` | Execute plans with wave-based parallelization |
| `/gsd:progress` | Check project status and route to next action |
| `/gsd:quick` | Fast path for bug fixes, small features, config changes |
| `/gsd:verify-work` | Validate features through conversational UAT |
| `/gsd:help` | See all available GSD commands |

#### How GSD Works

```
1. You describe your idea
2. GSD extracts everything it needs to know
3. Requirements are scoped and validated
4. A roadmap is created with phases
5. Each phase is planned then executed
6. Work is verified before completion
```

#### Why GSD Matters

- **Atomic commits** - Every change is properly committed
- **State tracking** - Progress persists across sessions
- **Verification loops** - Work is validated, not assumed complete
- **Structured planning** - No more "just start coding"

**Trusted by engineers at Amazon, Google, Shopify, and Webflow.**

---

### 4. Consistent Code Standards

Every project starts with the same proven defaults:

```json
{
  "indentation": "2 spaces",
  "quotes": "single",
  "semicolons": true,
  "typescript": "strict mode, no-any",
  "testing": "vitest with coverage"
}
```

No more debating code style. No more inconsistent configurations. Every project follows the same standards.

---

### 5. 3-Layer Architecture Pattern

A proven architecture that separates concerns for maximum reliability:

```
Layer 1: Directives    → SOPs in Markdown (what to do)
Layer 2: Orchestration → AI decision-making (routing & coordination)
Layer 3: Execution     → Deterministic Python scripts (doing the work)
```

**Why this matters:** LLMs are probabilistic; business logic is deterministic. If you do everything with AI, errors compound. 90% accuracy per step = 59% success over 5 steps. This architecture pushes complexity into reliable, testable code.

---

### 6. Production-Ready Project Templates

Start with a structure that scales:

```
project-root/
├── directives/          # SOPs in Markdown
├── execution/           # Python scripts (deterministic tools)
├── src/
│   ├── app/            # App router pages
│   ├── components/     # Shared UI components
│   ├── lib/            # Utilities
│   ├── modules/        # Feature modules (recommended)
│   └── hooks/          # Custom React hooks
├── public/             # Static assets
├── tests/              # Test files
└── .env                # Environment variables
```

**Modular architecture:** All features live in `modules/{feature}/` with clear boundaries and barrel exports.

---

### 7. Security Best Practices Built-In

Every project inherits these security rules:

- **Multi-tenancy:** Filter ALL queries by tenantId
- **Soft deletes:** Always check `deletedAt IS NULL`
- **Input validation:** Use Zod schemas for ALL inputs
- **Protected routes:** Auth on all API endpoints
- **No secrets in logs:** Never log API keys, passwords, or tokens

---

### 8. Pre-Configured Permissions

Common tools are already allowed:

```
pnpm, npm, git, docker, python, node, bun, deno,
curl, grep, find, ls, pwd, cat, mkdir, rm, mv, cp
```

No permission prompts for standard development workflows.

---

### 9. Homio OS Domain Agents (Bonus)

See a real-world example of complex AI orchestration with 8 specialized agents for UK property investment lead processing:

| Agent | Role |
|-------|------|
| **Conductor** | Master orchestrator, task decomposition, workflow routing |
| **Scout** | Lead discovery (Companies House, LinkedIn, HMO data) |
| **Validator** | Email/phone verification waterfall |
| **Enricher** | Data augmentation (Apollo, Lusha, Hunter, Clay APIs) |
| **Qualifier** | HNW lead scoring (FCA criteria) |
| **Guardian** | Compliance gate (FCA + GDPR checks) |
| **Segmenter** | Lead segmentation (priority matrix) |
| **Ghost** | Multi-channel outreach creation |

Learn orchestration patterns from a production system.

---

### 10. Everything Claude Code (Hackathon Winner)

Battle-tested configurations from Affaan Mustafa's Anthropic hackathon-winning setup. 10+ months of daily Claude Code usage distilled into production-ready configs.

#### Agents (`agents/everything-claude/`)

| Agent | Purpose |
|-------|---------|
| **planner** | Task planning and breakdown |
| **architect** | System architecture decisions |
| **tdd-guide** | Test-driven development guidance |
| **code-reviewer** | Code review and quality checks |
| **security-reviewer** | Security vulnerability analysis |
| **build-error-resolver** | Fix build and compilation errors |
| **e2e-runner** | End-to-end test execution |
| **refactor-cleaner** | Code refactoring and cleanup |
| **doc-updater** | Documentation updates |

#### Commands (16 slash commands)

`/plan`, `/tdd`, `/code-review`, `/e2e`, `/build-fix`, `/checkpoint`, `/verify`, `/learn`, `/orchestrate`, `/refactor-clean`, `/eval`, `/setup-pm`, `/test-coverage`, `/update-codemaps`, `/update-docs`

#### Skills (12 skill sets)

Backend patterns, frontend patterns, coding standards, TDD workflow, security review, verification loop, continuous learning, strategic compact, and more.

#### Rules

Coding style, git workflow, testing, security, performance, patterns, hooks, and agent usage rules.

---

## Quick Start

1. **Start Claude Code in this directory** to load all agents and settings
2. **Install required plugins** (see Plugin Installation below)
3. **Run `/gsd:help`** to see all GSD workflow commands
4. **Run `/gsd:new-project`** to start a new project with deep context gathering
5. **Copy `templates/CLAUDE.md`** to your new project for project-specific instructions
6. **Reference agents** like `@frontend-developer` for specialized help

---

## Plugin Installation

Some plugins require manual installation after cloning this repo:

### GSD (Get Shit Done)
```bash
npx get-shit-done-cc --claude --global
```

### claude-mem (Session Memory)
```
/plugin marketplace add thedotmack/claude-mem
/plugin install claude-mem
```
Then restart Claude Code. Web viewer at `http://localhost:37777`

### NotebookLM MCP
```bash
pip install notebooklm-mcp-server
claude mcp add --scope user notebooklm-mcp notebooklm-mcp
notebooklm-mcp-auth  # Authenticate with Google
```

### Other Plugins
Most other plugins are auto-installed via the Claude Code marketplace or are already configured in `.claude/settings.json`.

---

## Key Principles

### Execute, Don't Document
Do the work, don't just explain how to do it.

### Modular Architecture
Features go in `modules/{feature}/` with clear boundaries.

### Verify Your Work
Prove changes with actual output, not assumptions.

### Self-Annealing Loop
When something breaks: Fix it → Update the tool → Test it → Update the directive → System is now stronger.

---

## What You Get

| Without Starter Kit | With Starter Kit |
|--------------------|------------------|
| Configure everything from scratch | Pre-configured and ready |
| Inconsistent AI-generated code | GSD workflow ensures reliability |
| Reinvent architecture patterns | Proven 3-layer architecture |
| Inconsistent code styles | Consistent standards everywhere |
| Manual plugin installation | 16+ plugins pre-installed |
| Generic AI assistance | 54+ specialized domain experts |
| Learn security best practices | Security rules built-in |
| Figure out project structure | Production-ready templates |

---

## File Structure

```
USE THIS BEFORE ANY PROJECT/
├── agents/                 # 54+ specialized agent definitions
│   ├── (37 general agents)
│   ├── homio-os/          # 8 domain-specific agents
│   └── everything-claude/ # 9 hackathon-winning agents
├── commands/              # Custom slash commands (16 commands)
├── skills/                # Workflow definitions (12 skill sets)
├── hooks/                 # Claude Code hooks
├── rules/                 # Coding rules and standards
├── mcp-configs/           # MCP server configurations
├── contexts/              # Context files
├── scripts/               # Utility scripts
├── examples/              # Example configurations
├── tests/                 # Test files
├── plugins/               # Plugin configurations
├── templates/
│   ├── README.md          # Template documentation
│   └── CLAUDE.md          # Project template to copy
├── settings.json          # Global settings and permissions
├── .claude/               # Claude Code configuration
│   ├── settings.json      # Plugin configuration
│   ├── commands/gsd/      # GSD workflow commands
│   └── get-shit-done/     # GSD core system
└── CLAUDE.md              # This file
```

---

## Next Steps

1. Run `/gsd:new-project` to start with structured context gathering
2. Or start a new project manually in a fresh directory
3. Copy the template: `cp templates/CLAUDE.md /path/to/your/project/`
4. Use `/gsd:plan-phase` and `/gsd:execute-phase` for systematic development
5. Reference specialized agents and plugins as needed

---

**Built for developers who want to ship faster with AI assistance that actually understands their domain.**

---

## Community

- **GSD Discord:** https://discord.gg/5JJgD5svVS
