#!/bin/bash
# Paste this into the claude.ai/code environment's "Setup script" box.
# It runs as root on Ubuntu 24.04 before Claude Code starts, and is cached
# with the environment when it ends within about 5 minutes. The long part
# (Exact's toolchains) is scripts/bootstrap.sh, which the repo's SessionStart
# hook starts in the background.
set -e
apt-get update -q
apt-get install -y --no-install-recommends \
  pkg-config clang unzip libudev-dev libinput-dev libdrm-dev libgbm-dev \
  libxkbcommon-dev libfontconfig1-dev libfreetype-dev libwayland-dev
