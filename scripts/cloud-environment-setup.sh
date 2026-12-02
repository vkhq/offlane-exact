#!/bin/bash
# Paste this into the claude.ai/code environment's "Setup script" box.
# It runs as root on Ubuntu 24.04 before Claude Code starts. The long part
# (Exact's toolchains) is scripts/bootstrap.sh, which the repo's SessionStart
# hook starts in the background. The app targets macOS only, so nothing for
# Exact's Linux host is installed.
set -e
command -v unzip >/dev/null || { apt-get update -q && apt-get install -y --no-install-recommends unzip; }
