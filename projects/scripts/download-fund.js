#!/usr/bin/env node

/**
 * 工商银行基金招募说明书自动化下载脚本
 * 
 * 使用方法：
 * node scripts/download-fund.js 027051
 */

const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

// 配置
const FUND_CODE = process.argv[2];
const FUND_INFO_URL = `http://www.icbc.com.cn/webpage/fund/fundinfo?fundId=${FUND_CODE}`;

if (!FUND_CODE) {
  console.error('请提供基金代码，例如：node scripts/download-fund.js 027051');
  process.exit(1);
}

console.log(`正在下载基金 ${FUND_CODE} 的招募说明书...`);

// HTTP请求函数
function httpGet(url, options = {}) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https') ? https : http;
    
    const requestOptions = {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        ...options.headers
      },
      ...options
    };
    
    const req = client.get(url, requestOptions, (res) => {
      // 处理重定向
      if (res.statusCode === 301 || res.statusCode === 302) {
        const redirectUrl = res.headers.location;
        console.log(`   重定向到: ${redirectUrl}`);
        if (redirectUrl) {
          // 跟随重定向
          httpGet(redirectUrl.startsWith('/') ? new URL(redirectUrl, url).href : redirectUrl, options)
            .then(resolve)
            .catch(reject);
          return;
        }
      }
      
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        resolve({ statusCode: res.statusCode, data, headers: res.headers });
      });
    }).on('error', (err) => {
      reject(err);
    });
    
    // 设置超时
    req.setTimeout(30000, () => {
      req.destroy();
      reject(new Error('请求超时'));
    });
  });
}

// 下载文件
function downloadFile(url, filePath) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https') ? https : http;
    
    console.log(`正在下载: ${url}`);
    
    client.get(url, (res) => {
      if (res.statusCode === 301 || res.statusCode === 302) {
        // 重定向
        const redirectUrl = res.headers.location;
        console.log(`重定向到: ${redirectUrl}`);
        downloadFile(redirectUrl, filePath).then(resolve).catch(reject);
        return;
      }
      
      if (res.statusCode !== 200) {
        reject(new Error(`下载失败，状态码: ${res.statusCode}`));
        return;
      }
      
      const writeStream = fs.createWriteStream(filePath);
      let downloaded = 0;
      const totalSize = parseInt(res.headers['content-length'] || '0', 10);
      
      res.on('data', (chunk) => {
        downloaded += chunk.length;
        if (totalSize > 0) {
          const percent = ((downloaded / totalSize) * 100).toFixed(1);
          process.stdout.write(`\r下载进度: ${percent}%`);
        }
      });
      
      res.pipe(writeStream);
      
      writeStream.on('finish', () => {
        writeStream.close();
        console.log(`\n下载完成: ${filePath}`);
        resolve();
      });
      
      writeStream.on('error', (err) => {
        reject(err);
      });
    }).on('error', (err) => {
      reject(err);
    });
  });
}

