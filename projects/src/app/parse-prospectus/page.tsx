'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import styles from './page.module.css';

interface FeeItem {
  condition?: string;
  rate?: string;
  period?: string;
}

interface ResultData {
  productCode: string;
  productName: string;
  fundManager: string;
  riskDisclosureSection: string;
  purchaseFeeTable: FeeItem[];
  redemptionFeeTable: FeeItem[];
}

interface BatchProgress {
  total: number;
  current: number;
  currentCode: string;
  fundName: string;
  status: 'idle' | 'processing' | 'completed' | 'error';
}

// 进度存储（跨请求）
let currentBatchProgress: BatchProgress = {
  total: 0,
  current: 0,
  currentCode: '',
  fundName: '',
  status: 'idle'
};

export default function Home() {
  const [fundCode, setFundCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ResultData | null>(null);
  const [error, setError] = useState('');
  
  // 批量上传相关状态
  const [selectedFileName, setSelectedFileName] = useState('');
  const [uploading, setUploading] = useState(false);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [batchProgress, setBatchProgress] = useState<BatchProgress>({
    total: 0,
    current: 0,
    currentCode: '',
    fundName: '',
    status: 'idle'
  });
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pollingRef = useRef<NodeJS.Timeout | null>(null);

  // 清理函数
  useEffect(() => {
    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
      }
    };
  }, []);

  const handleQuery = async () => {
    if (!fundCode.trim()) {
      setError('请输入基金代码');
      return;
    }

    if (!/^\d{6}$/.test(fundCode)) {
      setError('基金代码必须是6位数字');
      return;
    }

    setLoading(true);
    setError('');
    setResult(null);

    try {
      const response = await fetch(`/api/parse-prospectus?code=${fundCode}`);
      const data = await response.json();

      if (data.success) {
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

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFileName(file.name);
    setUploading(true);
    setError('');
    setDownloadUrl(null);
    
    // 重置进度状态
    currentBatchProgress = {
      total: 0,
      current: 0,
      currentCode: '',
      fundName: '',
      status: 'processing'
    };
    setBatchProgress({ ...currentBatchProgress });

    const formData = new FormData();
    formData.append('file', file);

    // 开始轮询进度
    pollingRef.current = setInterval(async () => {
      try {
        const progressRes = await fetch('/api/batch-progress');
        const progressData = await progressRes.json();
        
        if (progressData.status === 'idle') {
          // 还没开始
          return;
        }
        
        currentBatchProgress = {
          total: progressData.total || 1,
          current: progressData.current || 0,
          currentCode: progressData.currentCode || '',
          fundName: progressData.fundName || '',
          status: progressData.status || 'processing'
        };
        setBatchProgress({ ...currentBatchProgress });
        
        // 如果完成或出错，停止轮询
        if (progressData.status === 'completed' || progressData.status === 'error') {
          if (pollingRef.current) {
            clearInterval(pollingRef.current);
            pollingRef.current = null;
          }
        }
      } catch (err) {
        console.error('进度查询失败:', err);
      }
    }, 500);

    try {
      const response = await fetch('/api/parse-prospectus', {
        method: 'POST',
        body: formData,
      });

      // 停止轮询
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }

      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        setDownloadUrl(url);
        currentBatchProgress = {
          ...currentBatchProgress,
          current: currentBatchProgress.total,
          status: 'completed'
        };
        setBatchProgress({ ...currentBatchProgress });
      } else {
        const data = await response.json();
        setError(data.error || '处理失败');
        currentBatchProgress = {
          ...currentBatchProgress,
          status: 'error'
        };
        setBatchProgress({
          ...currentBatchProgress,
          status: 'error'
        });
      }
    } catch (err) {
      setError('网络请求失败');
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
      currentBatchProgress = {
        ...currentBatchProgress,
        status: 'error'
      };
      setBatchProgress({
        ...currentBatchProgress,
        status: 'error'
      });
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

  const progressPercent = batchProgress.total > 0 
    ? Math.round((batchProgress.current / batchProgress.total) * 100) 
    : 0;

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1>基金招募说明书解析工具</h1>
        <p className={styles.subtitle}>
          从工商银行API获取基金信息，从招募说明书PDF提取风险揭示章节位置
        </p>
      </header>

      <main className={styles.mainContent}>
        {/* 单个查询 */}
        <section className={styles.querySection}>
          <h2>单个基金查询</h2>
          
          <div className={styles.queryForm}>
            <div className={styles.inputGroup}>
              <label htmlFor="fundCode">基金代码</label>
              <input
                id="fundCode"
                type="text"
                placeholder="请输入6位基金代码"
                maxLength={6}
                value={fundCode}
                onChange={(e) => {
                  setFundCode(e.target.value);
                  setError('');
                  setResult(null);
                }}
                onKeyDown={(e) => e.key === 'Enter' && handleQuery()}
              />
            </div>
            <button 
              className={styles.queryButton} 
              onClick={handleQuery}
              disabled={loading}
            >
              {loading ? '查询中...' : '查询'}
            </button>
          </div>

          {error && <p className={styles.errorMessage}>{error}</p>}

          {result && (
            <div className={styles.resultSection}>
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
                  <div className={styles.progressBarContainer}>
                    <div className={styles.progressBar}>
                      <div 
                        className={styles.progressFill} 
                        style={{ width: `${progressPercent}%` }}
                      ></div>
                    </div>
                    <span className={styles.progressPercent}>{progressPercent}%</span>
                  </div>
                  <p className={styles.progressText}>
                    正在处理 {batchProgress.current}/{batchProgress.total}：{batchProgress.fundName || batchProgress.currentCode}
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
      </main>
    </div>
  );
}
