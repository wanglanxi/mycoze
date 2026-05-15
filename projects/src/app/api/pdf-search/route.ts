import { NextRequest, NextResponse } from 'next/server';
import { FetchClient } from 'coze-coding-dev-sdk';

const fetchClient = new FetchClient();

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const fundCode = searchParams.get('code');

  if (!fundCode) {
    return NextResponse.json({ 
      success: false, 
      error: '请提供基金代码' 
    }, { status: 400 });
  }

  try {
    // 访问工商银行基金详情页
    const fundUrl = `https://www.icbc.com.cn/webpage/fund/fundinfo?fundId=${fundCode}`;
    
    const response = await fetchClient.fetch(fundUrl);

    if (!response.content || response.content.length === 0) {
      return NextResponse.json({
        success: false,
        error: '无法访问基金详情页',
        fundCode,
        fundUrl
      });
    }

    // 提取页面内容
    const pageContent = response.content
      .filter(item => item.type === 'text')
      .map(item => item.text || '')
      .join('\n');

    // 尝试提取PDF链接
    const pdfLinks: Array<{url: string, title: string}> = [];
    
    // 查找所有PDF相关链接
    const pdfPattern = /https?:\/\/[^\s"'<>]+\.pdf[^\s"'<>]*/gi;
    const pdfMatches = pageContent.match(pdfPattern);
    
    if (pdfMatches) {
      pdfMatches.forEach(url => {
        pdfLinks.push({
          url: url.split('"')[0].split("'")[0].split('&')[0],
          title: 'PDF文档'
        });
      });
    }

    // 查找media.icbc链接
    const mediaPattern = /https?:\/\/media\.icbc\.com\.cn[^\s"'<>]*/gi;
    const mediaMatches = pageContent.match(mediaPattern);
    
    if (mediaMatches) {
      mediaMatches.forEach(url => {
        if (!pdfLinks.find(l => l.url === url)) {
          pdfLinks.push({
            url: url.split('"')[0].split("'")[0],
            title: 'ICBC媒体文档'
          });
        }
      });
    }

    // 提取基金名称
    let fundName = '';
    const nameMatch = pageContent.match(/([\u4e00-\u9fa5]{2,20}(?:混合|股票|债券|指数|货币|ETF|LOF))(?:\s*[\uff08\(]?[\u4e00-\u9fa5]{0,10}[\uff09\)]?\s*[0-9]{6})?/);
    if (nameMatch) {
      fundName = nameMatch[0];
    }

    // 提取招募说明书关键词
    const hasProspectus = pageContent.includes('招募说明书') || 
                          pageContent.includes('招募说明') ||
                          pageContent.includes('招募');
    
    // 提取信息披露
    const hasDisclosure = pageContent.includes('信息披露') || 
                          pageContent.includes('披露');

    return NextResponse.json({
      success: true,
      data: {
        fundCode,
        fundName: fundName || `基金 ${fundCode}`,
        fundUrl,
        hasProspectus,
        hasDisclosure,
        pdfLinksFound: pdfLinks.length,
        pdfLinks: pdfLinks.slice(0, 10),
        message: pdfLinks.length > 0 
          ? `成功找到 ${pdfLinks.length} 个PDF链接`
          : '未在页面源码中找到PDF链接（可能需要JavaScript动态加载）',
        instructions: pdfLinks.length === 0 ? [
          '1. 由于PDF链接是JavaScript动态生成的，无法自动获取',
          '2. 请手动访问基金详情页',
          '3. 点击"信息披露"标签',
          '4. 找到"招募说明书"并点击"查看PDF"',
          '5. 复制浏览器地址栏的URL',
          '6. 使用"直接下载"功能粘贴链接下载'
        ] : []
      }
    });

  } catch (error: any) {
    console.error('[PDF Search] Error:', error.message);
    
    return NextResponse.json({
      success: false,
      error: `获取失败: ${error.message}`,
      fundCode,
      fallbackUrl: `https://www.icbc.com.cn/webpage/fund/fundinfo?fundId=${fundCode}`
    }, { status: 500 });
  }
}
