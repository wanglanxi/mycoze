import { NextRequest, NextResponse } from 'next/server';

// 存储活跃的下载会话
const downloadSessions = new Map<string, {
  fundCode: string;
  fundName?: string;
  pdfUrl: string;
  fileName: string;
  createdAt: Date;
}>();

export async function POST(request: NextRequest) {
  try {
    const { fundCode, pdfUrl, fileName } = await request.json();
    
    if (!fundCode || !pdfUrl) {
      return NextResponse.json(
        { error: '基金代码和PDF链接不能为空' },
        { status: 400 }
      );
    }

    // 生成会话ID
    const sessionId = `${fundCode}_${Date.now()}`;
    
    // 存储下载信息
    downloadSessions.set(sessionId, {
      fundCode: fundCode as string,
      pdfUrl: pdfUrl as string,
      fileName: (fileName as string) || `${fundCode}_招募说明书.pdf`,
      createdAt: new Date()
    });

    // 清理过期的会话（1小时后过期）
    setTimeout(() => {
      downloadSessions.delete(sessionId);
    }, 60 * 60 * 1000);

    return NextResponse.json({
      success: true,
      sessionId,
      downloadUrl: `/api/download/${sessionId}`,
      fileName: fileName || `${fundCode}_招募说明书.pdf`,
      message: '下载会话已创建'
    });
  } catch (error) {
    console.error('创建下载会话失败:', error);
    return NextResponse.json(
      { error: '创建下载会话失败' },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({
    message: 'PDF下载API',
    usage: 'POST /api/download with { fundCode, pdfUrl, fileName }'
  });
}
