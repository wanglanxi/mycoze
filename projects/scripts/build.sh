#!/bin/bash
set -Eeuo pipefail

# 基于脚本位置定位项目根目录（scripts的上一级）
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$PROJECT_DIR"

echo "Installing dependencies..."
pnpm install --prefer-frozen-lockfile

# 安装Python依赖（用于基金数据处理脚本）
echo "Installing Python dependencies..."
python3 -m pip install pdfplumber openpyxl --quiet || pip3 install pdfplumber openpyxl --quiet || pip install pdfplumber openpyxl --quiet

echo "Building the Next.js project..."
pnpm next build

echo "Bundling server with tsup..."
pnpm tsup src/server.ts --format cjs --platform node --target node20 --outDir dist --no-splitting --no-minify

echo "Build completed successfully!"
