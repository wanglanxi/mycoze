import { NextRequest, NextResponse } from 'next/server';
import https from 'https';
import crypto from 'crypto';
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';

const API_HOST = 'papi.icbc.com.cn';
const API_PATH = '/fundPage/fundOverview/fundDocument';
const SSL_OP_LEGACY_SERVER_CONNECT = 0x00040000;

interface ParsedProspectus {
  productCode: string;
  productName: string;
  fundManager: string;
  purchaseFeeRate: string;
  redemptionFeeRate: string;
  riskDisclosureSection: string;
  rawText: string;
}

// 获取招募说明书PDF链接
async function fetchProspectusUrl(fundCode: string): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({
      fundId: fundCode,
      fundCode: fundCode,
      pageNo: 1,
      pageSize: 20,
      busiType: '0',
      docType: ''
    });

    const agent = new https.Agent({
      rejectUnauthorized: false,
      secureOptions: crypto.constants.SSL_OP_LEGACY_SERVER_CONNECT,
      keepAlive: true,
    });

    const options: https.RequestOptions = {
      hostname: API_HOST,
      path: API_PATH,
      method: 'POST',
      agent,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Content-Type': 'application/json',
        'Accept': 'application/json, text/plain, */*',
        'Referer': `https://www.icbc.com.cn/webpage/fund/fundinfo?fundId=${fundCode}`,
        'Origin': 'https://www.icbc.com.cn'
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        try {
          const result = JSON.parse(data);
          const documents: any[] = result?.data?.list || [];
          const prospectus = documents.find((doc: any) => doc.displayName?.includes('招募说明书'));
          if (prospectus && prospectus.oaasUrl) {
            resolve('https:' + prospectus.oaasUrl);
          } else {
            resolve(null);
          }
        } catch (e) {
          reject(new Error('解析API响应失败'));
        }
      });
    });

    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

// 下载PDF
async function downloadPdf(url: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const agent = new https.Agent({
      rejectUnauthorized: false,
      secureOptions: crypto.constants.SSL_OP_LEGACY_SERVER_CONNECT,
    });

    const req = https.get(url, { agent }, (res) => {
      if (res.statusCode !== 200) {
        reject(new Error(`下载失败: ${res.statusCode}`));
        return;
      }
      const chunks: Buffer[] = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => resolve(Buffer.concat(chunks)));
    });

    req.on('error', reject);
    req.setTimeout(30000, () => {
      req.destroy();
      reject(new Error('下载超时'));
    });
  });
}

// 使用Python脚本解析PDF
async function parsePdfWithPython(pdfBuffer: Buffer, fundCode: string): Promise<ParsedProspectus> {
  return new Promise((resolve, reject) => {
    // 保存PDF到临时文件
    const tmpDir = '/tmp';
    const pdfPath = path.join(tmpDir, `prospectus_${Date.now()}.pdf`);
    
    fs.writeFileSync(pdfPath, pdfBuffer);

    const scriptPath = path.join(process.cwd(), 'scripts', 'parse_pdf.py');
    
    const python = spawn('python3', [scriptPath, pdfPath, fundCode]);
    
    let stdout = '';
    let stderr = '';

    python.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    python.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    python.on('close', (code) => {
      // 清理临时文件
      try {
        fs.unlinkSync(pdfPath);
      } catch (e) {
        // ignore
      }

      if (code === 0) {
        try {
          const result = JSON.parse(stdout);
          if (result.error) {
            reject(new Error(result.error));
          } else {
            resolve(result);
          }
        } catch (e) {
          reject(new Error('解析结果格式错误'));
        }
      } else {
        reject(new Error(stderr || 'Python解析失败'));
      }
    });

    python.on('error', (err) => {
      reject(err);
    });
  });
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const fundCode = searchParams.get('code');

  if (!fundCode) {
    return NextResponse.json({
      success: false,
      error: '请提供基金代码'
    });
  }

  try {
    // 1. 获取PDF链接
    const pdfUrl = await fetchProspectusUrl(fundCode);
    if (!pdfUrl) {
      return NextResponse.json({
        success: false,
        error: '未找到该基金的招募说明书'
      });
    }

    // 2. 下载PDF
    const pdfBuffer = await downloadPdf(pdfUrl);

    // 3. 使用Python解析PDF
    const parsed = await parsePdfWithPython(pdfBuffer, fundCode);

    return NextResponse.json({
      success: true,
      data: parsed,
      pdfUrl: pdfUrl
    });

  } catch (error: any) {
    return NextResponse.json({
      success: false,
      error: '解析失败: ' + error.message
    });
  }
}
