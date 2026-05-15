import { NextRequest, NextResponse } from 'next/server';
import { FetchClient, Config } from 'coze-coding-dev-sdk';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const fundCode = searchParams.get('code');

    if (!fundCode || typeof fundCode !== 'string') {
      return NextResponse.json(
        { error: '基金代码不能为空' },
        { status: 400 }
      );
    }

    const cleanedCode = fundCode.trim();
    
    // 工商银行基金详情页URL
    const fundInfoUrl = `http://www.icbc.com.cn/webpage/fund/fundinfo?fundId=${encodeURIComponent(cleanedCode)}`;
    
    // 获取基金详情页
    const config = new Config({ timeout: 30000 });
    const client = new FetchClient(config);
    
    const response = await client.fetch(fundInfoUrl);
    
    if (response.status_code !== 0) {
      return NextResponse.json({
        success: false,
        error: '无法访问工商银行基金页面',
        details: response.status_message,
        fundInfoUrl: fundInfoUrl
      }, { status: 500 });
    }

    // 提取页面中的所有链接
    const links: Array<{title: string; url: string}> = [];
    
    for (const item of response.content || []) {
      if (item.type === 'link' && item.url) {
        links.push({
          title: item.text || '文档',
          url: item.url
        });
      }
    }

    // 查找招募说明书相关的链接
    const prospectusLinks = links.filter(link => 
      link.title.includes('招募说明书') || 
      link.url.includes('report') ||
      link.url.includes('招募')
    );

    // 提取文本内容用于解析
    const textContent = response.content
      ?.filter((item: any) => item.type === 'text')
      ?.map((item: any) => item.text || '')
      ?.join('\n') || '';

    // 解析文档列表
    const documents: Array<{title: string; date: string; type: string; hasPdf: boolean}> = [];
    const docRegex = /·\s*([^\|]+?)\s*\|?\s*（(\d{4}-\d{2}-\d{2}）)/g;
    let match;
    while ((match = docRegex.exec(textContent)) !== null) {
      const title = match[1].trim().replace(/\*\*/g, '');
      const date = match[2].trim();
      
      let type = '其他';
      if (title.includes('招募说明书') && !title.includes('产品资料概要')) {
        type = '招募说明书';
      } else if (title.includes('基金合同')) {
        type = '基金合同';
      } else if (title.includes('托管协议')) {
        type = '托管协议';
      } else if (title.includes('产品资料概要')) {
        type = '产品资料概要';
      } else if (title.includes('发售公告')) {
        type = '发售公告';
      }
      
      // 检查是否有对应的PDF链接
      const hasPdf = prospectusLinks.some(link => 
        link.url.includes('.pdf') ||
        (link.title && link.title.includes(title.substring(0, 10)))
      );
      
      documents.push({ title, date, type, hasPdf });
    }

    // 按日期排序
    documents.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    // 筛选招募说明书
    const prospectusList = documents.filter(doc => doc.type === '招募说明书');

    // 尝试找到第一个可下载的招募说明书
    let directDownload: {url: string; fileName: string} | null = null;
    
    // 查找PDF链接
    const pdfLinks = links.filter(link => 
      link.url.toLowerCase().includes('.pdf') ||
      link.url.includes('report')
    );

    if (pdfLinks.length > 0) {
      const pdfLink = pdfLinks[0];
      const filename = pdfLink.url.split('/').pop() || `${cleanedCode}_招募说明书.pdf`;
      directDownload = {
        url: pdfLink.url,
        fileName: filename
      };
    }

    return NextResponse.json({
      success: true,
      data: {
        fundCode: cleanedCode,
        fundName: response.title || '',
        fundInfoUrl: fundInfoUrl,
        documents: documents,
        prospectusList: prospectusList,
        allLinks: links,
        pdfLinks: pdfLinks,
        directDownload: directDownload
      }
    });
  } catch (error) {
    console.error('获取基金信息失败:', error);
    return NextResponse.json(
      { error: '获取基金信息失败', details: error instanceof Error ? error.message : '未知错误' },
      { status: 500 }
    );
  }
}