// 提取PDF链接
function extractPdfLinks(html, documents) {
  const links = [];
  
  // 方法1: 从HTML中直接提取PDF链接
  const pdfRegex = /https?:\/\/[^\s"'<>]+\.pdf/gi;
  let match;
  while ((match = pdfRegex.exec(html)) !== null) {
    links.push(match[0]);
  }
  
  // 方法2: 从JavaScript代码中提取
  const jsPdfRegex = /["']([^"']*report[^"']*\.pdf[^"']*)["']/gi;
  while ((match = jsPdfRegex.exec(html)) !== null) {
    if (!links.includes(match[1])) {
      links.push(match[1]);
    }
  }
  
  // 方法3: 尝试从文档标题生成PDF链接
  documents.forEach(doc => {
    // 根据观察，PDF链接格式可能是 media.icbc.com.cn/fund/report/{id}_fcdb.pdf
    // 这里我们尝试常见的模式
    const patterns = [
      /media\.icbc\.com\.cn\/fund\/report\/(\d+)/,
      /icbc\.com\.cn.*report.*\.pdf/
    ];
    
    patterns.forEach(pattern => {
      const matches = html.match(new RegExp(pattern, 'gi'));
      if (matches) {
        matches.forEach(m => {
          if (!links.includes(m)) {
            links.push(m);
          }
        });
      }
    });
  });
  
  return [...new Set(links)];
}

// 解析文档列表
function parseDocuments(html) {
  const documents = [];
  const docRegex = /·\s*([^\|]+?)\s*\|?\s*（(\d{4}-\d{2}-\d{2}）)/g;
  let match;
  
  while ((match = docRegex.exec(html)) !== null) {
    const title = match[1].trim().replace(/\*\*/g, '');
    const date = match[2].trim();
    
    let type = '其他';
    if (title.includes('招募说明书') && !title.includes('产品资料概要')) {
      type = '招募说明书';
    } else if (title.includes('基金合同')) {
      type = '基金合同';
    } else if (title.includes('托管协议')) {
      type = '托管协议';
    } else if (title.includes('产品资料概要')) {
      type = '产品资料概要';
    }
    
    documents.push({ title, date, type });
  }
  
  return documents;
}

// 主函数
async function main() {
  try {
    console.log(`\n1. 获取基金详情页面: ${FUND_INFO_URL}`);
    const pageResponse = await httpGet(FUND_INFO_URL);
    
    if (pageResponse.statusCode !== 200) {
      throw new Error(`无法访问基金详情页面，状态码: ${pageResponse.statusCode}`);
    }
    
    const html = pageResponse.data;
    console.log(`   页面获取成功 (${html.length} 字节)`);
    
    // 解析文档列表
    console.log('\n2. 解析文档列表...');
    const documents = parseDocuments(html);
    
    if (documents.length === 0) {
      console.log('   未找到文档列表');
    } else {
      console.log(`   找到 ${documents.length} 个文档:`);
      documents.forEach((doc, index) => {
        console.log(`   ${index + 1}. [${doc.type}] ${doc.title} (${doc.date})`);
      });
    }
    
    // 筛选招募说明书
    const prospectusList = documents.filter(doc => doc.type === '招募说明书');
    console.log(`\n3. 找到 ${prospectusList.length} 个招募说明书`);
    
    if (prospectusList.length > 0) {
      prospectusList.forEach((doc, index) => {
        console.log(`   ${index + 1}. ${doc.title} (${doc.date})`);
      });
    }
    
    // 提取PDF链接
    console.log('\n4. 提取PDF链接...');
    const pdfLinks = extractPdfLinks(html, documents);
    
    if (pdfLinks.length > 0) {
      console.log(`   找到 ${pdfLinks.length} 个PDF链接:`);
      pdfLinks.forEach((link, index) => {
        console.log(`   ${index + 1}. ${link}`);
      });
      
      // 下载第一个PDF
      if (pdfLinks[0]) {
        const outputDir = path.join(process.cwd(), 'downloads');
        if (!fs.existsSync(outputDir)) {
          fs.mkdirSync(outputDir, { recursive: true });
        }
        
        const filename = `${FUND_CODE}_招募说明书.pdf`;
        const outputPath = path.join(outputDir, filename);
        
        console.log(`\n5. 开始下载PDF文件...`);
        await downloadFile(pdfLinks[0], outputPath);
        
        console.log('\n✅ 下载成功！');
        console.log(`📁 文件位置: ${outputPath}`);
      }
    } else {
      console.log('   未找到PDF链接');
      console.log('\n⚠️  由于工商银行网站使用JavaScript动态生成PDF链接，');
      console.log('   无法直接获取PDF链接。请手动访问以下网址下载：');
      console.log(`   ${FUND_INFO_URL}`);
    }
    
  } catch (error) {
    console.error('\n❌ 下载失败:', error.message);
    process.exit(1);
  }
}

main();
