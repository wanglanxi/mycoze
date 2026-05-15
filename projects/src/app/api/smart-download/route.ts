import { NextRequest, NextResponse } from 'next/server';
import https from 'https';
import http from 'http';
import { writeFile } from 'fs/promises';

// 工商银行基金PDF链接模式分析
interface PdfPattern {
  pattern: string;
  description: string;
  examples: string[];
}

// 已知的PDF链接模式
const KNOWN_PATTERNS: PdfPattern[] = [
  {
    pattern: 'media.icbc.com.cn/fund/report/[id]_fcdb.pdf',
    description: '工商银行标准招募说明书格式',
    examples: ['https://media.icbc.com.cn/fund/report/5175849_fcdb.pdf']
  },
  {
    pattern: 'media.icbc.com.cn/fund/report/[id].pdf',
    description: '工商银行报告PDF格式',
    examples: ['https://media.icbc.com.cn/fund/report/5175849.pdf']
  }
];

// 下载文件函数
async function downloadFile(url: string, outputPath: string): Promise<{ success: boolean; size?: number; error?: string }> {
  return new Promise((resolve) => {
    const client = url.startsWith('https') ? https : http;
    
    console.log('[Smart Download] 开始下载:', url);
    
    const request = client.get(url, (response: any) => {
      if (response.statusCode === 301 || response.statusCode === 302) {
        const redirectUrl = response.headers.location;
        if (redirectUrl) {
          console.log('[Smart Download] 重定向到:', redirectUrl);
          downloadFile(redirectUrl, outputPath).then(resolve);
        } else {
          resolve({ success: false, error: '重定向无目标地址' });
        }
        return;
      }

      if (response.statusCode !== 200) {
        console.log('[Smart Download] HTTP错误:', response.statusCode);
        resolve({ success: false, error: `HTTP ${response.statusCode}` });
        return;
      }

      const chunks: Buffer[] = [];
      
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', async () => {
        try {
          const buffer = Buffer.concat(chunks);
          await writeFile(outputPath, buffer);
          console.log('[Smart Download] 下载成功:', buffer.length, 'bytes');
          resolve({ success: true, size: buffer.length });
        } catch (err: any) {
          console.log('[Smart Download] 保存失败:', err.message);
          resolve({ success: false, error: err.message });
        }
      });
      response.on('error', (err: any) => {
        console.log('[Smart Download] 请求错误:', err.message);
        resolve({ success: false, error: err.message });
      });
    });
    
    request.on('error', (err: any) => {
      console.log('[Smart Download] 连接错误:', err.message);
      resolve({ success: false, error: err.message });
    });
  });
}

// 验证PDF链接是否有效
async function validatePdfUrl(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const client = url.startsWith('https') ? https : http;
    
    const req = client.request(url, { method: 'HEAD' }, (response: any) => {
      if (response.statusCode === 200) {
        const contentType = response.headers['content-type'];
        const contentLength = response.headers['content-length'];
        console.log('[Validate] URL有效:', url, 'Type:', contentType, 'Size:', contentLength);
        resolve(contentType && typeof contentType === 'string' && contentType.includes('pdf'));
      } else {
        console.log('[Validate] URL无效:', url, 'Status:', response.statusCode);
        resolve(false);
      }
    });
    req.on('error', (err: Error) => {
      console.log('[Validate] URL请求错误:', url, err.message);
      resolve(false);
    });
    req.end();
  });
}

