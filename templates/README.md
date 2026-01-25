# Claude Code Starter Kit

Your reusable configuration and templates for Claude Code projects.

## What's Included

### Global Resources (Already Available in All Projects)

| Location | Contents |
|----------|----------|
| `~/.claude/agents/` | 37 general-purpose agents |
| `~/.claude/agents/homio-os/` | 8 Homio-specific agents |
| `~/.claude/settings.json` | Global preferences & permissions |
| `~/.claude/templates/` | Project templates |

### Your Agents (37 General + 8 Homio)

**Development:**
- `ai-engineer` - AI/ML features, LLM integration
- `backend-architect` - APIs, databases, server-side
- `frontend-developer` - React, Vue, UI components
- `mobile-app-builder` - iOS, Android, React Native
- `rapid-prototyper` - Quick MVPs and experiments
- `devops-automator` - CI/CD, infrastructure

**Testing & Quality:**
- `test-writer-fixer` - Write and fix tests
- `test-results-analyzer` - Analyze test results
- `api-tester` - API testing & validation
- `performance-benchmarker` - Performance testing

**Design & UX:**
- `ui-designer` - Interface design
- `ux-researcher` - User research
- `visual-storyteller` - Visual narratives
- `brand-guardian` - Brand consistency
- `whimsy-injector` - Delightful UI touches

**Marketing & Growth:**
- `app-store-optimizer` - ASO strategies
- `content-creator` - Content generation
- `growth-hacker` - Growth strategies
- `tiktok-strategist` - TikTok marketing
- `instagram-curator` - Instagram content
- `twitter-engager` - Twitter engagement
- `reddit-community-builder` - Reddit marketing

**Operations & Analytics:**
- `analytics-reporter` - Data analysis & reports
- `feedback-synthesizer` - User feedback analysis
- `experiment-tracker` - A/B tests & experiments
- `sprint-prioritizer` - Sprint planning
- `project-shipper` - Launch coordination
- `studio-producer` - Cross-team coordination
- `studio-coach` - Team performance
- `workflow-optimizer` - Process improvement
- `finance-tracker` - Budget & costs
- `infrastructure-maintainer` - System health
- `legal-compliance-checker` - Legal & compliance
- `support-responder` - Customer support
- `tool-evaluator` - Tool assessment
- `trend-researcher` - Market trends
- `joker` - Humor & morale

**Homio-Specific:**
- `conductor` - Orchestrates all agents
- `scout` - Discovers HNW leads
- `validator` - Email/phone verification
- `enricher` - Data augmentation
- `qualifier` - Lead scoring
- `guardian` - Compliance checks
- `segmenter` - Lead segmentation
- `ghost` - Outreach creation

---

## Quick Start: New Project

### Option 1: PowerShell (Windows)
```powershell
# Navigate to your project
cd C:\path\to\your\project

# Run setup script
& "$env:USERPROFILE\.claude\templates\setup-project.ps1" -ProjectName "my-app"
```

### Option 2: Bash (Mac/Linux/Git Bash)
```bash
# Navigate to your project
cd /path/to/your/project

# Run setup script
~/.claude/templates/setup-project.sh . "my-app"
```

### Option 3: Manual Setup
```bash
# Copy template files
cp ~/.claude/templates/CLAUDE.md ./CLAUDE.md

# Edit with your project name
# Then start Claude Code
claude
```

---

## What Gets Created

When you run the setup script:

```
your-project/
├── CLAUDE.md              # Project instructions (edit this!)
├── .task-status.json      # Task tracking
├── HANDOVER.md            # Context for AI agents
├── .env.example           # Environment template
└── src/modules/           # Feature modules directory
```

---

## Customizing CLAUDE.md

After running setup, edit `CLAUDE.md` with:

1. **Project Overview** - Name, type, stack
2. **Tech Stack** - Frameworks, databases, etc.
3. **Project Structure** - Your directory layout
4. **Code Patterns** - Project-specific patterns
5. **Commands** - Dev commands for your project
6. **Environment Variables** - Required env vars
7. **Current Status** - Task completion tracking

---

## Using Agents

Agents are available in ALL your projects. Use them via Claude Code:

```
@ai-engineer Add AI-powered recommendations to the product page
@frontend-developer Fix the responsive layout on mobile
@test-writer-fixer Write tests for the new auth module
@rapid-prototyper Create a quick prototype for the new feature
```

---

## Best Practices

1. **Always update CLAUDE.md** - Keep it current with your project
2. **Use .task-status.json** - Track what's done and what's blocked
3. **Update HANDOVER.md** - Document context for future sessions
4. **Use modular architecture** - Features in `modules/{feature}/`
5. **Tenant isolation** - Always filter by tenantId in queries

---

## Adding New Agents

Create a new `.md` file in `~/.claude/agents/`:

```markdown
# Agent Name

## Purpose
What this agent does.

## Capabilities
- Capability 1
- Capability 2

## When to Use
Use this agent when...

## Example Prompts
- "Do X with Y"
- "Create Z for A"
```

---

## Backup Your Config

Backup everything with:

```bash
# Create backup
tar -czvf claude-config-backup.tar.gz ~/.claude/agents ~/.claude/templates ~/.claude/settings.json

# Restore on new machine
tar -xzvf claude-config-backup.tar.gz -C ~/
```
