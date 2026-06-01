'use client';

import { useState } from 'react';

interface PurchaseFeeItem {
  condition: string;
  rate: string;
}

interface RedemptionFeeItem {
  period: string;
  rate: string;
}

interface ParsedData {
  productCode: string;
  productName: string;
  fundManager: string;
  purchaseFeeTable: PurchaseFeeItem[];
  redemptionFeeTable: RedemptionFeeItem[];
  riskDisclosureSection: string;
}

export default function ParseProspectus() {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ParsedData | null>(null);
  const [error, setError] = useState('');
  const [pdfUrl, setPdfUrl] = useState('');

  const handleParse = async () => {
    if (!code.trim()) {
      setError('请输入基金代码');
      return;
    }

    setLoading(true);
    setError('');
    setResult(null);

    try {
      const response = await fetch(`/api/parse-prospectus?code=${code.trim()}`);
      const data = await response.json();

      if (data.success) {
        setResult(data.data);
        setPdfUrl(data.pdfUrl);
      } else {
        setError(data.error || '解析失败');
      }
    } catch (e: any) {
      setError('网络请求失败: ' + e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleParse();
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 py-8 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-3 mb-4">
            <div className="w-14 h-14 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-2xl flex items-center justify-center shadow-lg">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-7 h-7 text-white">
                <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"></path>
                <path d="M14 2v4a2 2 0 0 0 2 2h4"></path>
                <path d="M10 9H8"></path>
                <path d="M16 13H8"></path>
                <path d="M16 17H8"></path>
              </svg>
            </div>
            <h1 className="text-3xl font-bold text-gray-900">招募说明书智能解析</h1>
          </div>
          <p className="text-gray-600">输入基金代码，自动解析招募说明书中的关键信息</p>
        </div>

        {/* Search Input */}
        <div className="bg-white rounded-2xl shadow-xl p-6 mb-6">
          <div className="flex gap-3 mb-4">
            <input
              type="text"
              placeholder="输入基金代码，如: 320022"
              className="flex-1 px-5 py-4 border-2 border-gray-200 rounded-xl text-lg focus:outline-none focus:border-blue-500 transition"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyPress={handleKeyPress}
              maxLength={6}
            />
            <button
              onClick={handleParse}
              disabled={loading}
              className="px-8 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 font-semibold text-lg transition shadow-lg flex items-center gap-2"
            >
              {loading ? (
                <>
                  <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  解析中...
                </>
              ) : (
                <>
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                    <circle cx="11" cy="11" r="8"></circle>
                    <path d="m21 21-4.3-4.3"></path>
                  </svg>
                  解析
                </>
              )}
            </button>
          </div>
          <p className="text-sm text-gray-500">支持的代码示例：320022、027051 等</p>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6">
            <p className="text-red-600">{error}</p>
          </div>
        )}

        {/* Results */}
        {result && (
          <div className="space-y-6">
            {/* Basic Info */}
            <div className="bg-white rounded-2xl shadow-xl p-6">
              <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6 text-blue-600">
                  <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"></path>
                  <polyline points="14 2 14 8 20 8"></polyline>
                </svg>
                基本信息
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-gray-50 rounded-xl p-4">
                  <p className="text-sm text-gray-500 mb-1">基金代码</p>
                  <p className="text-lg font-semibold text-gray-900">{result.productCode}</p>
                </div>
                <div className="bg-gray-50 rounded-xl p-4">
                  <p className="text-sm text-gray-500 mb-1">基金名称</p>
                  <p className="text-lg font-semibold text-gray-900">{result.productName}</p>
                </div>
                <div className="bg-gray-50 rounded-xl p-4">
                  <p className="text-sm text-gray-500 mb-1">基金管理人</p>
                  <p className="text-lg font-semibold text-gray-900">{result.fundManager}</p>
                </div>
                <div className="bg-gray-50 rounded-xl p-4">
                  <p className="text-sm text-gray-500 mb-1">风险揭示章节</p>
                  <p className="text-lg font-semibold text-blue-600">{result.riskDisclosureSection}</p>
                </div>
              </div>
            </div>

            {/* Purchase Fee Table */}
            <div className="bg-white rounded-2xl shadow-xl p-6">
              <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6 text-green-600">
                  <line x1="12" x2="12" y1="2" y2="22"></line>
                  <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
                </svg>
                申购费率表
              </h2>
              {result.purchaseFeeTable && result.purchaseFeeTable.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-gradient-to-r from-green-50 to-emerald-50">
                        <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">申购金额</th>
                        <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">申购费率</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {result.purchaseFeeTable.map((item, index) => (
                        <tr key={index} className="hover:bg-gray-50">
                          <td className="px-6 py-4 text-gray-900 font-medium">{item.condition}</td>
                          <td className="px-6 py-4 text-green-600 font-bold">{item.rate}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-gray-500 text-center py-4">未找到申购费率信息</p>
              )}
            </div>

            {/* Redemption Fee Table */}
            <div className="bg-white rounded-2xl shadow-xl p-6">
              <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6 text-orange-600">
                  <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"></path>
                  <path d="M21 3v5h-5"></path>
                </svg>
                赎回费率表
              </h2>
              {result.redemptionFeeTable && result.redemptionFeeTable.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-gradient-to-r from-orange-50 to-amber-50">
                        <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">持有期限</th>
                        <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">赎回费率</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {result.redemptionFeeTable.map((item, index) => (
                        <tr key={index} className="hover:bg-gray-50">
                          <td className="px-6 py-4 text-gray-900 font-medium">{item.period}</td>
                          <td className="px-6 py-4 text-orange-600 font-bold">{item.rate}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-gray-500 text-center py-4">未找到赎回费率信息</p>
              )}
            </div>

            {/* PDF Link */}
            {pdfUrl && (
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                <p className="text-sm text-gray-600 mb-2">原始招募说明书：</p>
                <a
                  href={pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:text-blue-800 underline break-all"
                >
                  {pdfUrl}
                </a>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
