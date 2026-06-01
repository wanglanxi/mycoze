"use client";

import Link from "next/link";
import { Download, Zap, ArrowRight, ExternalLink, FileText } from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-100 via-white to-purple-100">
      <div className="max-w-6xl mx-auto p-6">
        {/* Header */}
        <div className="text-center py-12">
          <h1 className="text-5xl font-bold text-gray-900 mb-4">
            工商银行基金招募说明书下载工具
          </h1>
          <p className="text-xl text-gray-600">
            通过后台API直接获取基金PDF文档，无需浏览器，无需登录
          </p>
        </div>

        {/* Main Options */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          {/* Parse Prospectus - New Feature */}
          <Link href="/parse-prospectus" className="group">
            <div className="bg-gradient-to-br from-purple-500 to-indigo-600 rounded-2xl shadow-xl p-8 hover:shadow-2xl transition-all hover:-translate-y-1 relative overflow-hidden h-full">
              <div className="absolute top-0 right-0 bg-yellow-400 text-yellow-900 text-xs px-3 py-1 rounded-bl-lg font-bold">
                新功能
              </div>
              <div className="flex items-center gap-4 mb-4">
                <div className="w-16 h-16 bg-white/20 backdrop-blur rounded-2xl flex items-center justify-center">
                  <FileText className="w-8 h-8 text-white" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-white group-hover:text-yellow-300 transition">
                    智能解析
                  </h2>
                  <p className="text-sm text-white/70">PDF内容提取</p>
                </div>
              </div>
              <p className="text-white/90 mb-4">
                输入基金代码，自动解析招募说明书中的费率、管理人、风险揭示等关键信息。
              </p>
              <div className="flex items-center gap-2 text-yellow-300 font-medium">
                <span>开始使用</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition" />
              </div>
            </div>
          </Link>

          {/* API Direct Download - Primary */}
          <Link href="/direct-api" className="group">
            <div className="bg-white rounded-2xl shadow-xl p-8 hover:shadow-2xl transition-all hover:-translate-y-1 border-2 border-transparent hover:border-orange-500 relative overflow-hidden h-full">
              <div className="absolute top-0 right-0 bg-orange-500 text-white text-xs px-3 py-1 rounded-bl-lg font-bold">
                推荐使用
              </div>
              <div className="flex items-center gap-4 mb-4">
                <div className="w-16 h-16 bg-gradient-to-br from-orange-400 to-red-600 rounded-2xl flex items-center justify-center">
                  <Zap className="w-8 h-8 text-white" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-gray-900 group-hover:text-orange-600 transition">
                    API自动下载
                  </h2>
                  <p className="text-sm text-gray-500">无需浏览器，一键获取</p>
                </div>
              </div>
              <p className="text-gray-600 mb-4">
                输入基金代码，系统通过后台API直接获取基金文档列表，自动下载最新招募说明书PDF。无需打开浏览器，无需手动操作！
              </p>
              <div className="flex items-center gap-2 text-orange-600 font-medium">
                <span>开始使用</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition" />
              </div>
            </div>
          </Link>

          {/* Direct Download */}
          <Link href="/browser-tool" className="group md:col-span-2 lg:col-span-2">
            <div className="bg-white rounded-2xl shadow-xl p-8 hover:shadow-2xl transition-all hover:-translate-y-1 border-2 border-transparent hover:border-blue-500 h-full">
              <div className="flex items-center gap-4 mb-4">
                <div className="w-16 h-16 bg-gradient-to-br from-blue-400 to-indigo-600 rounded-2xl flex items-center justify-center">
                  <Download className="w-8 h-8 text-white" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-gray-900 group-hover:text-blue-600 transition">
                    直接下载
                  </h2>
                  <p className="text-sm text-gray-500">粘贴PDF链接下载</p>
                </div>
              </div>
              <p className="text-gray-600 mb-4">
                如果您已有PDF链接，直接粘贴并下载。配合浏览器操作，获取PDF链接后快速下载。
              </p>
              <div className="flex items-center gap-2 text-blue-600 font-medium">
                <span>开始使用</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition" />
              </div>
            </div>
          </Link>
        </div>

        {/* Quick Links */}
        <div className="bg-white rounded-2xl shadow-lg p-8 mb-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">快速访问</h2>
          
          <div className="grid md:grid-cols-3 gap-4">
            <a
              href="https://mybank.icbc.com.cn/icbc/newperbank/perbank3/frame/frame_index.jsp?serviceId=PBL201210"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 p-4 bg-gray-50 hover:bg-gray-100 rounded-xl transition"
            >
              <ExternalLink className="w-5 h-5 text-gray-600" />
              <div>
                <div className="font-medium text-gray-900">工商银行基金网站</div>
                <div className="text-sm text-gray-500">官方入口</div>
              </div>
            </a>

            <a
              href="https://www.icbc.com.cn/webpage/fund/fundinfo?fundId=027051"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 p-4 bg-gray-50 hover:bg-gray-100 rounded-xl transition"
            >
              <ExternalLink className="w-5 h-5 text-gray-600" />
              <div>
                <div className="font-medium text-gray-900">示例基金详情页</div>
                <div className="text-sm text-gray-500">基金代码：027051</div>
              </div>
            </a>

            <a
              href="/browser-tool"
              className="flex items-center gap-3 p-4 bg-gray-50 hover:bg-gray-100 rounded-xl transition"
            >
              <Download className="w-5 h-5 text-gray-600" />
              <div>
                <div className="font-medium text-gray-900">直接下载工具</div>
                <div className="text-sm text-gray-500">粘贴链接下载</div>
              </div>
            </a>
          </div>
        </div>

        {/* How it Works */}
        <div className="bg-gradient-to-r from-gray-50 to-gray-100 rounded-2xl p-8 mb-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-6 text-center">使用流程</h2>
          
          <div className="grid md:grid-cols-3 gap-6">
            <div className="text-center">
              <div className="w-12 h-12 bg-orange-600 text-white rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-3">
                1
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">输入基金代码</h3>
              <p className="text-sm text-gray-600">输入6位基金代码（如027051）</p>
            </div>

            <div className="text-center">
              <div className="w-12 h-12 bg-orange-600 text-white rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-3">
                2
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">后台自动获取</h3>
              <p className="text-sm text-gray-600">系统通过API直接获取文档列表和PDF链接</p>
            </div>

            <div className="text-center">
              <div className="w-12 h-12 bg-green-600 text-white rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-3">
                3
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">一键下载PDF</h3>
              <p className="text-sm text-gray-600">自动下载最新招募说明书PDF文件</p>
            </div>
          </div>
        </div>

        {/* Important Notice */}
        <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-6 mb-8">
          <h3 className="font-bold text-amber-900 mb-3 flex items-center gap-2">
            ⚠️ 重要说明
          </h3>
          <div className="text-sm text-amber-800 space-y-2">
            <p>• 本工具通过工商银行后台API直接获取基金文档，无需浏览器自动化</p>
            <p>• 支持所有工商银行代销基金的招募说明书查询与下载</p>
            <p>• 如API获取失败，可使用"直接下载"模式手动粘贴PDF链接下载</p>
            <p>• PDF文件版权归工商银行及相关基金公司所有，仅供学习交流使用</p>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center text-sm text-gray-500">
          <p>本工具仅供学习交流使用</p>
          <p className="mt-2">
            技术支持：
            <a href="/direct-api" className="text-blue-600 hover:underline mx-2">API自动下载</a>
            |
            <a href="/browser-tool" className="text-blue-600 hover:underline mx-2">直接下载</a>
          </p>
        </div>
      </div>
    </div>
  );
}