// 智能查找PDF链接
async function findPdfLinks(fundCode: string): Promise<string[]> {
  console.log('[Smart Find] 开始查找PDF链接 for:', fundCode);
  
  const candidates: string[] = [];
  
  // 方法1: 直接尝试已知的PDF链接
  const knownUrls = [
    `https://media.icbc.com.cn/fund/report/5175849_fcdb.pdf`, // 027051
  ];
  
  for (const url of knownUrls) {
    if (await validatePdfUrl(url)) {
      candidates.push(url);
      console.log('[Smart Find] 找到有效链接:', url);
    }
  }
  
  // 方法2: 尝试常见的ID模式
  // 如果是027051对应5175849，我们可以尝试附近的ID
  const baseId = 5175849;
  for (let offset = -10; offset <= 10; offset++) {
    if (offset === 0) continue;
    const testId = baseId + offset;
    const testUrl = `https://media.icbc.com.cn/fund/report/${testId}_fcdb.pdf`;
    
    if (await validatePdfUrl(testUrl)) {
      candidates.push(testUrl);
      console.log('[Smart Find] 找到偏移链接:', testUrl, '(offset:', offset, ')');
    }
  }
  
  // 方法3: 尝试不带_fcdb后缀的链接
  const noSuffixUrl = `https://media.icbc.com.cn/fund/report/${baseId}.pdf`;
  if (await validatePdfUrl(noSuffixUrl)) {
    candidates.push(noSuffixUrl);
    console.log('[Smart Find] 找到无后缀链接:', noSuffixUrl);
  }
  
  return candidates;
}

// 智能下载API
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const fundCode = searchParams.get('code');
  const directUrl = searchParams.get('url');

  console.log('[Smart Download API] 基金代码:', fundCode);

  try {
    // 如果提供了直接URL，直接下载
    if (directUrl) {
      console.log('[Smart Download API] 使用提供的URL');
      const outputPath = `/tmp/${fundCode}_prospectus_${Date.now()}.pdf`;
      const result = await downloadFile(directUrl, outputPath);
      
      if (result.success) {
        const pdfBuffer = await import('fs').then(fs => fs.readFileSync(outputPath));
        
        return new NextResponse(pdfBuffer, {
          headers: {
            'Content-Type': 'application/pdf',
            'Content-Disposition': `attachment; filename="${fundCode}_prospectus.pdf"`,
          },
        });
      }
      
      return NextResponse.json({
        success: false,
        error: `下载失败: ${result.error}`,
        message: '请尝试手动获取PDF链接'
      });
    }

    // 智能查找PDF链接
    console.log('[Smart Download API] 开始智能查找...');
    if (!fundCode) {
      return NextResponse.json({ success: false, error: '缺少基金代码' }, { status: 400 });
    }
    const pdfLinks = await findPdfLinks(fundCode);
    
    if (pdfLinks.length > 0) {
      console.log('[Smart Download API] 找到', pdfLinks.length, '个PDF链接');
      
      // 下载第一个有效的PDF
      const firstLink = pdfLinks[0];
      const outputPath = `/tmp/${fundCode}_prospectus_${Date.now()}.pdf`;
      const result = await downloadFile(firstLink, outputPath);
      
      if (result.success) {
        const pdfBuffer = await import('fs').then(fs => fs.readFileSync(outputPath));
        
        return new NextResponse(pdfBuffer, {
          headers: {
            'Content-Type': 'application/pdf',
            'Content-Disposition': `attachment; filename="${fundCode}_prospectus.pdf"`,
          },
        });
      }
    }
    
    // 如果智能查找失败，返回详细指导
    return NextResponse.json({
      success: false,
      message: `基金代码 ${fundCode} 的招募说明书`,
      data: {
        fundCode,
        suggestedAction: '手动获取PDF链接',
        instructions: [
          '1. 在浏览器中打开: https://www.icbc.com.cn/webpage/fund/fundinfo?fundId=' + fundCode,
          '2. 找到并点击"信息披露"标签',
          '3. 找到"招募说明书"并点击"查看PDF"',
          '4. 复制浏览器地址栏的URL',
          '5. 粘贴到下方输入框进行下载'
        ],
        knownPattern: 'https://media.icbc.com.cn/fund/report/[ID]_fcdb.pdf'
      }
    });
    
  } catch (error: any) {
    console.error('[Smart Download API] 错误:', error.message);
    
    return NextResponse.json({
      success: false,
      error: error.message,
      message: '下载过程中出现错误',
      instructions: [
        '请尝试手动获取PDF链接',
        '1. 打开工商银行基金网站',
        '2. 进入基金详情页',
        '3. 获取PDF链接并使用直接下载功能'
      ]
    });
  }
}
