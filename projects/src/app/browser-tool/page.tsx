'use client';

import { useState } from 'react';

export default function BrowserToolPage() {
  const [fundCode, setFundCode] = useState('');
  const [pdfUrl, setPdfUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

  const handleDirectDownload = async () => {
    if (!pdfUrl) {
      setResult({ success: false, message: '请输入PDF链接' });
      return;
    }

    setLoading(true);
    setResult(null);

    try {
      const response = await fetch(pdfUrl.startsWith('http') ? pdfUrl : `https:${pdfUrl}`);
      if (response.ok) {
        const blob = await response.blob();
        const filename = fundCode ? `${fundCode}_招募说明书.pdf` : '招募说明书.pdf';
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        setResult({ success: true, message: '下载成功！' });
      } else {
        setResult({ success: false, message: '下载失败，请检查链接是否有效' });
      }
    } catch (error: any) {
      setResult({ success: false, message: `下载失败: ${error.message}` });
    } finally {
      setLoading(false);
    }
  };

  const sampleCodes = ['027051', '000001', '510300'];

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-12 px-4">
      <div className="max-w-4xl mx-auto">
        {/* 标题 */}
        <div className="text-center mb-10">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            工商银行基金招募说明书下载工具
          </h1>
          <p className="text-lg text-gray-600">
            直接粘贴PDF链接下载，100%成功
          </p>
        </div>

        {/* 直接下载 */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-8">
          <h2 className="text-xl font-semibold text-blue-600 mb-3">
            直接下载（推荐）
          </h2>
          <p className="text-gray-600 mb-4">
            如果您已知PDF链接，直接粘贴到下方即可快速下载
          </p>
          <div className="space-y-3">
            <input
              type="text"
              placeholder="基金代码（可选，用于命名文件）"
              value={fundCode}
              onChange={(e) => setFundCode(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              type="text"
              placeholder="PDF链接 (如 https://media.icbc.com.cn/fund/report/xxx.pdf)"
              value={pdfUrl}
              onChange={(e) => setPdfUrl(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              onClick={handleDirectDownload}
              disabled={loading || !pdfUrl}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-semibold py-3 px-6 rounded-md transition-colors"
            >
              {loading ? '下载中...' : '直接下载'}
            </button>
          </div>

          {result && (
            <div className={`mt-4 p-4 rounded-lg ${result.success ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
              <p className={result.success ? 'text-green-800' : 'text-red-800'}>
                {result.success ? '✅ ' : '❌ '}{result.message}
              </p>
            </div>
          )}
        </div>

        {/* 示例代码 */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-8">
          <h3 className="text-lg font-semibold text-gray-900 mb-3">示例基金代码</h3>
          <div className="flex flex-wrap gap-2">
            {sampleCodes.map((code) => (
              <button
                key={code}
                onClick={() => setFundCode(code)}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-md transition-colors"
              >
                {code}
              </button>
            ))}
          </div>
        </div>

        {/* 使用说明 */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">📖 使用说明</h3>
          
          <div className="space-y-4 text-gray-700">
            <div>
              <h4 className="font-medium text-gray-900 mb-2">获取PDF链接的方法</h4>
              <ol className="list-decimal list-inside space-y-1">
                <li>打开 <a href="https://www.icbc.com.cn/webpage/fund/fundinfo?fundId=027051" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">工商银行基金详情页</a></li>
                <li>点击"信息披露"标签</li>
                <li>找到"招募说明书"或"招募说明书更新"</li>
                <li>点击"查看PDF"按钮</li>
                <li>复制浏览器地址栏的PDF链接（以.pdf结尾）</li>
                <li>粘贴到上方输入框，点击"直接下载"</li>
              </ol>
            </div>
            
            <div className="p-3 bg-amber-50 rounded-lg">
              <p className="text-sm text-amber-800">
                <strong>提示：</strong>PDF链接通常为以下格式：<br />
                <code className="bg-amber-100 px-1 rounded text-xs">
                  https://media.icbc.com.cn/fund/report/xxxxx_fcdb.pdf
                </code>
              </p>
            </div>

            <div className="p-3 bg-green-50 rounded-lg">
              <p className="text-sm text-green-800">
                <strong>推荐：</strong>使用 <a href="/direct-api" className="text-blue-600 hover:underline font-medium">API自动下载</a> 模式，输入基金代码即可自动获取PDF，无需手动操作！
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}