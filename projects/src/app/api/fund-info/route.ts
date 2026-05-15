import { NextRequest, NextResponse } from 'next/server';
import { FetchClient, Config } from 'coze-coding-dev-sdk';

interface ParsedDoc {
  title: string;
  date: string;
  pdfUrl?: string;
  type?: string;
  docType: string;
}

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
    
    // 工商银行基金详情页URL（信息披露页面）
    const fundInfoUrl = `http://www.icbc.com.cn/webpage/fund/fundinfo?fundId=${encodeURIComponent(cleanedCode)}`;
    
    const config = new Config({ timeout: 30000 });
    const client = new FetchClient(config);
    
    // 尝试获取基金详情页面
    const response = await client.fetch(fundInfoUrl);
    
    if (response.status_code !== 0) {
      return NextResponse.json({
        success: false,
        error: '无法访问工商银行基金页面',
        details: response.status_message,
        fundCode: cleanedCode,
        fundInfoUrl: fundInfoUrl
      }, { status: 500 });
    }

    // 解析页面内容
    const content = response.content || [];
    const documents: ParsedDoc[] = [];
    
    // 从文本内容中解析文档列表
    const fullText = content
      .filter(item => item.type === 'text')
      .map(item => item.text || '')
      .join('\n');
    
    // 解析文档列表（格式：标题 + 日期）
    const docRegex = /·\s*([^\|]+)\|?\s*（(\d{4}-\d{2}-\d{2}）)/g;
    let match;
    while ((match = docRegex.exec(fullText)) !== null) {
      const title = match[1].trim();
      const date = match[2].trim();
      
      // 根据标题判断文档类型
      let docType = '其他';
      if (title.includes('招募说明书') && !title.includes('产品资料概要')) {
        docType = '招募说明书';
      } else if (title.includes('基金合同')) {
        docType = '基金合同';
      } else if (title.includes('托管协议')) {
        docType = '托管协议';
      } else if (title.includes('产品资料概要')) {
        docType = '产品资料概要';
      } else if (title.includes('发售公告') || title.includes('认购')) {
        docType = '发售公告';
      } else if (title.includes('年度报告') || title.includes('中期报告')) {
        docType = '定期报告';
      }
      
      documents.push({
        title: title,
        date: date,
        docType: docType
      });
    }

    // 尝试从链接中提取PDF URL
    const allLinks: Array<{title: string; url: string}> = [];
    for (const item of content) {
      if (item.type === 'link' && item.url) {
        allLinks.push({
          title: item.text || '文档',
          url: item.url
        });
        
        // 尝试匹配文档和PDF链接
        const linkUrl = item.url.toLowerCase();
        if (linkUrl.includes('.pdf') || linkUrl.includes('report')) {
          // 找到PDF链接，尝试关联到文档
          for (const doc of documents) {
            if (!doc.pdfUrl && (doc.title.includes(linkUrl) || linkUrl.includes(doc.title))) {
              doc.pdfUrl = item.url;
            }
          }
        }
      }
    }

    // 查找招募说明书
    const prospectusList = documents.filter(doc => doc.docType === '招募说明书');
    
    // 按日期排序（最新的在前）
    prospectusList.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return NextResponse.json({
      success: true,
      data: {
        fundCode: cleanedCode,
        fundName: response.title || '',
        fundInfoUrl: fundInfoUrl,
        allDocuments: documents,
        prospectusList: prospectusList,
        allLinks: allLinks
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
