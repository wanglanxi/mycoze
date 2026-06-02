#!/bin/bash
set -Eeuo pipefail

# 基于脚本位置定位项目根目录（scripts的上一级）
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$PROJECT_DIR"

# 显式声明关键环境变量
export PORT=5000
export HOSTNAME=0.0.0.0

echo "Starting Next.js production server on port 5000..."
echo "Project dir: $PROJECT_DIR"
exec ./node_modules/.bin/next start -p 5000 -H 0.0.0.0
