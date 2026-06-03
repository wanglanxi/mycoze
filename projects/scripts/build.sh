#!/bin/bash
set -Eeuo pipefail

# 基于脚本位置定位项目根目录
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$SCRIPT_DIR"
cd "$PROJECT_DIR"

echo "Installing dependencies..."
pnpm install --prefer-frozen-lockfile

# 安装Python依赖（用于基金数据处理脚本）
echo "Installing Python dependencies..."
# 优先使用ensurepip安装pip
python3 -m ensurepip --upgrade 2>/dev/null || true
# 使用pip安装依赖
python3 -m pip install --user pdfplumber openpyxl --quiet 2>/dev/null || \
python3 -m pip install pdfplumber openpyxl --quiet 2>/dev/null || \
pip install pdfplumber openpyxl --quiet 2>/dev/null || true

echo "Building the Next.js project..."
pnpm next build

echo "Bundling server with tsup..."
pnpm tsup src/server.ts --format cjs --platform node --target node20 --outDir dist --no-splitting --no-minify
