# Claude Code Project Setup Script (PowerShell)
# Usage: ~/.claude/templates/setup-project.ps1 -ProjectPath "." -ProjectName "my-project"

param(
    [string]$ProjectPath = ".",
    [string]$ProjectName = "my-project"
)

$ErrorActionPreference = "Stop"

Write-Host "Setting up Claude Code project: $ProjectName" -ForegroundColor Cyan
Write-Host "Path: $ProjectPath"
Write-Host ""

# Resolve paths
$TemplatePath = "$env:USERPROFILE\.claude\templates"
$ProjectPath = Resolve-Path $ProjectPath -ErrorAction SilentlyContinue
if (-not $ProjectPath) {
    New-Item -ItemType Directory -Path $ProjectPath -Force | Out-Null
    $ProjectPath = Resolve-Path $ProjectPath
}

# Copy CLAUDE.md template
$ClaudeMdPath = Join-Path $ProjectPath "CLAUDE.md"
if (Test-Path $ClaudeMdPath) {
    Write-Host "CLAUDE.md already exists, creating CLAUDE.md.template instead" -ForegroundColor Yellow
    Copy-Item "$TemplatePath\CLAUDE.md" "$ProjectPath\CLAUDE.md.template"
} else {
    Copy-Item "$TemplatePath\CLAUDE.md" $ClaudeMdPath
    (Get-Content $ClaudeMdPath) -replace '\[PROJECT_NAME\]', $ProjectName | Set-Content $ClaudeMdPath
    Write-Host "Created CLAUDE.md" -ForegroundColor Green
}

# Create task-status.json
$TaskStatusPath = Join-Path $ProjectPath ".task-status.json"
if (-not (Test-Path $TaskStatusPath)) {
    $taskStatus = @{
        project = $ProjectName
        lastUpdated = (Get-Date -Format "yyyy-MM-dd")
        completionPercentage = 0
        tasks = @{
            pending = @()
            inProgress = @()
            completed = @()
            blocked = @()
        }
        notes = @()
    }
    $taskStatus | ConvertTo-Json -Depth 4 | Set-Content $TaskStatusPath
    Write-Host "Created .task-status.json" -ForegroundColor Green
}

# Create HANDOVER.md
$HandoverPath = Join-Path $ProjectPath "HANDOVER.md"
if (-not (Test-Path $HandoverPath)) {
    $handoverContent = @"
# Handover Document

This file tracks context for AI agents working on this project.

## Latest Session

**Date:** $(Get-Date -Format "yyyy-MM-dd")
**Summary:** Project initialized

## Previous Sessions

None yet.

---

## Quick Context

- **Current Focus:** Initial setup
- **Blockers:** None
- **Next Steps:** Define project requirements
"@
    $handoverContent | Set-Content $HandoverPath
    Write-Host "Created HANDOVER.md" -ForegroundColor Green
}

# Create .env.example
$EnvExamplePath = Join-Path $ProjectPath ".env.example"
if (-not (Test-Path $EnvExamplePath)) {
    $envContent = @"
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
"@
    $envContent | Set-Content $EnvExamplePath
    Write-Host "Created .env.example" -ForegroundColor Green
}

# Create modules directory for Next.js projects
$SrcPath = Join-Path $ProjectPath "src"
if (Test-Path $SrcPath) {
    $ModulesPath = Join-Path $SrcPath "modules"
    if (-not (Test-Path $ModulesPath)) {
        New-Item -ItemType Directory -Path $ModulesPath -Force | Out-Null
        Write-Host "Created src/modules/ directory" -ForegroundColor Green
    }
}

# Create 3-layer architecture directories
Write-Host ""
Write-Host "Setting up 3-layer architecture..." -ForegroundColor Cyan

# Create directives/
$DirectivesPath = Join-Path $ProjectPath "directives"
if (-not (Test-Path $DirectivesPath)) {
    New-Item -ItemType Directory -Path $DirectivesPath -Force | Out-Null

    # Create directive template
    $directiveTemplate = @"
# Directive: [DIRECTIVE_NAME]

> Last updated: $(Get-Date -Format "yyyy-MM-dd")

## Purpose
[What this directive accomplishes]

## Inputs
- [Input 1]: [Description]
- [Input 2]: [Description]

## Execution Script
``````bash
python execution/[script_name].py --arg1 value1
``````

## Outputs
- [Output 1]: [Description/Location]

## Edge Cases
- [Edge case 1]: [How to handle]

## Learnings
- [Date]: [What was learned and how directive was updated]
"@
    $directiveTemplate | Set-Content (Join-Path $DirectivesPath "_template.md")
    Write-Host "Created directives/ with template" -ForegroundColor Green
}

# Create execution/
$ExecutionPath = Join-Path $ProjectPath "execution"
if (-not (Test-Path $ExecutionPath)) {
    New-Item -ItemType Directory -Path $ExecutionPath -Force | Out-Null

    # Create __init__.py
    "# Execution scripts - deterministic Python tools" | Set-Content (Join-Path $ExecutionPath "__init__.py")

    # Create example script
    $exampleScript = @"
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
"@
    $exampleScript | Set-Content (Join-Path $ExecutionPath "_example.py")
    Write-Host "Created execution/ with example script" -ForegroundColor Green
}

# Create .tmp/
$TmpPath = Join-Path $ProjectPath ".tmp"
if (-not (Test-Path $TmpPath)) {
    New-Item -ItemType Directory -Path $TmpPath -Force | Out-Null
    "" | Set-Content (Join-Path $TmpPath ".gitkeep")
    Write-Host "Created .tmp/ (gitignored)" -ForegroundColor Green
}

# Create/update .gitignore
$GitignorePath = Join-Path $ProjectPath ".gitignore"
$gitignoreEntries = @"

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
venv/
"@

if (Test-Path $GitignorePath) {
    $existingContent = Get-Content $GitignorePath -Raw
    if (-not $existingContent.Contains(".tmp/")) {
        Add-Content $GitignorePath $gitignoreEntries
        Write-Host "Updated .gitignore with 3-layer entries" -ForegroundColor Green
    }
} else {
    $gitignoreEntries | Set-Content $GitignorePath
    Write-Host "Created .gitignore" -ForegroundColor Green
}

Write-Host ""
Write-Host "Setup complete!" -ForegroundColor Green
Write-Host ""
Write-Host "Your agents are ready at: ~/.claude/agents/" -ForegroundColor Cyan
Write-Host "  - 37 general-purpose agents"
Write-Host "  - 8 homio-os specific agents"
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Yellow
Write-Host "  1. Edit CLAUDE.md with your project details"
Write-Host "  2. Create .env.local from .env.example"
Write-Host "  3. Run 'claude' in your project directory"
