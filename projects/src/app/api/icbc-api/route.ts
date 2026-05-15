import { NextRequest, NextResponse } from 'next/server';
import https from 'https';
import crypto from 'crypto';

const API_HOST = 'papi.icbc.com.cn';
const API_PATH = '/fundPage/fundOverview/fundDocument';
const SSL_OP_ALLOW_UNSAFE_LEGACY_RENEGOTIATION = 0x00040000;

function fetchFromIcbc(fundCode: string): Promise<any> {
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
          resolve(JSON.parse(data));
        } catch (e) {
          reject(new Error('解析响应失败: ' + data.substring(0, 200)));
        }
      });
    });

    req.on('error', (e) => reject(e));
    req.write(body);
    req.end();
  });
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const fundCode = searchParams.get('code');

  if (!fundCode) {
    return NextResponse.json({ success: false, message: '请提供基金代码' });
  }

  try {
    const result = await fetchFromIcbc(fundCode);
    const documents: any[] = result?.data?.list || [];
    
    const prospectus = documents.find((doc: any) => doc.displayName?.includes('招募说明书'));
    
    if (prospectus && prospectus.oaasUrl) {
      const pdfUrl = 'https:' + prospectus.oaasUrl;
      try {
        const pdfResp = await fetch(pdfUrl, { signal: AbortSignal.timeout(15000) });
        if (pdfResp.ok) {
          const buffer = Buffer.from(await pdfResp.arrayBuffer());
          const fileName = `${fundCode}_招募说明书_${prospectus.displayTime || new Date().toISOString().split('T')[0]}.pdf`;
          return new NextResponse(buffer, {
            headers: {
              'Content-Type': 'application/pdf',
              'Content-Disposition': `attachment; filename="${encodeURIComponent(fileName)}"`,
            },
          });
        }
      } catch (e) {
        // return JSON
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        fundCode,
        count: documents.length,
        documents: documents.map((doc: any) => ({
          title: doc.displayName,
          date: doc.displayTime,
          pdfUrl: doc.oaasUrl ? 'https:' + doc.oaasUrl : null,
        })),
        prospectus: prospectus ? {
          title: prospectus.displayName,
          date: prospectus.displayTime,
          pdfUrl: 'https:' + prospectus.oaasUrl,
        } : null,
      }
    });

  } catch (error: any) {
    return NextResponse.json({
      success: false,
      message: `获取失败: ${error.message}`,
      data: { fundCode }
    });
  }
}

export const dynamic = 'force-dynamic';
export const maxDuration = 30;
