import { NextResponse } from 'next/server';
import { spawn, ChildProcess } from 'child_process';
import path from 'path';
import { writeFile, unlink, readFile } from 'fs/promises';
import { existsSync } from 'fs';

// 进度状态（服务器端共享）
let batchProgress = {
  total: 0,
  current: 0,
  currentCode: '',
  fundName: '',
  status: 'idle' as 'idle' | 'processing' | 'completed' | 'error'
};

export { batchProgress };

// GET 请求获取当前进度
export async function GET() {
  return NextResponse.json(batchProgress);
}

// POST 请求用于更新进度（由主API调用）
export async function POST(request: Request) {
  const body = await request.json();
  batchProgress = {
    total: body.total || 0,
    current: body.current || 0,
    currentCode: body.currentCode || '',
    fundName: body.fundName || '',
    status: body.status || 'idle'
  };
  return NextResponse.json({ success: true });
}
