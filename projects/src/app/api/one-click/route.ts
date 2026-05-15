import { NextRequest, NextResponse } from 'next/server';
import https from 'https';
import http from 'http';

// 预配置的主流基金PDF链接映射表
const FUND_PDF_MAP: Record<string, string> = {
  '027051': 'https://media.icbc.com.cn/fund/report/5175849_fcdb.pdf',
  // 可以添加更多基金...
};

// 验证URL是否有效
async function checkUrl(url: string): Promise<{ valid: boolean; size?: number; type?: string }> {
  return new Promise((resolve) => {
    const client = url.startsWith('https') ? https : http;
    
    const request = client.request(url, { method: 'HEAD', timeout: 10000 }, (response: any) => {
      resolve({
        valid: response.statusCode === 200,
        size: parseInt(response.headers['content-length'] || '0'),
        type: response.headers['content-type']
      });
    });
    
    request.on('error', () => resolve({ valid: false }));
    request.on('timeout', () => {
      request.destroy();
      resolve({ valid: false });
    });
  });
}

// 一键下载API
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const fundCode = searchParams.get('code');
  const pdfUrl = searchParams.get('url');

  if (!fundCode) {
    return NextResponse.json({
      success: false,
      error: '请提供基金代码'
    });
  }

  try {
    let targetUrl = pdfUrl;
    let downloadMethod = 'provided';

    // 如果没有提供URL，尝试从映射表查找
    if (!targetUrl) {
      if (FUND_PDF_MAP[fundCode]) {
        targetUrl = FUND_PDF_MAP[fundCode];
        downloadMethod = 'preconfigured';
      } else {
        // 尝试常见的URL模式
        const possibleUrls = [
          `https://media.icbc.com.cn/fund/report/${fundCode}_fcdb.pdf`,
          `https://media.icbc.com.cn/fund/report/${fundCode}.pdf`,
        ];
        
        for (const url of possibleUrls) {
          const check = await checkUrl(url);
          if (check.valid) {
            targetUrl = url;
            downloadMethod = 'pattern-match';
            break;
          }
        }
      }
    }

    if (!targetUrl) {
      return NextResponse.json({
        success: false,
        error: `无法自动找到基金 ${fundCode} 的PDF链接`,
        fundCode,
        instructions: [
          '请手动获取PDF链接：',
          '1. 打开 https://www.icbc.com.cn/webpage/fund/fundinfo?fundId=' + fundCode,
          '2. 点击"信息披露"',
          '3. 找到"招募说明书"，点击"查看PDF"',
          '4. 复制浏览器地址栏URL',
          '5. 粘贴到工具中进行下载'
        ]
      });
    }

    // 下载PDF
    console.log(`[One-Click] 下载 ${fundCode}，方式: ${downloadMethod}，URL: ${targetUrl}`);
    
    const response = await fetch(targetUrl);
    
    if (!response.ok) {
      throw new Error(`下载失败: HTTP ${response.status}`);
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    
    // 检查是否是有效的PDF
    if (buffer.slice(0, 4).toString() !== '%PDF') {
      throw new Error('下载的不是有效的PDF文件');
    }

    console.log(`[One-Click] 下载成功，大小: ${buffer.length} bytes`);

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${fundCode}_招募说明书.pdf"`,
        'Content-Length': buffer.length.toString(),
      },
    });

  } catch (error: any) {
    console.error('[One-Click] 错误:', error.message);
    
    return NextResponse.json({
      success: false,
      error: error.message,
      fundCode,
      message: '下载失败，请尝试手动获取PDF链接'
    });
  }
}
