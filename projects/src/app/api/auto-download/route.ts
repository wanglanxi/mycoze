import { NextRequest, NextResponse } from 'next/server';
import { FetchClient, Config } from 'coze-coding-dev-sdk';

interface Prospectus {
  title: string;
  date: string;
  pdfUrl?: string;
}

interface Document {
  title: string;
  date: string;
  type: string;
}

interface ApiResult {
  success: boolean;
  data?: {
    fundCode: string;
    fundName: string;
    fundInfoUrl: string;
    documents: Document[];
    prospectusList: Prospectus[];
    directPdfUrl?: string;
  };
  error?: string;
  details?: string;
  downloadUrl?: string;
  fileName?: string;
}

// 尝试从页面中提取PDF链接
function extractPdfLinks(html: string): string[] {
  const pdfLinks: string[] = [];
  
  // 匹配PDF链接
  const pdfRegex = /https?:\/\/[^\s"'<>]+\.pdf/gi;
  let match;
  while ((match = pdfRegex.exec(html)) !== null) {
    const url = match[0];
    if (!pdfLinks.includes(url)) {
      pdfLinks.push(url);
    }
  }
  
  return pdfLinks;
}

// 从文本内容中提取文档列表
function extractDocuments(content: any[]): Document[] {
  const documents: Document[] = [];
  
  // 将内容合并为文本
  const fullText = content
    .filter((item: any) => item.type === 'text')
    .map((item: any) => item.text || '')
    .join('\n');
  
  // 解析文档列表
  const docRegex = /·\s*([^\|]+?)\s*\|?\s*（(\d{4}-\d{2}-\d{2}）)/g;
  let match;
  while ((match = docRegex.exec(fullText)) !== null) {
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
    } else if (title.includes('发售公告') || title.includes('认购')) {
      type = '发售公告';
    } else if (title.includes('年度报告') || title.includes('中期报告')) {
      type = '定期报告';
    }
    
    documents.push({ title, date, type });
  }
  
  return documents;
}

export async function GET(request: NextRequest): Promise<NextResponse<ApiResult>> {
  try {
    const searchParams = request.nextUrl.searchParams;
    const fundCode = searchParams.get('code');

    if (!fundCode || typeof fundCode !== 'string') {
      return NextResponse.json({
        success: false,
        error: '基金代码不能为空'
      }, { status: 400 });
    }

    const cleanedCode = fundCode.trim();
    
    // 工商银行基金详情页URL
    const fundInfoUrl = `http://www.icbc.com.cn/webpage/fund/fundinfo?fundId=${encodeURIComponent(cleanedCode)}`;
    
    const config = new Config({ timeout: 30000 });
    const client = new FetchClient(config);
    
    // 获取基金详情页面
    const response = await client.fetch(fundInfoUrl);
    
    if (response.status_code !== 0) {
      return NextResponse.json({
        success: false,
        error: '无法访问工商银行基金页面',
        details: response.status_message
      }, { status: 500 });
    }

    // 提取文档列表
    const content = response.content || [];
    const documents = extractDocuments(content);
    
    // 提取PDF链接
    const allText = content
      .filter((item: any) => item.type === 'text')
      .map((item: any) => item.text || '')
      .join('\n');
    
    const pdfLinks = extractPdfLinks(allText);
    
    // 筛选招募说明书
    const prospectusList = documents
      .filter(doc => doc.type === '招募说明书')
      .map(doc => ({
        title: doc.title,
        date: doc.date,
        pdfUrl: pdfLinks.find(link => 
          link.includes(doc.title.substring(0, 10)) || 
          doc.title.includes(link.split('/').pop()?.replace('.pdf', '') || '')
        )
      }));

    // 按日期排序
    prospectusList.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    // 如果找到PDF链接，提供直接下载
    let directPdfUrl: string | undefined;
    let downloadUrl: string | undefined;
    let fileName: string | undefined;

    if (prospectusList.length > 0) {
      const latestProspectus = prospectusList[0];
      
      // 尝试构建PDF URL
      // 根据用户提供的模式：https://media.icbc.com.cn/fund/report/{id}_fcdb.pdf
      // 我们需要从页面中提取实际的PDF链接
      
      // 优先使用找到的PDF链接
      const prospectusPdfLink = pdfLinks.find(link => 
        link.toLowerCase().includes('report') || 
        link.toLowerCase().includes('招募')
      );
      
      if (prospectusPdfLink) {
        directPdfUrl = prospectusPdfLink;
        downloadUrl = prospectusPdfLink;
        fileName = `${cleanedCode}_${latestProspectus.title.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '_')}.pdf`;
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        fundCode: cleanedCode,
        fundName: response.title || '',
        fundInfoUrl: fundInfoUrl,
        documents: documents,
        prospectusList: prospectusList,
        directPdfUrl: directPdfUrl
      },
      downloadUrl: downloadUrl,
      fileName: fileName
    });
  } catch (error) {
    console.error('获取基金信息失败:', error);
    return NextResponse.json({
      success: false,
      error: '获取基金信息失败',
      details: error instanceof Error ? error.message : '未知错误'
    }, { status: 500 });
  }
}
