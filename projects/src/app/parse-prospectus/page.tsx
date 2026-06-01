'use client';

import { useState } from 'react';
import { FileText, Download, AlertTriangle, TrendingUp, RefreshCw, ChevronRight } from 'lucide-react';

interface ParsedResult {
  productCode: string;
  productName: string;
  fundManager: string;
  purchaseFeeRate: string;
  redemptionFeeRate: string;
  riskDisclosureSection: string;
  rawText?: string;
}

export default function ParsePage() {
  const [fundCode, setFundCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ParsedResult | null>(null);
  const [error, setError] = useState('');
  const [showRawText, setShowRawText] = useState(false);

  const handleParse = async () => {
    if (!fundCode.trim()) {
      setError('请输入基金代码');
      return;
    }

    setLoading(true);
    setError('');
    setResult(null);

    try {
      const resp = await fetch(`/api/parse-prospectus?code=${fundCode.trim()}`);
      const data = await resp.json();

      if (data.success && data.data) {
        setResult(data.data);
      } else {
        setError(data.error || '解析失败');
      }
    } catch (e: any) {
      setError('请求失败: ' + e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPdf = async () => {
    try {
      const resp = await fetch(`/api/icbc-api?code=${fundCode.trim()}`);
      const contentType = resp.headers.get('content-type') || '';

      if (contentType.includes('application/pdf')) {
        const blob = await resp.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${fundCode.trim()}_招募说明书.pdf`;
        a.click();
        window.URL.revokeObjectURL(url);
      }
    } catch (e) {
      setError('下载失败');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 py-8 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-3 mb-4">
            <div className="w-14 h-14 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-2xl flex items-center justify-center shadow-lg">
              <FileText className="w-7 h-7 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-gray-900">招募说明书智能解析</h1>
          </div>
          <p className="text-gray-600">输入基金代码，自动解析招募说明书中的关键信息</p>
        </div>

        {/* Search Box */}
        <div className="bg-white rounded-2xl shadow-xl p-6 mb-6">
          <div className="flex gap-3 mb-4">
            <input
              type="text"
              value={fundCode}
              onChange={(e) => {
                setFundCode(e.target.value);
                setError('');
                setResult(null);
              }}
              onKeyDown={(e) => e.key === 'Enter' && handleParse()}
              placeholder="输入基金代码，如: 027051"
              className="flex-1 px-5 py-4 border-2 border-gray-200 rounded-xl text-lg focus:outline-none focus:border-blue-500 transition"
              maxLength={6}
            />
            <button
              onClick={handleParse}
              disabled={loading}
              className="px-8 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 font-semibold text-lg transition shadow-lg flex items-center gap-2"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-5 h-5 animate-spin" />
                  解析中...
                </>
              ) : (
                <>
                  <FileText className="w-5 h-5" />
                  解析招募说明书
                </>
              )}
            </button>
          </div>

          <div className="flex items-center gap-2 text-sm text-gray-500 mb-4">
            <span>示例代码：</span>
            {['027051', '000001', '510050', '159919'].map(code => (
              <button
                key={code}
                onClick={() => setFundCode(code)}
                className="px-3 py-1 bg-gray-100 rounded-full hover:bg-blue-100 hover:text-blue-700 transition"
              >
                {code}
              </button>
            ))}
          </div>

          {error && (
            <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" />
              {error}
            </div>
          )}

          {loading && (
            <div className="p-4 bg-blue-50 border border-blue-200 text-blue-700 rounded-xl">
              <div className="flex items-center gap-3">
                <RefreshCw className="w-5 h-5 animate-spin" />
                <span>正在下载并解析招募说明书，请稍候...</span>
              </div>
              <div className="mt-2 text-sm text-blue-600">
                1. 下载PDF文档 → 2. 提取文本内容 → 3. 智能解析关键信息
              </div>
            </div>
          )}
        </div>

        {/* Results */}
        {result && (
          <div className="space-y-6">
            {/* Main Info Card */}
            <div className="bg-white rounded-2xl shadow-xl p-6">
              <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                <FileText className="w-6 h-6 text-blue-600" />
                基本信息
              </h2>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="p-4 bg-gray-50 rounded-xl">
                  <div className="text-sm text-gray-500 mb-1">产品代码</div>
                  <div className="text-xl font-bold text-gray-900">{result.productCode || '-'}</div>
                </div>
                <div className="p-4 bg-gray-50 rounded-xl">
                  <div className="text-sm text-gray-500 mb-1">产品名称</div>
                  <div className="text-xl font-bold text-gray-900">{result.productName || '-'}</div>
                </div>
                <div className="p-4 bg-gray-50 rounded-xl md:col-span-2">
                  <div className="text-sm text-gray-500 mb-1">基金管理人</div>
                  <div className="text-xl font-bold text-gray-900">{result.fundManager || '-'}</div>
                </div>
              </div>
            </div>

            {/* Fee Rates Card */}
            <div className="bg-white rounded-2xl shadow-xl p-6">
              <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                <TrendingUp className="w-6 h-6 text-green-600" />
                费率信息
              </h2>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="p-6 bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl border-2 border-green-100">
                  <div className="flex items-center gap-2 text-green-700 mb-2">
                    <TrendingUp className="w-5 h-5" />
                    <span className="font-medium">申购费率</span>
                  </div>
                  <div className="text-3xl font-bold text-green-800">
                    {result.purchaseFeeRate || '-'}
                  </div>
                  <div className="text-sm text-green-600 mt-2">前端申购费用</div>
                </div>
                <div className="p-6 bg-gradient-to-br from-orange-50 to-amber-50 rounded-xl border-2 border-orange-100">
                  <div className="flex items-center gap-2 text-orange-700 mb-2">
                    <TrendingUp className="w-5 h-5" />
                    <span className="font-medium">赎回费率</span>
                  </div>
                  <div className="text-3xl font-bold text-orange-800">
                    {result.redemptionFeeRate || '-'}
                  </div>
                  <div className="text-sm text-orange-600 mt-2">持有期间赎回费用</div>
                </div>
              </div>
            </div>

            {/* Risk Disclosure Card */}
            <div className="bg-white rounded-2xl shadow-xl p-6">
              <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                <AlertTriangle className="w-6 h-6 text-amber-600" />
                风险揭示章节
              </h2>
              <div className="p-6 bg-gradient-to-br from-amber-50 to-orange-50 rounded-xl border-2 border-amber-100">
                <div className="text-lg font-semibold text-amber-800 mb-2">
                  {result.riskDisclosureSection || '-'}
                </div>
                <div className="text-sm text-amber-600 mt-3">
                  风险揭示通常位于招募说明书的第X部分或第X章，请查阅上述位置获取完整的风险揭示内容。
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-4">
              <button
                onClick={handleDownloadPdf}
                className="flex-1 px-6 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 font-semibold flex items-center justify-center gap-2 shadow-lg transition"
              >
                <Download className="w-5 h-5" />
                下载原始PDF
              </button>
              <button
                onClick={() => setShowRawText(!showRawText)}
                className="px-6 py-4 bg-gray-100 text-gray-700 rounded-xl hover:bg-gray-200 font-semibold flex items-center justify-center gap-2 transition"
              >
                {showRawText ? '隐藏' : '查看'}提取文本
                <ChevronRight className={`w-5 h-5 transition-transform ${showRawText ? 'rotate-90' : ''}`} />
              </button>
            </div>

            {/* Raw Text */}
            {showRawText && result.rawText && (
              <div className="bg-white rounded-2xl shadow-xl p-6">
                <h3 className="font-bold text-gray-900 mb-4">提取的原始文本（前5000字符）</h3>
                <pre className="whitespace-pre-wrap text-sm text-gray-600 bg-gray-50 p-4 rounded-xl max-h-96 overflow-y-auto font-mono">
                  {result.rawText}
                </pre>
              </div>
            )}
          </div>
        )}

        {/* Footer Info */}
        {!result && !loading && (
          <div className="bg-white/60 backdrop-blur rounded-2xl p-6">
            <h3 className="font-bold text-gray-900 mb-4">解析内容说明</h3>
            <div className="grid md:grid-cols-2 gap-4 text-sm text-gray-600">
              <div className="flex items-start gap-2">
                <div className="w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold mt-0.5">1</div>
                <span><strong>产品代码</strong> - 基金唯一标识代码</span>
              </div>
              <div className="flex items-start gap-2">
                <div className="w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold mt-0.5">2</div>
                <span><strong>产品名称</strong> - 基金的正式名称</span>
              </div>
              <div className="flex items-start gap-2">
                <div className="w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold mt-0.5">3</div>
                <span><strong>基金管理人</strong> - 管理该基金的公司</span>
              </div>
              <div className="flex items-start gap-2">
                <div className="w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold mt-0.5">4</div>
                <span><strong>申购费率</strong> - 购买基金时的手续费率</span>
              </div>
              <div className="flex items-start gap-2">
                <div className="w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold mt-0.5">5</div>
                <span><strong>赎回费率</strong> - 卖出基金时的手续费率</span>
              </div>
              <div className="flex items-start gap-2">
                <div className="w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold mt-0.5">6</div>
                <span><strong>风险揭示章节</strong> - 风险揭示在招募说明书中的位置</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
