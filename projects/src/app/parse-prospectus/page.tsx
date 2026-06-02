'use client';

import { useState, useRef } from 'react';
import styles from './page.module.css';

interface FeeItem {
  condition: string;
  rate: string;
}

interface RedemptionItem {
  period: string;
  rate: string;
}

interface FundData {
  productCode: string;
  productName: string;
  fundManager: string;
  riskDisclosureSection: string;
  purchaseFeeTable: FeeItem[];
  redemptionFeeTable: RedemptionItem[];
}

interface ApiResponse {
  success: boolean;
  data?: FundData;
  error?: string;
}

interface BatchProgress {
  total: number;
  current: number;
  currentCode: string;
  status: 'idle' | 'processing' | 'completed' | 'error';
}

export default function ParseProspectusPage() {
  const [fundCode, setFundCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<FundData | null>(null);
  const [error, setError] = useState('');
  
  // 批量上传相关
  const [uploading, setUploading] = useState(false);
  const [batchProgress, setBatchProgress] = useState<BatchProgress>({
    total: 0,
    current: 0,
    currentCode: '',
    status: 'idle'
  });
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleQuery = async () => {
    if (!fundCode || !/^\d{6}$/.test(fundCode)) {
      setError('请输入有效的6位基金代码');
      return;
    }

    setLoading(true);
    setError('');
    setResult(null);

    try {
      const response = await fetch(`/api/parse-prospectus?code=${fundCode}`);
      const data: ApiResponse = await response.json();

      if (data.success && data.data) {
        setResult(data.data);
      } else {
        setError(data.error || '查询失败');
      }
    } catch (err) {
      setError('网络请求失败');
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFileName(file.name);
      setDownloadUrl(null);
      setBatchProgress({
        total: 0,
        current: 0,
        currentCode: '',
        status: 'idle'
      });
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFileName(file.name);
    setUploading(true);
    setError('');
    setDownloadUrl(null);
    setBatchProgress({
      total: 1,
      current: 0,
      currentCode: '',
      status: 'processing'
    });

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('/api/parse-prospectus', {
        method: 'POST',
        body: formData,
      });

      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        setDownloadUrl(url);
        setBatchProgress(prev => ({
          ...prev,
          current: prev.total,
          status: 'completed'
        }));
      } else {
        const data = await response.json();
        setError(data.error || '处理失败');
        setBatchProgress(prev => ({
          ...prev,
          status: 'error'
        }));
      }
    } catch (err) {
      setError('网络请求失败');
      setBatchProgress(prev => ({
        ...prev,
        status: 'error'
      }));
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDownload = () => {
    if (downloadUrl) {
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = '基金信息查询结果.xlsx';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1>基金招募说明书解析工具</h1>
        <p className={styles.subtitle}>
          从工商银行API获取基金信息，从招募说明书PDF提取风险揭示章节位置
        </p>
      </header>

      <div className={styles.mainContent}>
        {/* 单个查询 */}
        <section className={styles.querySection}>
          <h2>单个基金查询</h2>
          <div className={styles.queryForm}>
            <div className={styles.inputGroup}>
              <label htmlFor="fundCode">基金代码</label>
              <input
                id="fundCode"
                type="text"
                value={fundCode}
                onChange={(e) => setFundCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="请输入6位基金代码"
                maxLength={6}
                disabled={loading}
              />
            </div>
            <button 
              className={styles.queryButton}
              onClick={handleQuery}
              disabled={loading || !fundCode}
            >
              {loading ? '查询中...' : '查询'}
            </button>
          </div>
          
          {error && <div className={styles.error}>{error}</div>}

          {result && (
            <div className={styles.result}>
              <h3>查询结果</h3>
              <div className={styles.resultGrid}>
                <div className={styles.resultItem}>
                  <span className={styles.label}>基金代码</span>
                  <span className={styles.value}>{result.productCode}</span>
                </div>
                <div className={styles.resultItem}>
                  <span className={styles.label}>基金名称</span>
                  <span className={styles.value}>{result.productName}</span>
                </div>
                <div className={styles.resultItem}>
                  <span className={styles.label}>基金管理人</span>
                  <span className={styles.value}>{result.fundManager}</span>
                </div>
                <div className={styles.resultItem}>
                  <span className={styles.label}>风险揭示章节</span>
                  <span className={styles.value}>{result.riskDisclosureSection}</span>
                </div>
              </div>

              <div className={styles.feeSection}>
                <h4>申购费率</h4>
                <table className={styles.feeTable}>
                  <thead>
                    <tr>
                      <th>金额条件</th>
                      <th>费率</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.purchaseFeeTable.map((item, index) => (
                      <tr key={`purchase-${index}`}>
                        <td>{item.condition}</td>
                        <td>{item.rate}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className={styles.feeSection}>
                <h4>赎回费率</h4>
                <table className={styles.feeTable}>
                  <thead>
                    <tr>
                      <th>持有期限</th>
                      <th>费率</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.redemptionFeeTable.map((item, index) => (
                      <tr key={`redemption-${index}`}>
                        <td>{item.period}</td>
                        <td>{item.rate}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        {/* 批量上传 */}
        <section className={styles.batchSection}>
          <h2>批量查询</h2>
          <p className={styles.hint}>
            上传包含基金代码的Excel文件（.xlsx或.xls），支持批量查询并导出结果
          </p>
          
          {/* 进度显示 */}
          {batchProgress.status !== 'idle' && (
            <div className={styles.progressContainer}>
              {batchProgress.status === 'processing' && (
                <>
                  <div className={styles.progressBar}>
                    <div className={styles.progressFill} style={{ width: '100%' }}></div>
                  </div>
                  <p className={styles.progressText}>
                    正在处理中，请稍候...
                  </p>
                </>
              )}
              {batchProgress.status === 'completed' && (
                <div className={styles.progressCompleted}>
                  <span className={styles.checkIcon}>✓</span>
                  <p>处理完成！</p>
                </div>
              )}
              {batchProgress.status === 'error' && (
                <div className={styles.progressError}>
                  <span className={styles.errorIcon}>✗</span>
                  <p>处理失败，请重试</p>
                </div>
              )}
            </div>
          )}
          
          {/* 下载按钮 */}
          {downloadUrl && (
            <div className={styles.downloadSection}>
              <button className={styles.downloadButton} onClick={handleDownload}>
                <span className={styles.downloadIcon}>↓</span>
                下载查询结果Excel
              </button>
              <span className={styles.downloadHint}>
                文件名：基金信息查询结果.xlsx
              </span>
            </div>
          )}

          <div className={styles.uploadArea}>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFileUpload}
              disabled={uploading}
              id="file-upload"
              className={styles.fileInput}
            />
            <label htmlFor="file-upload" className={uploading ? styles.uploadLabelDisabled : styles.uploadLabel}>
              {uploading ? '处理中，请稍候...' : '选择Excel文件'}
            </label>
            {selectedFileName && !uploading && !downloadUrl && (
              <span className={styles.selectedFile}>
                已选择: {selectedFileName}
              </span>
            )}
            <span className={styles.fileHint}>
              Excel中包含基金代码的单元格（每行/每列一个代码）
            </span>
          </div>
        </section>

        {/* 使用说明 */}
        <section className={styles.helpSection}>
          <h2>使用说明</h2>
          <ul>
            <li><strong>单个查询：</strong>输入6位基金代码，点击查询获取详细信息</li>
            <li><strong>批量查询：</strong>上传Excel文件，处理完成后点击下载按钮获取结果</li>
            <li><strong>数据来源：</strong>
              <ul>
                <li>基金名称、管理人：工商银行API</li>
                <li>申购费率、赎回费率：工商银行费率接口</li>
                <li>风险揭示章节：从招募说明书PDF提取</li>
              </ul>
            </li>
            <li><strong>示例基金代码：</strong>320022、027051、000001等</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
