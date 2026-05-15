"use client";

import { useState } from "react";
import Link from "next/link";

export default function SimpleTool() {
  const [fundCode, setFundCode] = useState("");
  const [pdfUrl, setPdfUrl] = useState("");
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<"idle" | "success" | "error">("idle");
  const [statusMessage, setStatusMessage] = useState("");

  const handleDownload = async () => {
    if (!fundCode || !pdfUrl) {
      setStatusMessage("请输入基金代码和PDF链接！");
      setDownloadStatus("error");
      return;
    }

    setIsDownloading(true);
    setDownloadStatus("idle");
    setStatusMessage("正在下载...");

    try {
      const targetUrl = pdfUrl.startsWith('http') ? pdfUrl : `https:${pdfUrl}`;
      const response = await fetch(targetUrl);
      
      if (!response.ok) {
        setStatusMessage(`下载失败: HTTP ${response.status}`);
        setDownloadStatus("error");
      } else {
        const contentType = response.headers.get("content-type");
        
        if (contentType?.includes("application/pdf") || targetUrl.includes('.pdf')) {
          const blob = await response.blob();
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          const filename = pdfUrl.split("/").pop() || `${fundCode}_招募说明书.pdf`;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          window.URL.revokeObjectURL(url);
          document.body.removeChild(a);
          
          setStatusMessage("下载成功！");
          setDownloadStatus("success");
        } else {
          setStatusMessage("下载失败: 服务器返回的不是PDF文件");
          setDownloadStatus("error");
        }
      }
    } catch (error) {
      setStatusMessage(`下载失败: ${error instanceof Error ? error.message : "未知错误"}`);
      setDownloadStatus("error");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50">
      <div className="max-w-4xl mx-auto p-6">
        {/* Header */}
        <div className="text-center mb-10">
          <h1 className="text-4xl font-bold text-gray-900 mb-3">
            工商银行基金招募说明书下载
          </h1>
          <p className="text-lg text-gray-600">
            简单、快速、直接下载PDF文件
          </p>
        </div>

        {/* Main Card */}
        <div className="bg-white rounded-2xl shadow-lg p-8 mb-8">
          <div className="space-y-6">
            {/* Step 1 */}
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <span className="bg-amber-500 text-white w-6 h-6 rounded-full flex items-center justify-center text-sm font-bold">1</span>
                <span className="font-semibold text-amber-900">获取PDF链接（手动操作）</span>
              </div>
              <ol className="text-sm text-amber-800 space-y-1 ml-8 list-decimal list-inside">
                <li>在浏览器中打开工商银行基金网站</li>
                <li>搜索基金代码 <strong>{fundCode || "027051"}</strong></li>
                <li>点击基金名称进入详情页</li>
                <li>点击"信息披露"标签</li>
                <li>找到"招募说明书"，点击"查看PDF"</li>
                <li>复制浏览器地址栏的URL（以.pdf结尾）</li>
              </ol>
            </div>

            {/* Step 2 */}
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <span className="bg-green-500 text-white w-6 h-6 rounded-full flex items-center justify-center text-sm font-bold">2</span>
                <span className="font-semibold text-green-900">粘贴PDF链接并下载</span>
              </div>
            </div>

            {/* Input Fields */}
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  基金代码
                </label>
                <input
                  type="text"
                  value={fundCode}
                  onChange={(e) => setFundCode(e.target.value)}
                  placeholder="例如：027051"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  PDF链接 <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={pdfUrl}
                  onChange={(e) => setPdfUrl(e.target.value)}
                  placeholder="粘贴从浏览器复制的PDF链接..."
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono text-sm"
                />
              </div>

              <button
                onClick={handleDownload}
                disabled={isDownloading || !fundCode || !pdfUrl}
                className={`w-full py-4 rounded-lg font-semibold text-lg transition ${
                  isDownloading || !fundCode || !pdfUrl
                    ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                    : "bg-blue-600 text-white hover:bg-blue-700"
                }`}
              >
                {isDownloading ? "下载中..." : "下载PDF文件"}
              </button>

              {/* Status Message */}
              {statusMessage && (
                <div className={`p-4 rounded-lg ${
                  downloadStatus === "success" 
                    ? "bg-green-100 text-green-800 border border-green-300"
                    : downloadStatus === "error"
                    ? "bg-red-100 text-red-800 border border-red-300"
                    : "bg-blue-100 text-blue-800 border border-blue-300"
                }`}>
                  {downloadStatus === "success" ? "✅ " : downloadStatus === "error" ? "❌ " : "⏳ "}
                  {statusMessage}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Example */}
        <div className="bg-gray-50 rounded-xl p-6 mb-8">
          <h3 className="font-bold text-gray-900 mb-3">📝 示例PDF链接</h3>
          <div className="bg-white rounded-lg p-3 font-mono text-sm text-gray-700 break-all">
            https://media.icbc.com.cn/fund/report/5175849_fcdb.pdf
          </div>
          <p className="text-sm text-gray-600 mt-2">
            这个链接格式是正确的，但您需要获取您具体基金的真实PDF链接
          </p>
        </div>

        {/* Help Card */}
        <div className="bg-blue-50 rounded-xl p-6 mb-8">
          <h3 className="font-bold text-blue-900 mb-3">💡 如何获取PDF链接？</h3>
          <div className="space-y-3 text-sm text-blue-800">
            <div className="flex items-start gap-2">
              <span className="font-bold">步骤1：</span>
              <span>在浏览器地址栏输入工商银行基金搜索地址</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="font-bold">步骤2：</span>
              <span>输入基金代码并搜索</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="font-bold">步骤3：</span>
              <span>点击基金名称进入详情页面</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="font-bold">步骤4：</span>
              <span>找到"信息披露"模块</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="font-bold">步骤5：</span>
              <span>找到招募说明书，点击"查看PDF"或"下载"</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="font-bold">步骤6：</span>
              <span className="font-bold text-blue-900">复制浏览器地址栏的完整URL，粘贴到上方输入框</span>
            </div>
          </div>
        </div>

        {/* Direct Link */}
        <div className="bg-white rounded-xl p-6 text-center">
          <p className="text-gray-600 mb-4">或者直接打开工商银行基金网站：</p>
          <a
            href="https://mybank.icbc.com.cn/icbc/newperbank/perbank3/frame/frame_index.jsp?serviceId=PBL201210"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition font-medium"
          >
            打开工商银行基金网站 →
          </a>
        </div>

        {/* Footer */}
        <div className="text-center mt-8 text-sm text-gray-500">
          <p>💡 提示：如果自动化下载失败，请手动复制PDF链接后使用直接下载模式</p>
          <p className="mt-2">
            <Link href="/" className="text-blue-600 hover:underline">
              ← 返回首页
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
