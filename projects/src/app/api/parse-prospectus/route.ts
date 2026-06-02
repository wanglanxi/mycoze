import { NextRequest, NextResponse } from 'next/server';
import { spawn, ChildProcess } from 'child_process';
import path from 'path';
import { writeFile, unlink, readFile } from 'fs/promises';
import { existsSync } from 'fs';

// 进度状态（与batch-progress共享）
let batchProgress = {
  total: 0,
  current: 0,
  currentCode: '',
  fundName: '',
  status: 'idle' as 'idle' | 'processing' | 'completed' | 'error'
};

// 导出给其他路由使用
export { batchProgress };

// 更新进度的辅助函数
async function updateProgress(total: number, current: number, currentCode: string, fundName: string, status: 'idle' | 'processing' | 'completed' | 'error') {
  batchProgress = { total, current, currentCode, fundName, status };
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const code = searchParams.get('code');

  if (!code) {
    return NextResponse.json(
      { success: false, error: '请提供基金代码' },
      { status: 400 }
    );
  }

  if (!/^\d{6}$/.test(code)) {
    return NextResponse.json(
      { success: false, error: '基金代码必须是6位数字' },
      { status: 400 }
    );
  }

  try {
    const scriptPath = path.join(process.cwd(), 'scripts', 'query_fund.py');
    
    const result = await new Promise<{ stdout: string; stderr: string; code: number }>((resolve, reject) => {
      const childProcess: ChildProcess = spawn('python3', [scriptPath, code], {
        cwd: path.join(process.cwd()),
      });

      let stdout = '';
      let stderr = '';

      childProcess.stdout?.on('data', (data: Buffer) => {
        stdout += data.toString();
      });

      childProcess.stderr?.on('data', (data: Buffer) => {
        stderr += data.toString();
      });

      childProcess.on('close', (code: number | null) => {
        resolve({ stdout, stderr, code: code || 0 });
      });

      childProcess.on('error', (err: Error) => {
        reject(err);
      });

      // 30秒超时
      setTimeout(() => {
        childProcess.kill();
        reject(new Error('查询超时'));
      }, 30000);
    });

    if (result.code === 0 && result.stdout) {
      try {
        const data = JSON.parse(result.stdout);
        
        // 检查是否有错误
        if (data.error) {
          return NextResponse.json(
            { success: false, error: data.error },
            { status: 500 }
          );
        }

        return NextResponse.json({
          success: true,
          data: data,
        });
      } catch (parseError) {
        return NextResponse.json(
          { success: false, error: '数据解析失败' },
          { status: 500 }
        );
      }
    } else {
      return NextResponse.json(
        { success: false, error: result.stderr || '查询失败' },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error('查询基金信息失败:', error);
    return NextResponse.json(
      { success: false, error: '服务器内部错误' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json(
        { success: false, error: '请上传Excel文件' },
        { status: 400 }
      );
    }

    // 检查文件类型
    const fileName = file.name.toLowerCase();
    if (!fileName.endsWith('.xlsx') && !fileName.endsWith('.xls')) {
      return NextResponse.json(
        { success: false, error: '请上传Excel文件(.xlsx或.xls)' },
        { status: 400 }
      );
    }

    // 保存上传的文件
    const inputPath = path.join('/tmp', `input_${Date.now()}.xlsx`);
    const outputPath = path.join('/tmp', `output_${Date.now()}.xlsx`);
    
    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(inputPath, buffer);

    // 重置进度状态
    await updateProgress(0, 0, '', '', 'idle');

    // 执行批量处理
    const scriptPath = path.join(process.cwd(), 'scripts', 'batch_query.py');
    
    const result = await new Promise<{ stdout: string; stderr: string; code: number }>((resolve, reject) => {
      // 更新状态为处理中
      batchProgress = { ...batchProgress, status: 'processing' };
      
      const childProcess: ChildProcess = spawn('python3', [scriptPath, inputPath, outputPath], {
        cwd: path.join(process.cwd()),
      });

      let stdout = '';
      let stderr = '';

      // 解析进度输出
      childProcess.stdout?.on('data', (data: Buffer) => {
        const output = data.toString();
        stdout += output;
        
        // 解析进度行: "PROGRESS:current/total-fundCode-fundName"
        const progressMatch = output.match(/PROGRESS:(\d+)\/(\d+)-([^-]+)-(.+)/);
        if (progressMatch) {
          batchProgress = {
            total: parseInt(progressMatch[2]),
            current: parseInt(progressMatch[1]),
            currentCode: progressMatch[3],
            fundName: progressMatch[4],
            status: 'processing'
          };
        }
      });

      childProcess.stderr?.on('data', (data: Buffer) => {
        stderr += data.toString();
      });

      childProcess.on('close', (code: number | null) => {
        resolve({ stdout, stderr, code: code || 0 });
      });

      childProcess.on('error', (err: Error) => {
        reject(err);
      });

      // 5分钟超时（批量处理可能需要更长时间）
      setTimeout(() => {
        childProcess.kill();
        reject(new Error('处理超时'));
      }, 300000);
    });

    // 清理输入文件
    try {
      await unlink(inputPath);
    } catch (e) {
      // ignore
    }

    if (result.code === 0 && existsSync(outputPath)) {
      // 更新进度为完成
      await updateProgress(batchProgress.total, batchProgress.total, '', '', 'completed');
      
      // 读取输出文件
      const outputBuffer = await readFile(outputPath);
      
      // 清理输出文件
      try {
        await unlink(outputPath);
      } catch (e) {
        // ignore
      }

      // 将 Buffer 转换为 Uint8Array 以兼容 NextResponse
      const uint8Array = new Uint8Array(outputBuffer);

      return new NextResponse(uint8Array, {
        status: 200,
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="fund_query_results.xlsx"`,
        },
      });
    } else {
      // 更新进度为错误
      await updateProgress(batchProgress.total, batchProgress.current, batchProgress.currentCode, batchProgress.fundName, 'error');
      
      return NextResponse.json(
        { success: false, error: result.stderr || '批量处理失败' },
        { status: 500 }
      );
    }
  } catch (error) {
    // 更新进度为错误
    await updateProgress(batchProgress.total, batchProgress.current, batchProgress.currentCode, batchProgress.fundName, 'error');
    console.error('批量处理失败:', error);
    return NextResponse.json(
      { success: false, error: '服务器内部错误' },
      { status: 500 }
    );
  }
}
