import { NextRequest, NextResponse } from 'next/server';
import https from 'https';
import http from 'http';

// 使用axios来下载PDF文件
async function downloadFile(url: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https') ? https : http;
    
    console.log(`正在下载: ${url}`);
    
    const req = client.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/pdf,*/*',
        'Referer': 'https://www.icbc.com.cn/',
      }
    }, (res) => {
      // 处理重定向
      if (res.statusCode === 301 || res.statusCode === 302) {
        const redirectUrl = res.headers.location;
        console.log(`重定向到: ${redirectUrl}`);
        if (redirectUrl) {
          downloadFile(redirectUrl.startsWith('/') ? new URL(redirectUrl, url).href : redirectUrl)
            .then(resolve)
            .catch(reject);
          return;
        }
      }
      
      if (res.statusCode !== 200) {
        reject(new Error(`下载失败，状态码: ${res.statusCode}`));
        return;
      }
      
      const chunks: Buffer[] = [];
      let downloaded = 0;
      const totalSize = parseInt(res.headers['content-length'] || '0', 10);
      
      res.on('data', (chunk: Buffer) => {
        chunks.push(chunk);
        downloaded += chunk.length;
        if (totalSize > 0) {
          const percent = ((downloaded / totalSize) * 100).toFixed(0);
          process.stdout.write(`\r下载进度: ${percent}%`);
        }
      });
      
      res.on('end', () => {
        console.log('\n下载完成');
        resolve(Buffer.concat(chunks));
      });
      
      res.on('error', (err) => {
        reject(err);
      });
    });
    
    req.on('error', (err) => {
      reject(err);
    });
    
    req.setTimeout(60000, () => {
      req.destroy();
      reject(new Error('下载超时'));
    });
  });
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const pdfUrl = searchParams.get('url');
    const fundCode = searchParams.get('fundCode') || 'fund';
    const title = searchParams.get('title') || '招募说明书';

    if (!pdfUrl) {
      return NextResponse.json(
        { error: 'PDF链接不能为空' },
        { status: 400 }
      );
    }

    console.log(`\n开始下载PDF: ${pdfUrl}`);

    // 下载PDF文件
    const pdfBuffer = await downloadFile(pdfUrl);
    
    // 生成文件名
    const fileName = `${fundCode}_${title.replace(/[^\w\u4e00-\u9fa5]/g, '_')}.pdf`;
    
    console.log(`文件大小: ${(pdfBuffer.length / 1024).toFixed(2)} KB`);
    console.log(`文件名: ${fileName}`);

    // 返回PDF文件
    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${encodeURIComponent(fileName)}"`,
        'Content-Length': pdfBuffer.length.toString(),
        'Cache-Control': 'no-cache',
      },
    });

  } catch (error) {
    console.error('下载PDF失败:', error);
    return NextResponse.json(
      { 
        error: '下载PDF失败', 
        details: error instanceof Error ? error.message : '未知错误',
        hint: '请确保PDF链接有效且可访问'
      },
      { status: 500 }
    );
  }
}

// 也支持POST请求
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { pdfUrl, fundCode, title } = body;

    if (!pdfUrl) {
      return NextResponse.json(
        { error: 'PDF链接不能为空' },
        { status: 400 }
      );
    }

    // 下载PDF文件
    const pdfBuffer = await downloadFile(pdfUrl);
    
    // 生成文件名
    const fileName = `${fundCode || 'fund'}_${(title || '招募说明书').replace(/[^\w\u4e00-\u9fa5]/g, '_')}.pdf`;

    // 返回PDF文件
    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${encodeURIComponent(fileName)}"`,
        'Content-Length': pdfBuffer.length.toString(),
      },
    });

  } catch (error) {
    console.error('下载PDF失败:', error);
    return NextResponse.json(
      { 
        error: '下载PDF失败', 
        details: error instanceof Error ? error.message : '未知错误' 
      },
      { status: 500 }
    );
  }
}
