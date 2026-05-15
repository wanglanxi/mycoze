#!/usr/bin/env node

/**
 * 工商银行基金招募说明书下载工具
 * 
 * 使用方法：
 * 
 * 1. 搜索基金并下载招募说明书：
 *    node scripts/fund-downloader.js search 027051
 * 
 * 2. 直接下载PDF（如果知道PDF链接）：
 *    node scripts/fund-downloader.js download "https://media.icbc.com.cn/fund/report/5175849_fcdb.pdf"
 * 
 * 3. 完整流程（搜索 + 获取PDF链接 + 下载）：
 *    node scripts/fund-downloader.js full 027051
 */

const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

// 配置
const OUTPUT_DIR = path.join(process.cwd(), 'downloads');

// 创建输出目录
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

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
        if (redirectUrl) {
          console.log(`  → 重定向到: ${redirectUrl}`);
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
    });
    
    req.on('error', (err) => {
      reject(err);
    });
    
    req.setTimeout(30000, () => {
      req.destroy();
      reject(new Error('请求超时'));
    });
  });
}

// 下载文件
function downloadFile(url, outputPath) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https') ? https : http;
    
    console.log(`\n开始下载: ${url}`);
    
    const req = client.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/pdf,*/*',
        'Referer': 'https://www.icbc.com.cn/',
      }
    }, (res) => {
      // 处理重定向
      if (res.statusCode === 301 || res.statusCode === 302) {
        const redirectUrl = res.headers.location;
        if (redirectUrl) {
          console.log(`  → 重定向到: ${redirectUrl}`);
          downloadFile(redirectUrl, outputPath).then(resolve).catch(reject);
          return;
        }
      }
      
      if (res.statusCode !== 200) {
        reject(new Error(`下载失败，状态码: ${res.statusCode}`));
        return;
      }
      
      const chunks = [];
      let downloaded = 0;
      const totalSize = parseInt(res.headers['content-length'] || '0', 10);
      
      res.on('data', (chunk) => {
        chunks.push(chunk);
        downloaded += chunk.length;
        if (totalSize > 0) {
          const percent = ((downloaded / totalSize) * 100).toFixed(1);
          process.stdout.write(`\r  下载进度: ${percent}%`);
        }
      });
      
      res.on('end', () => {
        console.log('\n  下载完成!');
        const buffer = Buffer.concat(chunks);
        fs.writeFileSync(outputPath, buffer);
        resolve(buffer);
      });
      
      res.on('error', (err) => {
        reject(err);
      });
    });
    
    req.on('error', (err) => {
      reject(err);
    });
    
    req.setTimeout(60000, () => {
      req.destroy();
      reject(new Error('下载超时'));
    });
  });
}

// 搜索基金
async function searchFund(fundCode) {
  console.log(`\n🔍 搜索基金: ${fundCode}`);
  console.log('='.repeat(60));
  
  const urls = [
    `http://www.icbc.com.cn/webpage/fund/fundinfo?fundId=${fundCode}`,
    `https://www.icbc.com.cn/webpage/fund/fundinfo?fundId=${fundCode}`,
  ];
  
  let documents = [];
  let fundName = '';
  let fundInfoUrl = '';
  
  for (const url of urls) {
    try {
      console.log(`\n访问: ${url}`);
      const response = await httpGet(url);
      
      if (response.statusCode === 200 && response.data.length > 1000) {
        fundInfoUrl = url;
        
        // 解析页面标题
        const titleMatch = response.data.match(/<title>([^<]+)<\/title>/i);
        if (titleMatch) {
          fundName = titleMatch[1].replace(/工商银行/gi, '').trim();
        }
        
        // 解析文档列表
        const docRegex = /·\s*([^\|]+?)\s*\|?\s*（(\d{4}-\d{2}-\d{2}）)/g;
        let match;
        while ((match = docRegex.exec(response.data)) !== null) {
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
          
          if (!documents.some(d => d.title === title)) {
            documents.push({ title, date, type });
          }
        }
        
        if (documents.length > 0) {
          break;
        }
      }
    } catch (error) {
      console.log(`  ✗ 访问失败: ${error.message}`);
    }
  }
  
  // 按日期排序
  documents.sort((a, b) => new Date(b.date) - new Date(a.date));
  
  // 显示结果
  console.log('\n📋 基金信息:');
  console.log(`  代码: ${fundCode}`);
  console.log(`  名称: ${fundName || '未知'}`);
  console.log(`  官网链接: ${fundInfoUrl}`);
  
  console.log(`\n📄 找到 ${documents.length} 个文档:`);
  documents.forEach((doc, index) => {
    console.log(`  ${index + 1}. [${doc.type}] ${doc.title}`);
    console.log(`     日期: ${doc.date}`);
  });
  
  return { fundCode, fundName, fundInfoUrl, documents };
}

// 完整流程
async function fullProcess(fundCode) {
  console.log('\n🚀 开始完整流程');
  console.log('='.repeat(60));
  
  // 1. 搜索基金
  const result = await searchFund(fundCode);
  
  // 2. 提示用户手动获取PDF链接
  console.log('\n⚠️  重要提示:');
  console.log('='.repeat(60));
  console.log('由于工商银行网站的PDF链接通过JavaScript动态生成，');
  console.log('无法自动获取。请按以下步骤操作:\n');
  console.log('1. 点击以下链接进入基金详情页面:');
  console.log(`   ${result.fundInfoUrl}`);
  console.log('\n2. 在页面中找到"信息披露"模块');
  console.log('\n3. 找到"基金招募说明书"（通常在最上方）');
  console.log('\n4. 点击"查看PDF"或类似按钮');
  console.log('\n5. 浏览器会打开PDF页面，复制该页面的URL');
  console.log('\n6. 使用以下命令下载PDF:');
  console.log(`   node scripts/fund-downloader.js download "PDF_URL"`);
  console.log('\n或者，您可以手动在浏览器中下载PDF文件。');
  
  // 3. 返回结果供后续使用
  return result;
}

// 下载PDF
async function downloadPdf(pdfUrl) {
  if (!pdfUrl || !pdfUrl.includes('.')) {
    console.error('\n❌ 请提供有效的PDF链接');
    console.error('   示例: node scripts/fund-downloader.js download "https://media.icbc.com.cn/fund/report/xxx.pdf"');
    process.exit(1);
  }
  
  console.log('\n📥 开始下载PDF');
  console.log('='.repeat(60));
  console.log(`PDF链接: ${pdfUrl}`);
  
  try {
    // 生成文件名
    const urlParts = pdfUrl.split('/');
    const originalFilename = urlParts[urlParts.length - 1] || 'document.pdf';
    const fundCode = originalFilename.split('_')[0] || 'fund';
    const filename = `${fundCode}_招募说明书.pdf`;
    const outputPath = path.join(OUTPUT_DIR, filename);
    
    // 下载文件
    await downloadFile(pdfUrl, outputPath);
    
    // 显示结果
    console.log('\n✅ 下载成功!');
    console.log('='.repeat(60));
    console.log(`📁 文件位置: ${outputPath}`);
    const stats = fs.statSync(outputPath);
    console.log(`📊 文件大小: ${(stats.size / 1024).toFixed(2)} KB`);
    
  } catch (error) {
    console.error('\n❌ 下载失败:', error.message);
    process.exit(1);
  }
}

// 主函数
async function main() {
  const [,, command, arg] = process.argv;
  
  console.log('\n🏦 工商银行基金招募说明书下载工具');
  console.log('='.repeat(60));
  
  if (!command) {
    console.log('\n使用方法:');
    console.log('  node scripts/fund-downloader.js search <基金代码>');
    console.log('    - 搜索基金信息');
    console.log('');
    console.log('  node scripts/fund-downloader.js download <PDF链接>');
    console.log('    - 直接下载PDF文件');
    console.log('');
    console.log('  node scripts/fund-downloader.js full <基金代码>');
    console.log('    - 完整流程（搜索 + 下载指引）');
    console.log('');
    console.log('示例:');
    console.log('  node scripts/fund-downloader.js search 027051');
    console.log('  node scripts/fund-downloader.js download "https://media.icbc.com.cn/fund/report/5175849_fcdb.pdf"');
    console.log('  node scripts/fund-downloader.js full 027051');
    process.exit(0);
  }
  
  switch (command) {
    case 'search':
      if (!arg) {
        console.error('\n❌ 请提供基金代码');
        console.error('   示例: node scripts/fund-downloader.js search 027051');
        process.exit(1);
      }
      await searchFund(arg);
      break;
      
    case 'download':
      await downloadPdf(arg);
      break;
      
    case 'full':
      if (!arg) {
        console.error('\n❌ 请提供基金代码');
        console.error('   示例: node scripts/fund-downloader.js full 027051');
        process.exit(1);
      }
      await fullProcess(arg);
      break;
      
    default:
      console.error(`\n❌ 未知命令: ${command}`);
      console.error('   可用命令: search, download, full');
      process.exit(1);
  }
}

main().catch(console.error);
