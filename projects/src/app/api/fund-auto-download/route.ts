import { NextRequest, NextResponse } from 'next/server';
import { FetchClient, Config } from 'coze-coding-dev-sdk';

// 预设的PDF链接格式（基于用户提供的样本）
const KNOWN_PDF_PATTERNS = [
  'https://media.icbc.com.cn/fund/report/{id}_fcdb.pdf',
  'https://www.icbc.com.cn/fund/report/{id}.pdf',
];

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const fundCode = searchParams.get('code');
    const pdfUrl = searchParams.get('pdfUrl');
    const action = searchParams.get('action');

    // 处理下载PDF
    if (action === 'download' && pdfUrl) {
      return handlePdfDownload(pdfUrl, fundCode || 'fund');
    }

    if (!fundCode || typeof fundCode !== 'string') {
      return NextResponse.json(
        { error: '基金代码不能为空' },
        { status: 400 }
      );
    }

    const cleanedCode = fundCode.trim();
    
    // 获取配置
    const config = new Config({ timeout: 30000 });
    const client = new FetchClient(config);
    
    // 尝试多个URL获取基金信息
    const urls = [
      `http://www.icbc.com.cn/webpage/fund/fundinfo?fundId=${encodeURIComponent(cleanedCode)}`,
      `https://www.icbc.com.cn/webpage/fund/fundinfo?fundId=${encodeURIComponent(cleanedCode)}`,
    ];
    
    let allDocuments: any[] = [];
    let foundLinks: any[] = [];
    let pageTitle = '';
    let fundInfoUrl = '';
    
    for (const url of urls) {
      try {
        const response = await client.fetch(url);
        
        if (response.status_code === 0 && response.content) {
          pageTitle = response.title || pageTitle;
          fundInfoUrl = url;
          
          // 提取链接
          for (const item of response.content) {
            if (item.type === 'link') {
              foundLinks.push({
                title: item.text || '文档',
                url: item.url
              });
            }
          }
          
          // 解析文档列表
          const textContent = response.content
            .filter((item: any) => item.type === 'text')
            .map((item: any) => item.text || '')
            .join('\n');
          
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
            }
            
            // 检查是否有对应的PDF链接
            const hasPdf = foundLinks.some(link => 
              link.url.toLowerCase().includes('.pdf') ||
              link.url.includes('report')
            );
            
            if (!allDocuments.some(d => d.title === title)) {
              allDocuments.push({ title, date, type, hasPdf });
            }
          }
          
          if (allDocuments.length > 0) break;
        }
      } catch (error) {
        console.error(`获取 ${url} 失败:`, error);
      }
    }
    
    // 按日期排序
    allDocuments.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    
    // 筛选招募说明书
    const prospectusList = allDocuments.filter(doc => doc.type === '招募说明书');
    
    // 查找PDF链接
    const pdfLinks = foundLinks.filter(link => 
      link.url.toLowerCase().includes('.pdf') ||
      link.url.includes('report')
    );
    
    // 提取可能的PDF链接（从链接文本）
    const potentialPdfUrls = foundLinks
      .filter(link => 
        link.title.includes('招募说明书') ||
        link.title.includes('PDF') ||
        link.url.includes('report')
      )
      .map(link => link.url)
      .filter(url => url && url.length > 0);
    
    // 构建响应
    const result: any = {
      success: true,
      fundCode: cleanedCode,
      fundName: pageTitle,
      fundInfoUrl: fundInfoUrl || `https://www.icbc.com.cn/webpage/fund/fundinfo?fundId=${cleanedCode}`,
      documents: allDocuments,
      prospectusList: prospectusList,
      documentsCount: allDocuments.length,
      prospectusCount: prospectusList.length
    };
    
    // 如果找到PDF链接
    if (pdfLinks.length > 0) {
      result.pdfLinks = pdfLinks;
      result.directDownload = {
        url: pdfLinks[0].url,
        fileName: pdfLinks[0].url.split('/').pop() || `${cleanedCode}_招募说明书.pdf`
      };
    } else if (potentialPdfUrls.length > 0) {
      // 可能有PDF但链接文本中
      result.potentialPdfUrls = potentialPdfUrls;
      result.message = '找到可能的PDF链接，但无法直接下载。请手动访问以下网址获取PDF：';
      result.manualUrl = result.fundInfoUrl;
    } else {
      // 无法找到PDF链接
      result.pdfLinks = [];
      result.directDownload = null;
      result.message = '由于工商银行网站使用JavaScript动态生成PDF链接，无法直接获取。';
      result.manualUrl = result.fundInfoUrl;
      result.suggestion = '请手动访问基金详情页面，在"信息披露"模块中找到最新的招募说明书，点击下载。';
    }
    
    return NextResponse.json(result);
    
  } catch (error) {
    console.error('获取基金信息失败:', error);
    return NextResponse.json(
      { error: '获取基金信息失败', details: error instanceof Error ? error.message : '未知错误' },
      { status: 500 }
    );
  }
}

// 处理PDF下载
async function handlePdfDownload(pdfUrl: string, fundCode: string) {
  try {
    // 下载PDF
    const config = new Config({ timeout: 60000 });
    const client = new FetchClient(config);
    
    const response = await client.fetch(pdfUrl);
    
    if (response.status_code !== 0) {
      return NextResponse.json(
        { error: '无法下载PDF文件', details: response.status_message },
        { status: 500 }
      );
    }
    
    // 获取文件名
    const fileName = pdfUrl.split('/').pop() || `${fundCode}_招募说明书.pdf`;
    
    // 返回重定向到原始PDF URL
    return NextResponse.redirect(pdfUrl, 302);
    
  } catch (error) {
    console.error('下载PDF失败:', error);
    return NextResponse.json(
      { error: '下载PDF失败', details: error instanceof Error ? error.message : '未知错误' },
      { status: 500 }
    );
  }
}
