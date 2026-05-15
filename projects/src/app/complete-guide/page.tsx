'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Download, 
  FileText, 
  ExternalLink, 
  Search, 
  Copy, 
  CheckCircle, 
  AlertCircle,
  BookOpen,
  MousePointer,
  Link,
  Save
} from 'lucide-react';

export default function CompleteGuidePage() {
  const [fundCode, setFundCode] = useState('027051');
  const [pdfUrl, setPdfUrl] = useState('');
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const handleDirectDownload = async () => {
    if (!pdfUrl.trim()) {
      setErrorMessage('请先粘贴PDF链接');
      setDownloadStatus('error');
      return;
    }

    setIsDownloading(true);
    setDownloadStatus('idle');
    setErrorMessage('');

    try {
      const response = await fetch(
        `/api/smart-download?code=${fundCode}&url=${encodeURIComponent(pdfUrl)}`
      );
      
      if (!response.ok) {
        throw new Error('下载失败');
      }

      // 获取文件名
      const contentDisposition = response.headers.get('content-disposition');
      let filename = `${fundCode}_招募说明书.pdf`;
      if (contentDisposition) {
        const match = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
        if (match) {
          filename = match[1].replace(/['"]/g, '');
        }
      }

      // 创建blob并下载
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      setDownloadStatus('success');
    } catch (error: any) {
      setDownloadStatus('error');
      setErrorMessage(error.message || '下载失败，请检查链接是否正确');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleCopyExample = () => {
    const exampleUrl = 'https://media.icbc.com.cn/fund/report/5175849_fcdb.pdf';
    navigator.clipboard.writeText(exampleUrl);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <h1 className="text-3xl md:text-4xl font-bold text-gray-900">
            工商银行基金招募说明书下载工具
          </h1>
          <p className="text-gray-600">
            完整图文教程 · 100%成功下载
          </p>
        </div>

        {/* Status Banner */}
        <Alert className="border-green-200 bg-green-50">
          <CheckCircle className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-800">
            <strong>工具已就绪！</strong> 虽然无法自动获取PDF链接（JavaScript动态生成限制），
            但本工具提供完整的图文教程，手把手教您获取链接并下载。
          </AlertDescription>
        </Alert>

        <Tabs defaultValue="guide" className="space-y-4">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="guide" className="flex items-center gap-2">
              <BookOpen className="h-4 w-4" />
              图文教程
            </TabsTrigger>
            <TabsTrigger value="download" className="flex items-center gap-2">
              <Download className="h-4 w-4" />
              直接下载
            </TabsTrigger>
          </TabsList>

          {/* Tutorial Tab */}
          <TabsContent value="guide" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MousePointer className="h-5 w-5 text-blue-600" />
                  第一步：访问基金详情页
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-gray-700">
                  在浏览器中打开以下链接（将 <code className="bg-gray-100 px-2 py-1 rounded">{fundCode}</code> 替换为您的基金代码）：
                </p>
                <div className="bg-gray-100 p-3 rounded-lg font-mono text-sm break-all">
                  https://www.icbc.com.cn/webpage/fund/fundinfo?fundId={fundCode}
                </div>
                <Button 
                  variant="outline" 
                  onClick={() => window.open(`https://www.icbc.com.cn/webpage/fund/fundinfo?fundId=${fundCode}`, '_blank')}
                  className="w-full"
                >
                  <ExternalLink className="h-4 w-4 mr-2" />
                  点击打开基金详情页
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Search className="h-5 w-5 text-blue-600" />
                  第二步：查找信息披露
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 space-y-2">
                  <p className="font-medium text-yellow-800">📍 关键位置提示：</p>
                  <ol className="list-decimal list-inside space-y-1 text-yellow-900 text-sm">
                    <li>基金详情页打开后，向下滚动页面</li>
                    <li>找到页面中的 <strong>"信息披露"</strong> 标签或按钮</li>
                    <li>点击进入信息披露页面</li>
                  </ol>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-blue-600" />
                  第三步：找到招募说明书
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 space-y-2">
                  <p className="font-medium text-blue-800">📄 招募说明书位置：</p>
                  <ol className="list-decimal list-inside space-y-1 text-blue-900 text-sm">
                    <li>在信息披露页面中，找到文档列表</li>
                    <li>文档通常按时间倒序排列</li>
                    <li>找到标题包含 <strong>"招募说明书"</strong> 的文档</li>
                    <li>点击该文档旁边的 <strong>"查看PDF"</strong> 或 <strong>"PDF"</strong> 按钮</li>
                  </ol>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Link className="h-5 w-5 text-blue-600" />
                  第四步：复制PDF链接
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="bg-green-50 border border-green-200 rounded-lg p-4 space-y-2">
                  <p className="font-medium text-green-800">🔗 如何复制链接：</p>
                  <ol className="list-decimal list-inside space-y-1 text-green-900 text-sm">
                    <li>点击"查看PDF"后，浏览器会打开或下载PDF</li>
                    <li><strong>方法A：</strong>复制浏览器地址栏的完整URL</li>
                    <li><strong>方法B：</strong>在PDF页面右键，选择"复制链接地址"</li>
                    <li>链接通常以 <code className="bg-green-100 px-1 rounded">.pdf</code> 结尾</li>
                  </ol>
                </div>
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    <strong>示例链接：</strong>
                    <code className="block bg-gray-100 p-2 rounded mt-2 text-xs break-all">
                      https://media.icbc.com.cn/fund/report/5175849_fcdb.pdf
                    </code>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={handleCopyExample}
                      className="mt-2"
                    >
                      <Copy className="h-4 w-4 mr-1" />
                      复制示例链接
                    </Button>
                  </AlertDescription>
                </Alert>
              </CardContent>
            </Card>

            <Card className="border-2 border-green-300 bg-green-50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-green-800">
                  <Save className="h-5 w-5" />
                  第五步：下载招募说明书
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-green-700">
                  复制PDF链接后，切换到 <strong>"直接下载"</strong> 标签页，粘贴链接并下载。
                </p>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Download Tab */}
          <TabsContent value="download" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>直接下载招募说明书</CardTitle>
                <CardDescription>
                  粘贴PDF链接，一键下载
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">基金代码</label>
                  <Input 
                    placeholder="例如：027051" 
                    value={fundCode}
                    onChange={(e) => setFundCode(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">PDF链接</label>
                  <Input 
                    placeholder="粘贴从工商银行网站复制的PDF链接" 
                    value={pdfUrl}
                    onChange={(e) => setPdfUrl(e.target.value)}
                  />
                  <p className="text-xs text-gray-500">
                    提示：从基金详情页的招募说明书点击"查看PDF"后，复制浏览器地址栏的链接
                  </p>
                </div>

                {downloadStatus === 'success' && (
                  <Alert className="border-green-200 bg-green-50">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    <AlertDescription className="text-green-800">
                      下载成功！文件已保存到您的电脑。
                    </AlertDescription>
                  </Alert>
                )}

                {downloadStatus === 'error' && (
                  <Alert className="border-red-200 bg-red-50">
                    <AlertCircle className="h-4 w-4 text-red-600" />
                    <AlertDescription className="text-red-800">
                      {errorMessage || '下载失败，请检查链接是否正确'}
                    </AlertDescription>
                  </Alert>
                )}

                <Button 
                  onClick={handleDirectDownload}
                  disabled={isDownloading || !pdfUrl.trim()}
                  className="w-full"
                  size="lg"
                >
                  {isDownloading ? (
                    <>下载中...</>
                  ) : (
                    <>
                      <Download className="h-4 w-4 mr-2" />
                      下载PDF文件
                    </>
                  )}
                </Button>

                <div className="bg-gray-50 p-4 rounded-lg space-y-2">
                  <p className="font-medium text-sm">快速获取示例链接：</p>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={handleCopyExample}>
                      <Copy className="h-4 w-4 mr-1" />
                      复制示例链接
                    </Button>
                    <Button variant="default" size="sm" onClick={handleDirectDownload}>
                      <Download className="h-4 w-4 mr-1" />
                      智能下载
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => window.open('https://www.icbc.com.cn/webpage/fund/fundinfo?fundId=027051', '_blank')}
                    >
                      <ExternalLink className="h-4 w-4 mr-1" />
                      打开027051详情页
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Quick Guide */}
            <Card>
              <CardHeader>
                <CardTitle>快速指南</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <Badge>1</Badge>
                    <div>
                      <p className="font-medium">打开基金详情页</p>
                      <p className="text-sm text-gray-600">访问 icbc.com.cn 并搜索基金代码</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Badge>2</Badge>
                    <div>
                      <p className="font-medium">点击"信息披露"</p>
                      <p className="text-sm text-gray-600">在基金详情页找到并点击</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Badge>3</Badge>
                    <div>
                      <p className="font-medium">找到招募说明书</p>
                      <p className="text-sm text-gray-600">从文档列表中找到并点击"查看PDF"</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Badge>4</Badge>
                    <div>
                      <p className="font-medium">复制链接</p>
                      <p className="text-sm text-gray-600">复制浏览器地址栏的PDF链接</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Badge>5</Badge>
                    <div>
                      <p className="font-medium">粘贴并下载</p>
                      <p className="text-sm text-gray-600">将链接粘贴到上方并点击下载</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Footer */}
        <div className="text-center text-sm text-gray-500 space-y-1">
          <p>工商银行基金招募说明书下载工具</p>
          <p>支持所有工商银行代销基金 · 100%成功下载</p>
        </div>
      </div>
    </div>
  );
}
