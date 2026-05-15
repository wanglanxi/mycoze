'use client';

import { useState } from 'react';

export default function DirectApiPage() {
  const [fundCode, setFundCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    if (!fundCode.trim()) {
      setError('请输入基金代码');
      return;
    }
    
    setLoading(true);
    setError('');
    setResult(null);
    
    try {
      const resp = await fetch(`/api/icbc-api?code=${fundCode.trim()}`);
      const contentType = resp.headers.get('content-type') || '';
      
      if (contentType.includes('application/pdf')) {
        // PDF直接下载
        const blob = await resp.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${fundCode.trim()}_招募说明书.pdf`;
        a.click();
        window.URL.revokeObjectURL(url);
        setResult({ downloaded: true });
      } else {
        const json = await resp.json();
        if (json.success && json.data) {
          setResult(json.data);
          if (json.data.prospectus) {
            // 显示招募说明书信息，让用户点击下载
          }
        } else {
          setError(json.message || '获取失败');
        }
      }
    } catch (e: any) {
      setError('请求失败: ' + e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDirectDownload = async (pdfUrl: string, title: string) => {
    setDownloading(true);
    try {
      const resp = await fetch(`/api/icbc-api?code=${fundCode.trim()}&url=${encodeURIComponent(pdfUrl)}`);
      if (resp.ok && resp.headers.get('content-type')?.includes('pdf')) {
        const blob = await resp.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${fundCode.trim()}_${title.substring(0, 30)}.pdf`;
        a.click();
        window.URL.revokeObjectURL(url);
      }
    } catch (e) {
      setError('下载失败');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
          <h1 className="text-2xl font-bold mb-2">工商银行基金招募说明书下载</h1>
          <p className="text-gray-500 mb-6">通过后台API自动获取基金PDF文档</p>
          
          <div className="flex gap-3 mb-4">
            <input
              type="text"
              value={fundCode}
              onChange={(e) => { setFundCode(e.target.value); setError(''); }}
              placeholder="输入基金代码，如: 027051"
              className="flex-1 px-4 py-3 border rounded-lg text-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              maxLength={6}
            />
            <button
              onClick={handleDownload}
              disabled={loading}
              className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 font-semibold"
            >
              {loading ? '获取中...' : '📥 一键下载'}
            </button>
          </div>

          <div className="flex gap-2">
            {['027051', '000001', '510050'].map(code => (
              <button
                key={code}
                onClick={() => setFundCode(code)}
                className="px-3 py-1 text-sm bg-gray-100 rounded-full hover:bg-gray-200"
              >
                {code}
              </button>
            ))}
          </div>

          {error && (
            <div className="mt-4 p-3 bg-red-50 text-red-700 rounded-lg">{error}</div>
          )}

          {loading && (
            <div className="mt-4 p-4 bg-blue-50 text-blue-700 rounded-lg">
              ⏳ 正在通过后台API获取基金文档...
            </div>
          )}

          {result?.downloaded && (
            <div className="mt-4 p-4 bg-green-50 text-green-700 rounded-lg">
              ✅ PDF下载成功！
            </div>
          )}

          {result?.prospectus && !result.downloaded && (
            <div className="mt-4 p-4 bg-green-50 rounded-lg border border-green-200">
              <h3 className="font-semibold text-green-800 mb-2">✅ 找到招募说明书！</h3>
              <p className="mb-1"><strong>标题：</strong>{result.prospectus.title}</p>
              <p className="mb-3"><strong>日期：</strong>{result.prospectus.date}</p>
              <button
                onClick={() => handleDirectDownload(result.prospectus.pdfUrl, result.prospectus.title)}
                disabled={downloading}
                className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
              >
                {downloading ? '下载中...' : '📥 下载PDF'}
              </button>
            </div>
          )}

          {result?.documents && !result.downloaded && (
            <div className="mt-4">
              <h3 className="font-semibold mb-2">📋 所有文档 ({result.count}个)</h3>
              <div className="space-y-2">
                {result.documents.map((doc: any, i: number) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div>
                      <span className={doc.title.includes('招募说明书') ? 'font-bold text-blue-700' : ''}>
                        {doc.title.includes('招募说明书') ? '📄 ' : '📄 '}
                        {doc.title}
                      </span>
                      <span className="text-sm text-gray-500 ml-2">({doc.date})</span>
                    </div>
                    {doc.pdfUrl && (
                      <button
                        onClick={() => handleDirectDownload(doc.pdfUrl, doc.title)}
                        className="px-3 py-1 text-sm bg-blue-500 text-white rounded hover:bg-blue-600"
                      >
                        📥 下载
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {result && !result.prospectus && !result.downloaded && (
            <div className="mt-4 p-3 bg-yellow-50 text-yellow-700 rounded-lg">
              ⚠️ 未找到招募说明书文档
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-lg p-6">
          <h3 className="font-semibold mb-3">📖 使用说明</h3>
          <div className="space-y-2 text-gray-600">
            <p>✅ <strong>输入基金代码</strong>（如027051），点击"一键下载"</p>
            <p>✅ 系统自动通过后台API获取基金文档列表</p>
            <p>✅ 自动识别并下载最新的招募说明书PDF</p>
            <p>✅ 也可选择下载其他文档（基金合同、公告等）</p>
          </div>
          <div className="mt-4 p-3 bg-green-50 rounded-lg border border-green-200">
            <p className="text-green-700">
              🎯 无需浏览器、无需登录、完全自动化！
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
