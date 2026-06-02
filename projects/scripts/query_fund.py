#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
基金信息查询脚本
从以下数据源获取信息：
1. 工商银行API获取基金详情（名称、管理人）
2. 工商银行API获取费率数据（申购费、赎回费）
3. PDF招募说明书获取风险揭示章节位置
"""

import sys
import re
import json
import subprocess
import os
from typing import Dict, List, Any, Optional

def node_request(url: str, data: dict = None) -> Optional[dict]:
    """使用Node.js发送HTTP请求（解决SSL问题）"""
    try:
        if data is None:
            # GET请求
            script = f'''
const https = require('https');
const crypto = require('crypto');

const agent = new https.Agent({{
  rejectUnauthorized: false,
  secureOptions: crypto.constants.SSL_OP_LEGACY_SERVER_CONNECT,
}});

const urlObj = new URL('{url}');
const options = {{
  hostname: urlObj.hostname,
  path: urlObj.pathname + urlObj.search,
  method: 'GET',
  agent,
  headers: {{
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    'Accept': 'application/json',
  }}
}};

const req = https.request(options, (res) => {{
  let data = '';
  res.on('data', (chunk) => data += chunk);
  res.on('end', () => {{
    console.log(data);
  }});
}});
req.on('error', (e) => {{
  console.error('Error:', e.message);
  process.exit(1);
}});
req.end();
'''
        else:
            # POST请求
            body = json.dumps(data).replace("'", "\\'")
            script = f'''
const https = require('https');
const crypto = require('crypto');

const agent = new https.Agent({{
  rejectUnauthorized: false,
  secureOptions: crypto.constants.SSL_OP_LEGACY_SERVER_CONNECT,
}});

const urlObj = new URL('{url}');
const body = '{body}';

const options = {{
  hostname: urlObj.hostname,
  path: urlObj.pathname + urlObj.search,
  method: 'POST',
  agent,
  headers: {{
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'Content-Length': Buffer.byteLength(body),
  }}
}};

const req = https.request(options, (res) => {{
  let data = '';
  res.on('data', (chunk) => data += chunk);
  res.on('end', () => {{
    console.log(data);
  }});
}});
req.on('error', (e) => {{
  console.error('Error:', e.message);
  process.exit(1);
}});
req.write(body);
req.end();
'''
        
        result = subprocess.run(['node', '-e', script], capture_output=True, text=True, timeout=30)
        
        if result.returncode == 0 and result.stdout:
            return json.loads(result.stdout)
        elif result.stderr:
            print(f"Node错误: {result.stderr}", file=sys.stderr)
    except Exception as e:
        print(f"请求失败: {e}", file=sys.stderr)
    return None

def get_fund_detail(fund_code: str) -> Optional[Dict[str, Any]]:
    """获取基金详情"""
    url = f"https://papi.icbc.com.cn/fundPage/fundOverview/getFundDetail?fundId={fund_code}"
    
    result = node_request(url)
    if result and result.get('code') == 0:
        data_list = result.get('data', [])
        if data_list:
            return data_list[0]
    return None

def get_fund_fee(fund_code: str) -> List[Dict[str, Any]]:
    """获取基金费率"""
    url = f"https://papi.icbc.com.cn/fundPage/fundRate/getList?fundId={fund_code}"
    
    result = node_request(url)
    if result and result.get('code') == 0:
        return result.get('data', [])
    return []

def download_prospectus(fund_code: str) -> Optional[str]:
    """下载招募说明书PDF"""
    print(f"正在下载基金 {fund_code} 的招募说明书...", file=sys.stderr)
    
    # 获取招募说明书URL
    url = "https://papi.icbc.com.cn/fundPage/fundOverview/fundDocument"
    data = {
        "fundId": fund_code,
        "fundCode": fund_code,
        "pageNo": 1,
        "pageSize": 20,
        "busiType": "0",
        "docType": ""
    }
    
    result = node_request(url, data)
    
    if result and result.get('code') == 0:
        docs = result.get('data', {}).get('list', [])
        
        # 查找招募说明书
        prospectus_url = None
        for doc in docs:
            display_name = doc.get('displayName', '')
            if '招募说明书' in display_name or '招募说明' in display_name:
                prospectus_url = doc.get('oaasUrl', '')
                if prospectus_url:
                    break
        
        # 如果没找到，返回第一个文档
        if not prospectus_url and docs:
            prospectus_url = docs[0].get('oaasUrl', '')
        
        if prospectus_url:
            # 补全URL
            if prospectus_url.startswith('//'):
                prospectus_url = 'https:' + prospectus_url
            
            # 下载PDF
            pdf_path = f'/tmp/prospectus_{fund_code}.pdf'
            subprocess.run(['curl', '-k', '-s', '-L', '-o', pdf_path, prospectus_url], timeout=60)
            
            if os.path.exists(pdf_path) and os.path.getsize(pdf_path) > 1000:
                print(f"PDF下载成功: {pdf_path}", file=sys.stderr)
                return pdf_path
    
    return None

def extract_risk_section(pdf_path: str) -> str:
    """从PDF中提取风险揭示章节位置"""
    try:
        import pdfplumber
        
        with pdfplumber.open(pdf_path) as pdf:
            full_text = ""
            # 提取前50页找目录
            for i in range(min(50, len(pdf.pages))):
                text = pdf.pages[i].extract_text()
                if text:
                    full_text += f"\n=== Page {i+1} ===\n{text}"
        
        # 查找风险揭示章节
        patterns = [
            # 目录格式：数字+风险揭示（如"十八、风险揭示"）
            r'([零一二三四五六七八九十百千0-9]+)[、,，]\s*风险揭示',
            # 目录格式：风险揭示...第...部分
            r'风险揭示[^\n甲乙丙丁]*?第[零一二三四五六七八九十百千0-9]+部分',
            r'风险揭示的??(?:内容|说明|披露)[^\n]*?(?:第[零一二三四五六七八九十百千0-9]+部分|第[0-9]+部分)',
            r'(?:第[零一二三四五六七八九十百千0-9]+部分|第[0-9]+部分)[^\n]*?风险揭示',
        ]
        
        for pattern in patterns:
            match = re.search(pattern, full_text)
            if match:
                section = match.group(0)
                # 提取章节号：优先匹配"第X部分"格式
                section_match = re.search(r'第[零一二三四五六七八九十百千0-9]+部分', section)
                if section_match:
                    return section_match.group(0)
                # 如果匹配的是"十八、风险揭示"格式，直接返回"第X部分"
                chinese_match = re.search(r'([零一二三四五六七八九十百千0-9]+)[、,，]\s*风险揭示', section)
                if chinese_match:
                    return f"第{chinese_match.group(1)}部分"
        
        # 如果没找到目录中的，尝试搜索页面中的章节标题
        if '风险揭示' in full_text:
            pages = full_text.split('=== Page')
            for page in pages[1:]:
                lines = page.split('\n')
                for line in lines[:20]:
                    if '风险揭示' in line and '部分' in line:
                        match = re.search(r'第[零一二三四五六七八九十百千0-9]+部分', line)
                        if match:
                            return match.group(0)
    except Exception as e:
        print(f"PDF解析错误: {e}", file=sys.stderr)
    
    return ""

def parse_fee_data(fee_data: List[Dict[str, Any]]) -> Dict[str, List[Dict[str, str]]]:
    """解析费率数据"""
    purchase_fees = []
    redemption_fees = []
    
    for item in fee_data:
        rate_type = item.get('rateType', '')
        rate = item.get('rate', '')
        rate_value = item.get('rateValue', '').strip()
        holding_period = item.get('holdingPeriod', '').strip()
        
        if '申购' in rate_type:
            # 转换费率值格式
            if '元/笔' in rate:
                formatted_rate = rate
            else:
                formatted_rate = f"{rate}%"
            
            if rate_value:
                purchase_fees.append({
                    "condition": rate_value,
                    "rate": formatted_rate
                })
            else:
                purchase_fees.append({
                    "condition": "无金额限制",
                    "rate": formatted_rate
                })
        
        elif '赎回' in rate_type:
            formatted_rate = f"{rate}%"
            if holding_period:
                # 转换持有期限格式
                period = holding_period.replace(' ', '')
                redemption_fees.append({
                    "period": period,
                    "rate": formatted_rate
                })
    
    return {
        "purchaseFeeTable": purchase_fees,
        "redemptionFeeTable": redemption_fees
    }

def main():
    if len(sys.argv) < 2:
        print("用法: python query_fund.py <fund_code>")
        sys.exit(1)
    
    fund_code = sys.argv[1]
    
    # 验证基金代码格式
    if not re.match(r'^\d{6}$', fund_code):
        print(json.dumps({"error": "基金代码必须是6位数字"}, ensure_ascii=False))
        sys.exit(1)
    
    result = {
        "productCode": fund_code,
        "productName": "",
        "fundManager": "",
        "riskDisclosureSection": "",
        "purchaseFeeTable": [],
        "redemptionFeeTable": []
    }
    
    # 1. 获取基金详情
    print(f"正在获取基金 {fund_code} 详情...", file=sys.stderr)
    fund_detail = get_fund_detail(fund_code)
    if fund_detail:
        # 使用fundName（完整名称）或fundShortName（短名称），不拼接基金类型
        fund_name = fund_detail.get('fundShortName', '') or fund_detail.get('fundName', '')
        # 清理基金名称，移除可能的类型后缀
        fund_name = re.sub(r'(债券型|股票型|混合型|指数型|货币式)[^A-Za-z0-9]*.*$', '', fund_name)
        result["productName"] = fund_name
        result["fundManager"] = fund_detail.get('fundCompanyName', '')
        print(f"基金名称: {result['productName']}", file=sys.stderr)
        print(f"基金管理人: {result['fundManager']}", file=sys.stderr)
    
    # 2. 获取费率数据
    print(f"正在获取基金 {fund_code} 费率...", file=sys.stderr)
    fee_data = get_fund_fee(fund_code)
    if fee_data:
        fees = parse_fee_data(fee_data)
        result["purchaseFeeTable"] = fees["purchaseFeeTable"]
        result["redemptionFeeTable"] = fees["redemptionFeeTable"]
        print(f"申购费率: {len(result['purchaseFeeTable'])} 条", file=sys.stderr)
        print(f"赎回费率: {len(result['redemptionFeeTable'])} 条", file=sys.stderr)
    
    # 3. 从PDF获取风险揭示章节
    pdf_path = download_prospectus(fund_code)
    if pdf_path:
        print(f"正在从PDF提取风险揭示章节...", file=sys.stderr)
        risk_section = extract_risk_section(pdf_path)
        if risk_section:
            result["riskDisclosureSection"] = risk_section
            print(f"风险揭示章节: {risk_section}", file=sys.stderr)
    
    # 输出JSON
    print(json.dumps(result, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
