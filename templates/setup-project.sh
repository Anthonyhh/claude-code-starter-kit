#!/bin/bash

# Claude Code Project Setup Script
# Usage: ~/.claude/templates/setup-project.sh [project-path] [project-name]

set -e

PROJECT_PATH="${1:-.}"
PROJECT_NAME="${2:-my-project}"

echo "Setting up Claude Code project: $PROJECT_NAME"
echo "Path: $PROJECT_PATH"
echo ""

# Create project directory if it doesn't exist
mkdir -p "$PROJECT_PATH"

# Copy CLAUDE.md template
if [ -f "$PROJECT_PATH/CLAUDE.md" ]; then
    echo "CLAUDE.md already exists, creating CLAUDE.md.template instead"
    cp ~/.claude/templates/CLAUDE.md "$PROJECT_PATH/CLAUDE.md.template"
else
    cp ~/.claude/templates/CLAUDE.md "$PROJECT_PATH/CLAUDE.md"
    # Replace placeholder with project name
    sed -i "s/\[PROJECT_NAME\]/$PROJECT_NAME/g" "$PROJECT_PATH/CLAUDE.md"
    echo "Created CLAUDE.md"
fi

# Create task-status.json
if [ ! -f "$PROJECT_PATH/.task-status.json" ]; then
    cat > "$PROJECT_PATH/.task-status.json" << 'EOF'
{
  "project": "PROJECT_NAME",
  "lastUpdated": "DATE",
  "completionPercentage": 0,
  "tasks": {
    "pending": [],
    "inProgress": [],
    "completed": [],
    "blocked": []
  },
  "notes": []
}
EOF
    sed -i "s/PROJECT_NAME/$PROJECT_NAME/g" "$PROJECT_PATH/.task-status.json"
    sed -i "s/DATE/$(date -I)/g" "$PROJECT_PATH/.task-status.json"
    echo "Created .task-status.json"
fi

# Create HANDOVER.md
if [ ! -f "$PROJECT_PATH/HANDOVER.md" ]; then
    cat > "$PROJECT_PATH/HANDOVER.md" << 'EOF'
# Handover Document

This file tracks context for AI agents working on this project.

## Latest Session

**Date:** [DATE]
**Summary:** Project initialized

## Previous Sessions

None yet.

---

## Quick Context

- **Current Focus:** Initial setup
- **Blockers:** None
- **Next Steps:** Define project requirements
EOF
    echo "Created HANDOVER.md"
fi

# Create .env.example
if [ ! -f "$PROJECT_PATH/.env.example" ]; then
    cat > "$PROJECT_PATH/.env.example" << 'EOF'
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/database"

# Auth (if using Firebase)
# FIREBASE_PROJECT_ID=""
# FIREBASE_CLIENT_EMAIL=""
# FIREBASE_PRIVATE_KEY=""

# API Keys
# OPENAI_API_KEY=""
# ANTHROPIC_API_KEY=""
# STRIPE_SECRET_KEY=""

# App
NODE_ENV="development"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
EOF
    echo "Created .env.example"
fi

# Create modules directory structure (for Next.js projects)
if [ -d "$PROJECT_PATH/src" ] || [ -d "$PROJECT_PATH/app" ]; then
    mkdir -p "$PROJECT_PATH/src/modules"
    echo "Created src/modules/ directory"
fi

# Create 3-layer architecture directories
echo ""
echo "Setting up 3-layer architecture..."

# Create directives/
if [ ! -d "$PROJECT_PATH/directives" ]; then
    mkdir -p "$PROJECT_PATH/directives"
    cat > "$PROJECT_PATH/directives/_template.md" << 'EOF'
# Directive: [DIRECTIVE_NAME]

> Last updated: [DATE]

## Purpose
[What this directive accomplishes]

## Inputs
- [Input 1]: [Description]
- [Input 2]: [Description]

## Execution Script
```bash
python execution/[script_name].py --arg1 value1
```

## Outputs
- [Output 1]: [Description/Location]

## Edge Cases
- [Edge case 1]: [How to handle]

## Learnings
- [Date]: [What was learned and how directive was updated]
EOF
    echo "Created directives/ with template"
fi

# Create execution/
if [ ! -d "$PROJECT_PATH/execution" ]; then
    mkdir -p "$PROJECT_PATH/execution"

    # Create __init__.py
    echo "# Execution scripts - deterministic Python tools" > "$PROJECT_PATH/execution/__init__.py"

    # Create example script
    cat > "$PROJECT_PATH/execution/_example.py" << 'EOF'
#!/usr/bin/env python3
"""
Example execution script template.

Usage:
    python execution/example.py --input "value"

This script demonstrates the execution layer pattern:
- Receives clear inputs
- Performs deterministic operations
- Returns structured outputs
- Handles errors gracefully
"""

import argparse
import json
import os
from datetime import datetime
from dotenv import load_dotenv

# Load environment variables
load_dotenv()


def main(input_value: str) -> dict:
    """
    Main execution function.

    Args:
        input_value: The input to process

    Returns:
        dict: Structured result with status and data
    """
    try:
        # Your deterministic logic here
        result = {
            "status": "success",
            "timestamp": datetime.now().isoformat(),
            "input": input_value,
            "output": f"Processed: {input_value}"
        }
        return result

    except Exception as e:
        return {
            "status": "error",
            "timestamp": datetime.now().isoformat(),
            "error": str(e)
        }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Example execution script")
    parser.add_argument("--input", required=True, help="Input value to process")
    args = parser.parse_args()

    result = main(args.input)
    print(json.dumps(result, indent=2))
EOF
    echo "Created execution/ with example script"
fi

# Create .tmp/
if [ ! -d "$PROJECT_PATH/.tmp" ]; then
    mkdir -p "$PROJECT_PATH/.tmp"
    touch "$PROJECT_PATH/.tmp/.gitkeep"
    echo "Created .tmp/ (gitignored)"
fi

# Create/update .gitignore
GITIGNORE_ENTRIES="
# 3-Layer Architecture
.tmp/
.env
.env.local
.env.*.local
credentials.json
token.json

# Python
__pycache__/
*.py[cod]
.venv/
venv/"

if [ -f "$PROJECT_PATH/.gitignore" ]; then
    if ! grep -q ".tmp/" "$PROJECT_PATH/.gitignore"; then
        echo "$GITIGNORE_ENTRIES" >> "$PROJECT_PATH/.gitignore"
        echo "Updated .gitignore with 3-layer entries"
    fi
else
    echo "$GITIGNORE_ENTRIES" > "$PROJECT_PATH/.gitignore"
    echo "Created .gitignore"
fi

echo ""
echo "Setup complete!"
echo ""
echo "Your agents are ready at: ~/.claude/agents/"
echo "  - 37 general-purpose agents"
echo "  - 8 homio-os specific agents"
echo ""
echo "Next steps:"
echo "  1. Edit CLAUDE.md with your project details"
echo "  2. Create .env.local from .env.example"
echo "  3. Run 'claude' in your project directory"
