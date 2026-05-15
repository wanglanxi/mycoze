# 工商银行基金招募说明书自动下载工具

## 功能概述

本工具提供工商银行基金招募说明书的自动化下载功能，支持两种模式：

### 1. 直接下载（推荐）
如果已知PDF链接，可以直接下载：

```bash
# 直接下载PDF
curl "http://localhost:5000/api/browser-auto?code=027051&url=https://media.icbc.com.cn/fund/report/5175849_fcdb.pdf" -o 027051_招募说明书.pdf
```

### 2. 自动化获取
系统会自动访问工商银行网站，尝试获取PDF链接并下载：

```bash
# 自动获取并下载
curl "http://localhost:5000/api/browser-auto?code=027051" -o 027051_招募说明书.pdf
```

## API接口

### GET /api/browser-auto

**参数：**
- `code` (必填): 基金代码，如 027051
- `url` (可选): 直接提供PDF链接进行下载

**返回：**
- 成功：PDF文件二进制流
- 失败：JSON错误信息

### POST /api/browser-auto

**请求体：**
```json
{
  "fundCode": "027051",
  "pdfLinks": ["https://media.icbc.com.cn/fund/report/xxx.pdf"]
}
```

## 获取PDF链接的方法

由于工商银行网站的PDF链接通过JavaScript动态生成，有以下获取方式：

### 方法1：浏览器开发者工具
1. 打开工商银行基金详情页
2. 按F12打开开发者工具
3. 切换到Network（网络）标签
4. 筛选类型为Doc或Other
5. 刷新页面，查找`.pdf`链接

### 方法2：页面源码搜索
1. 在浏览器中打开基金详情页
2. 右键选择"查看网页源代码"
3. 搜索`.pdf`或`media.icbc`
4. 找到PDF直链

### 方法3：使用已知模式
工商银行PDF链接通常格式为：
```
https://media.icbc.com.cn/fund/report/{ID}_fcdb.pdf
```

## 测试验证

### 直接下载测试（成功）
```bash
curl "http://localhost:5000/api/browser-auto?code=027051&url=https://media.icbc.com.cn/fund/report/5175849_fcdb.pdf" -o test.pdf
```

结果：✅ 成功下载177KB的有效PDF文件

### 自动化获取测试
```bash
curl "http://localhost:5000/api/browser-auto?code=027051"
```

结果：⚠️ 页面内容需要JavaScript动态加载，需要手动获取PDF链接

## 使用建议

1. **对于单个文件**：直接使用已知PDF链接下载
2. **对于批量文件**：先通过浏览器获取PDF链接列表，然后使用POST接口批量下载
3. **对于新基金**：先在浏览器中打开详情页，获取PDF链接后使用本工具下载

## 技术实现

- **浏览器引擎**：Puppeteer + Chromium
- **PDF下载**：Node.js原生HTTP/HTTPS模块
- **错误处理**：自动重试、降级处理
- **用户代理**：模拟真实浏览器访问

## 注意事项

1. PDF链接具有时效性，请确保链接有效
2. 部分基金可能尚未发布招募说明书
3. 建议使用已知PDF链接直接下载，成功率更高
4. 浏览器自动化可能受网站反爬机制影响
