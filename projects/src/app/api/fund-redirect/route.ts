import { NextRequest, NextResponse } from 'next/server';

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

    // 清理基金代码
    const cleanedCode = fundCode.trim();
    
    // 工商银行基金搜索URL（尝试多种可能的URL格式）
    const urls = {
      // 直接搜索URL
      searchUrl: `https://mybank.icbc.com.cn/icbc/newperbank/perbank3/frame/frame_index.jsp?serviceId=PBL201210&keyword=${encodeURIComponent(cleanedCode)}`,
      
      // 基金详情URL（如果已知格式）
      fundDetailUrl: `https://mybank.icbc.com.cn/icbc/newperbank/perbank3/frame/frame_index.jsp?serviceId=PBL201210`,
      
      // 备用URL
      backupUrl: `https://www.icbc.com.cn/ICBCInvestSite/Fund/FundSearch.aspx?FundCode=${encodeURIComponent(cleanedCode)}`
    };

    return NextResponse.json({
      success: true,
      data: {
        fundCode: cleanedCode,
        urls: urls,
        message: '基金代码已准备就绪'
      }
    });
  } catch (error) {
    console.error('生成跳转链接失败:', error);
    return NextResponse.json(
      { error: '生成跳转链接失败', details: error instanceof Error ? error.message : '未知错误' },
      { status: 500 }
    );
  }
}
