import { NextRequest, NextResponse } from 'next/server';
import { SearchClient, Config, HeaderUtils } from 'coze-coding-dev-sdk';

export async function POST(request: NextRequest) {
  try {
    const { fundCode } = await request.json();
    
    if (!fundCode || typeof fundCode !== 'string') {
      return NextResponse.json(
        { error: '基金代码不能为空' },
        { status: 400 }
      );
    }

    // 清理基金代码
    const cleanedCode = fundCode.trim();
    
    // 使用搜索客户端查找基金招募说明书
    const config = new Config();
    const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
    const client = new SearchClient(config, customHeaders);
    
    // 针对工商银行/工银瑞信基金的多维度搜索
    const searchQueries = [
      // 工银瑞信基金招募说明书
      { query: `工银瑞信 ${cleanedCode} 招募说明书 PDF`, priority: 1 },
      { query: `ICBC ${cleanedCode} 基金招募说明书`, priority: 1 },
      // 通用搜索
      { query: `${cleanedCode} 基金招募说明书 PDF`, priority: 2 },
      { query: `${cleanedCode} 招募说明书 2024 2025`, priority: 3 },
      // 工商银行
      { query: `${cleanedCode} 工商银行 基金`, priority: 4 },
      // 天天基金网
      { query: `${cleanedCode} 天天基金 招募说明书`, priority: 5 },
    ];

    const allResults: Map<string, {title: string; url: string; snippet: string; source: string; priority: number}> = new Map();
    const pdfLinks: Array<{title: string; url: string; snippet: string; source: string}> = [];

    try {
      // 执行多个搜索查询
      for (const { query, priority } of searchQueries) {
        try {
          const searchResponse = await client.webSearch(query, 10, true);
          
          if (searchResponse.web_items && searchResponse.web_items.length > 0) {
            for (const item of searchResponse.web_items) {
              const url = item.url || '';
              
              // 避免重复
              if (url && !allResults.has(url)) {
                const title = item.title || '未命名';
                const snippet = item.snippet || '';
                const source = item.site_name || '未知来源';
                
                // 过滤掉不相关的结果
                const isRelevant = title.includes(cleanedCode) || 
                                   snippet.includes(cleanedCode) ||
                                   title.includes('招募') ||
                                   title.includes('招募说明书') ||
                                   snippet.includes('招募');
                
                if (isRelevant) {
                  const result = {
                    title,
                    url,
                    snippet,
                    source,
                    priority: isRelevant ? priority : 99
                  };

                  allResults.set(url, result);
                  
                  // 检查是否是PDF链接
                  if (url.toLowerCase().includes('.pdf')) {
                    pdfLinks.push({
                      title: result.title,
                      url: result.url,
                      snippet: result.snippet,
                      source: result.source
                    });
                  }
                }
              }
            }
          }
        } catch (queryError) {
          console.error(`查询 "${query}" 失败:`, queryError);
        }
      }

      // 按优先级排序搜索结果
      const sortedResults = Array.from(allResults.values())
        .filter(r => r.priority < 99)
        .sort((a, b) => a.priority - b.priority)
        .map(({ title, url, snippet, source }) => ({ title, url, snippet, source }));

      // 按优先级排序PDF链接（优先选择招募说明书相关的）
      const sortedPdfLinks = pdfLinks.sort((a, b) => {
        const aScore = (a.title.includes('招募') || a.title.includes('招募说明书')) ? 0 : 1;
        const bScore = (b.title.includes('招募') || b.title.includes('招募说明书')) ? 0 : 1;
        return aScore - bScore;
      });

      // 如果找到了筛选后的结果，就用这些；否则返回所有结果
      const finalResults = sortedResults.length > 0 ? sortedResults : [];
      const finalPdfLinks = sortedPdfLinks.length > 0 ? sortedPdfLinks : [];

      return NextResponse.json({
        success: true,
        data: {
          fundCode: cleanedCode,
          pdfLinks: finalPdfLinks,
          searchResults: finalResults.slice(0, 10),
          summary: finalPdfLinks.length > 0 
            ? `找到 ${finalPdfLinks.length} 个PDF招募说明书，以及 ${finalResults.length} 个相关链接`
            : finalResults.length > 0
              ? `找到 ${finalResults.length} 个相关结果`
              : '未找到精确匹配的招募说明书，请尝试访问相关基金网站'
        }
      });
    } catch (searchError) {
      console.error('搜索失败:', searchError);
      return NextResponse.json({
        success: false,
        error: '搜索基金信息失败',
        details: searchError instanceof Error ? searchError.message : '未知错误'
      }, { status: 500 });
    }
  } catch (error) {
    console.error('处理请求失败:', error);
    return NextResponse.json(
      { error: '处理请求失败', details: error instanceof Error ? error.message : '未知错误' },
      { status: 500 }
    );
  }
}
