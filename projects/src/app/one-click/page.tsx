"use client";

import { useState } from "react";
import { Download, ExternalLink, AlertCircle, CheckCircle } from "lucide-react";

export default function OneClickDownload() {
  const [fundCode, setFundCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState<{
    type: "idle" | "loading" | "success" | "error" | "info";
    message: string;
  }>({ type: "idle", message: "" });

  const handleOneClickDownload = async () => {
    if (!fundCode.trim()) {
      setStatus({ type: "error", message: "请输入基金代码！" });
      return;
    }

    const code = fundCode.trim();
    setIsLoading(true);
    setStatus({ type: "loading", message: "正在通过后台API获取基金文档..." });

    try {
      const response = await fetch(`/api/icbc-api?code=${code}`);
      const contentType = response.headers.get("content-type") || "";

      if (contentType.includes("application/pdf")) {
        // 直接返回了PDF
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${code}_招募说明书.pdf`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        setStatus({ type: "success", message: "下载成功！" });
      } else {
        const data = await response.json();
        if (data.success && data.data) {
          const { prospectus, documents } = data.data;
          
          if (prospectus && prospectus.pdfUrl) {
            // 找到招募说明书，自动下载
            setStatus({ type: "loading", message: `找到招募说明书，正在下载...` });
            
            const pdfResp = await fetch(prospectus.pdfUrl);
            if (pdfResp.ok) {
              const blob = await pdfResp.blob();
              const url = window.URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `${code}_${prospectus.title.substring(0, 30)}.pdf`;
              document.body.appendChild(a);
              a.click();
              window.URL.revokeObjectURL(url);
              document.body.removeChild(a);
              setStatus({ type: "success", message: `下载成功！\n\n基金：${prospectus.title}\n日期：${prospectus.date}` });
            } else {
              setStatus({ type: "info", message: `已找到PDF链接，请复制以下链接手动下载：\n${prospectus.pdfUrl}` });
            }
          } else if (documents && documents.length > 0) {
            // 有文档但没有招募说明书
            const pdfDocs = documents.filter((d: any) => d.pdfUrl);
            if (pdfDocs.length > 0) {
              setStatus({ type: "info", message: `找到${documents.length}个文档，但未找到招募说明书。\n\n请访问 /direct-api 查看完整文档列表。` });
            } else {
              setStatus({ type: "error", message: `找到${documents.length}个文档，但没有可下载的PDF链接。` });
            }
          } else {
            setStatus({ type: "error", message: `基金代码 ${code} 未找到任何文档。` });
          }
        } else {
          setStatus({ type: "error", message: data.message || "获取失败" });
        }
      }
    } catch (error) {
      setStatus({ 
        type: "error", 
        message: `下载失败：${error instanceof Error ? error.message : "未知错误"}\n\n请尝试手动下载方式。` 
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50">
      <div className="max-w-2xl mx-auto p-6">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            🚀 一键下载基金招募说明书
          </h1>
          <p className="text-gray-600">
            输入基金代码，通过后台API自动获取PDF文件
          </p>
        </div>

        {/* Main Card */}
        <div className="bg-white rounded-2xl shadow-xl p-8 mb-6">
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              基金代码
            </label>
            <input
              type="text"
              value={fundCode}
              onChange={(e) => setFundCode(e.target.value)}
              placeholder="例如：027051"
              className="w-full px-4 py-4 text-lg border-2 border-gray-200 rounded-xl focus:border-green-500 focus:outline-none transition"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !isLoading) {
                  handleOneClickDownload();
                }
              }}
            />
          </div>

          <button
            onClick={handleOneClickDownload}
            disabled={isLoading || !fundCode.trim()}
            className={`w-full py-4 rounded-xl font-bold text-lg flex items-center justify-center gap-2 transition ${
              isLoading || !fundCode.trim()
                ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                : "bg-gradient-to-r from-green-600 to-emerald-600 text-white hover:from-green-700 hover:to-emerald-700 shadow-lg hover:shadow-xl"
            }`}
          >
            {isLoading ? (
              <>
                <div className="animate-spin w-5 h-5 border-2 border-white border-t-transparent rounded-full" />
                <span>处理中...</span>
              </>
            ) : (
              <>
                <Download className="w-5 h-5" />
                <span>一键下载</span>
              </>
            )}
          </button>

          {/* Status Display */}
          {status.message && (
            <div className={`mt-6 p-4 rounded-xl ${
              status.type === "success" 
                ? "bg-green-50 border-2 border-green-200 text-green-800"
                : status.type === "error"
                ? "bg-red-50 border-2 border-red-200 text-red-800"
                : status.type === "loading"
                ? "bg-blue-50 border-2 border-blue-200 text-blue-800"
                : "bg-blue-50 border-2 border-blue-200 text-blue-800"
            }`}>
              <div className="flex items-start gap-2">
                {status.type === "success" && <CheckCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />}
                {status.type === "error" && <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />}
                <div className="whitespace-pre-wrap text-sm">
                  {status.message}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Quick Examples */}
        <div className="bg-white rounded-xl p-4 mb-6">
          <h3 className="font-semibold text-gray-900 mb-3">💡 快速示例</h3>
          <div className="flex flex-wrap gap-2">
            {["027051", "000001", "510050", "159919"].map((code) => (
              <button
                key={code}
                onClick={() => setFundCode(code)}
                className="px-3 py-1 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm transition"
              >
                {code}
              </button>
            ))}
          </div>
        </div>

        {/* Alternative Method */}
        <div className="bg-amber-50 rounded-xl p-6 mb-6">
          <h3 className="font-semibold text-amber-900 mb-3 flex items-center gap-2">
            <AlertCircle className="w-5 h-5" />
            如果一键下载失败
          </h3>
          <p className="text-sm text-amber-800 mb-3">
            请尝试以下方式：
          </p>
          <ol className="text-sm text-amber-800 space-y-1 list-decimal list-inside mb-4">
            <li>使用 <a href="/direct-api" className="text-blue-600 hover:underline font-medium">API自动下载</a> 查看完整文档列表</li>
            <li>或打开工商银行基金网站手动获取PDF链接</li>
            <li>使用 <a href="/browser-tool" className="text-blue-600 hover:underline font-medium">直接下载工具</a> 粘贴链接下载</li>
          </ol>
          <a
            href="/direct-api"
            className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition text-sm font-medium"
          >
            <ExternalLink className="w-4 h-4" />
            打开API自动下载
          </a>
        </div>

        {/* Footer */}
        <div className="text-center mt-8 pt-6 border-t border-gray-200">
          <p className="text-xs text-gray-500">
            本工具仅为方便下载工商银行基金招募说明书，所有PDF文件版权归工商银行及相关基金公司所有
          </p>
        </div>
      </div>
    </div>
  );
}