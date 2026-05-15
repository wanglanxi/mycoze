'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { FileText, Download, AlertCircle, CheckCircle, Loader2, ExternalLink } from 'lucide-react';

export default function UltimateDownloadPage() {
  const [fundCode, setFundCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);

  // 一键下载（自动获取+下载）
  const handleOneClickDownload = async () => {
    if (!fundCode) {
      setError('请输入基金代码');
      return;
    }

    setLoading(true);
    setError('');
    setResult(null);

    try {
      const response = await fetch(`/api/icbc-api?code=${fundCode}`);
      const contentType = response.headers.get('content-type') || '';

      if (contentType.includes('application/pdf')) {
        // 直接返回了PDF
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${fundCode}_招募说明书.pdf`;
        a.click();
        window.URL.revokeObjectURL(url);
        setResult({ success: true, message: 'PDF已自动下载！' });
      } else {
        const data = await response.json();
        if (data.success && data.data) {
          setResult(data.data);
          if (data.data.prospectus) {
            // 自动下载招募说明书
            await handleDirectDownload(data.data.prospectus.pdfUrl, data.data.prospectus.title);
          }
        } else {
          setError(data.message || '获取失败');
        }
      }
    } catch (err) {
      setError('网络错误，请重试');
    } finally {
      setLoading(false);
    }
  };

  // 直接下载PDF
  const handleDirectDownload = async (pdfUrl: string, title: string) => {
    setDownloading(true);
    try {
      const resp = await fetch(pdfUrl);
      if (resp.ok) {
        const blob = await resp.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${fundCode}_${title.substring(0, 30)}.pdf`;
        a.click();
        window.URL.revokeObjectURL(url);
        setResult((prev: any) => ({ ...prev, downloaded: true }));
      }
    } catch (e) {
      setError('下载失败');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50 p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* 标题 */}
        <div className="text-center space-y-2">
          <h1 className="text-3xl md:text-4xl font-bold text-gray-900 flex items-center justify-center gap-3">
            <FileText className="w-10 h-10 text-blue-600" />
            工商银行基金招募说明书下载
          </h1>
          <p className="text-gray-600">通过后台API自动获取PDF文件，无需浏览器自动化</p>
        </div>

        {/* 主功能区 */}
        <Card>
          <CardHeader>
            <CardTitle>一键下载（自动获取PDF链接）</CardTitle>
            <CardDescription>
              系统通过工商银行后台API直接获取基金文档列表，自动下载最新招募说明书PDF
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="fundCode">基金代码</Label>
              <Input
                id="fundCode"
                placeholder="例如：027051"
                value={fundCode}
                onChange={(e) => setFundCode(e.target.value)}
                className="mt-1"
              />
            </div>

            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {result?.success && (
              <Alert className="bg-green-50 border-green-200 text-green-800">
                <CheckCircle className="h-4 w-4" />
                <AlertDescription>
                  {result.message || '下载成功！'}
                </AlertDescription>
              </Alert>
            )}

            <Button 
              onClick={handleOneClickDownload} 
              disabled={loading || !fundCode}
              className="w-full"
              size="lg"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  正在获取...
                </>
              ) : (
                <>
                  <Download className="w-4 h-4 mr-2" />
                  一键下载
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* 文档列表 */}
        {result?.documents && result.documents.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>基金文档列表（共{result.count}个）</CardTitle>
              <CardDescription>
                点击文档可直接下载PDF
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {result.documents.map((doc: any, idx: number) => (
                  <div key={idx} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition">
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">{doc.title}</p>
                      <p className="text-sm text-gray-500">{doc.date}</p>
                    </div>
                    {doc.pdfUrl && (
                      <Button
                        size="sm"
                        variant={doc.title?.includes('招募说明书') ? 'default' : 'outline'}
                        disabled={downloading}
                        onClick={() => handleDirectDownload(doc.pdfUrl, doc.title)}
                      >
                        {doc.title?.includes('招募说明书') ? '📥 下载' : '下载'}
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* 获取PDF链接指南 */}
        <Card className="bg-gradient-to-r from-amber-50 to-orange-50 border-amber-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-900">
              <FileText className="w-5 h-5" />
              如果自动获取失败
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-amber-900">
            <p className="text-sm">请尝试以下方式手动获取PDF链接：</p>
            <ol className="list-decimal list-inside space-y-2 text-sm">
              <li>打开 <a href="https://www.icbc.com.cn/webpage/fund/fundinfo?fundId=027051" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">工商银行基金详情页 <ExternalLink className="w-3 h-3 inline" /></a></li>
              <li>点击"信息披露"标签</li>
              <li>找到"招募说明书"或"招募说明书更新"</li>
              <li>点击"查看PDF"，复制浏览器地址栏的链接</li>
              <li>使用 <a href="/browser-tool" className="text-blue-600 hover:underline">直接下载工具</a> 粘贴链接下载</li>
            </ol>
            <div className="mt-2 p-3 bg-white rounded-lg border border-amber-200">
              <p className="text-sm">
                <strong>提示：</strong>PDF链接格式：<br />
                <code className="bg-amber-100 px-1 rounded text-xs">
                  https://media.icbc.com.cn/fund/report/xxxxx_fcdb.pdf
                </code>
              </p>
            </div>
          </CardContent>
        </Card>

        {/* 底部提示 */}
        <div className="text-center text-sm text-gray-500 space-y-1">
          <p>如果遇到问题，请检查基金代码是否正确</p>
          <p>支持工商银行所有基金代码的招募说明书下载</p>
        </div>
      </div>
    </div>
  );
}