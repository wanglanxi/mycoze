#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
招募说明书解析脚本
从PDF中提取:
1. 基金名称
2. 基金管理人
3. 风险揭示章节位置
4. 申购费率表
5. 赎回费率表
"""

import sys
import re
import json
import subprocess
import os
from typing import Dict, List, Any, Optional

def download_prospectus(fund_code: str) -> Optional[str]:
    """下载招募说明书PDF"""
    print(f"正在下载基金 {fund_code} 的招募说明书...", file=sys.stderr)
    
    # 通过工商银行API获取PDF URL
    import urllib.request
    import ssl
    import urllib.parse
    import json as json_lib
    
    # SSL上下文
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    
    # 获取招募说明书URL
    url = "https://papi.icbc.com.cn/fundPage/fundOverview/fundDocument"
    data = json_lib.dumps({
        "fundId": fund_code,
        "fundCode": fund_code,
        "pageNo": 1,
        "pageSize": 20,
        "busiType": "0",
        "docType": ""
    }).encode('utf-8')
    
    try:
        req = urllib.request.Request(url, data=data)
        req.add_header('Content-Type', 'application/json')
        req.add_header('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36')
        req.add_header('Accept', 'application/json')
        req.add_header('Referer', f'https://www.icbc.com.cn/webpage/fund/fundinfo?fundId={fund_code}')
        
        with urllib.request.urlopen(req, context=ctx, timeout=30) as response:
            result = json_lib.loads(response.read().decode('utf-8'))
            
            if result.get('code') == 0:
                docs = result.get('data', {}).get('list', [])
                
                # 查找招募说明书（通常是第一个或包含"招募说明书"关键词）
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
    except Exception as e:
        print(f"下载失败: {e}", file=sys.stderr)
    
    return None

def extract_from_pdf(pdf_path: str, fund_code: str) -> Dict[str, Any]:
    """从PDF中提取信息"""
    import pdfplumber
    
    result = {
        "productCode": fund_code,
        "productName": "",
        "fundManager": "",
        "riskDisclosureSection": "",
        "purchaseFeeTable": [],
        "redemptionFeeTable": []
    }
    
    try:
        with pdfplumber.open(pdf_path) as pdf:
            full_text = ""
            total_pages = len(pdf.pages)
            
            # 提取前30页（基金名称和管理人通常在前几页）
            for i in range(min(30, total_pages)):
                text = pdf.pages[i].extract_text()
                if text:
                    full_text += f"\n=== Page {i+1} ===\n{text}"
            
            # 1. 提取基金名称
            result["productName"] = extract_fund_name(full_text)
            
            # 2. 提取基金管理人
            result["fundManager"] = extract_fund_manager(full_text)
            
            # 3. 提取风险揭示章节位置
            result["riskDisclosureSection"] = extract_risk_section(full_text)
            
            # 4. 提取申购费率表（从PDF全文）
            result["purchaseFeeTable"] = extract_purchase_fee(full_text)
            
            # 5. 提取赎回费率表
            result["redemptionFeeTable"] = extract_redemption_fee(full_text)
            
    except Exception as e:
        print(f"PDF解析错误: {e}", file=sys.stderr)
    
    return result

def extract_fund_name(text: str) -> str:
    """提取基金名称"""
    text = re.sub(r'\s+', ' ', text)
    
    # 模式1：搜索 "XXX混合型/股票型/债券型/指数型证券投资基金"
    patterns = [
        r'([^\n\s"]{2,20}(?:混合型|股票型|债券型|指数型|货币式|灵活配置型)(?:证券)?投资基金)',
        r'([^\n\s"]{2,20}(?:混合型|股票型|债券型|指数型|货币式|灵活配置型)基金)',
    ]
    
    for pattern in patterns:
        match = re.search(pattern, text[:5000], re.IGNORECASE)
        if match:
            name = match.group(1).strip()
            # 清理
            name = name.replace('"', '"').replace('"', '"')
            name = name.replace(''', "'").replace(''', "'")
            name = name.replace('`', "'")
            return name
    
    return ""

def extract_fund_manager(text: str) -> str:
    """提取基金管理人"""
    text = re.sub(r'\s+', ' ', text)
    
    # 模式：搜索 "基金管理人：XXX" 或 "基金管理人为XXX"
    patterns = [
        r'基金管理人[：:]\s*([^\n\s，,]{2,20}(?:有限公司|股份有限公司))',
        r'基金管理公司[：:]\s*([^\n\s，,]{2,20}(?:有限公司|股份有限公司))',
        r'管理人为\s*([^\n\s，,]{2,20}(?:有限公司|股份有限公司))',
    ]
    
    for pattern in patterns:
        match = re.search(pattern, text[:3000])
        if match:
            return match.group(1).strip()
    
    return ""

def extract_risk_section(text: str) -> str:
    """提取风险揭示章节位置"""
    text_lower = text.lower()
    
    # 查找目录或直接搜索风险揭示
    patterns = [
        # 目录格式
        r'风险揭示[^甲乙丙丁\d\s]*?[甲乙丙丁\d零一二三四五六七八九十百千]+[^,，\n]{0,10}?部分',
        r'风险揭示[^\n]{0,30}?(?:第[零一二三四五六七八九十百千]+部分|第[0-9]+部分)',
        # 直接搜索
        r'风险揭示的??(?:内容|说明|披露)[^\n]{0,20}?(?:第[零一二三四五六七八九十百千]+部分|第[0-9]+部分)',
        r'(?:第[零一二三四五六七八九十百千]+部分|第[0-9]+部分)[^\n]{0,30}?风险揭示',
    ]
    
    for pattern in patterns:
        match = re.search(pattern, text)
        if match:
            section = match.group(0)
            # 提取章节号
            section_match = re.search(r'第[零一二三四五六七八九十百千0-9]+部分', section)
            if section_match:
                return section_match.group(0)
    
    # 如果没找到，返回搜索结果
    if '风险揭示' in text:
        # 尝试从页码推断
        pages = text.split('=== Page')
        for i, page in enumerate(pages[1:], 1):
            if '风险揭示' in page:
                # 检查是否是章节标题
                lines = page.split('\n')
                for line in lines[:10]:
                    if '风险揭示' in line and ('部分' in line or '章' in line):
                        match = re.search(r'第[零一二三四五六七八九十百千0-9]+部分', line)
                        if match:
                            return match.group(0)
    
    return ""

def extract_purchase_fee(text: str) -> List[Dict[str, str]]:
    """提取申购费率表"""
    fees = []
    text = re.sub(r'\s+', ' ', text)
    
    # 查找申购费率部分
    purchase_section = ""
    lines = text.split('\n')
    in_section = False
    
    for line in lines:
        if '申购费率' in line and ('如下' in line or '具体' in line):
            in_section = True
            purchase_section = line + "\n"
            continue
        elif in_section:
            if '赎回费率' in line or '基金的基本情况' in line:
                break
            purchase_section += line + "\n"
    
    if not purchase_section:
        # 尝试更宽松的匹配
        for i, line in enumerate(lines):
            if '申购费率' in line:
                purchase_section = "\n".join(lines[max(0, i-1):min(len(lines), i+20)])
                break
    
    # 解析费率行
    for line in purchase_section.split('\n'):
        line = line.strip()
        if not line:
            continue
        
        # 匹配 M < 100万元 1.50% 或类似格式
        # 百分比率
        m = re.search(r'([^%\n\s]{1,30})\s+([\d．,.]{1,10}\s*%)', line)
        if m:
            condition = m.group(1).strip()
            rate = m.group(2).strip()
            # 清理条件中的特殊字符
            condition = condition.replace('．', '.').replace(',', '')
            # 标准化格式
            condition = condition.replace('<', '＜').replace('<=', '≤').replace('>=', '≥')
            fees.append({
                "condition": condition,
                "rate": rate
            })
            continue
        
        # 匹配固定金额 (如每笔1000元)
        m2 = re.search(r'([^%\n\s]{1,30})\s+(每笔[\d，,]+元)', line)
        if m2:
            condition = m2.group(1).strip()
            rate = m2.group(2).strip()
            fees.append({
                "condition": condition,
                "rate": rate
            })
    
    return fees

def extract_redemption_fee(text: str) -> List[Dict[str, str]]:
    """提取赎回费率表"""
    fees = []
    text = re.sub(r'\s+', ' ', text)
    
    # 查找赎回费率部分
    redemption_section = ""
    lines = text.split('\n')
    in_section = False
    
    for line in lines:
        if '赎回费率' in line and ('如下' in line or '具体' in line):
            in_section = True
            redemption_section = line + "\n"
            continue
        elif in_section:
            if '基金的收益与分配' in line or '基金的费用' in line:
                break
            redemption_section += line + "\n"
    
    if not redemption_section:
        # 尝试更宽松的匹配
        for i, line in enumerate(lines):
            if '赎回费率' in line:
                redemption_section = "\n".join(lines[max(0, i-1):min(len(lines), i+20)])
                break
    
    # 解析费率行
    for line in redemption_section.split('\n'):
        line = line.strip()
        if not line:
            continue
        
        # 匹配 T < 7日 1.50% 或类似格式
        # 百分比率
        m = re.search(r'(T?\s*[＜<≤≥\d\s日年个月]+)\s+([\d．,.]{1,10}\s*%)', line)
        if m:
            period = m.group(1).strip()
            rate = m.group(2).strip()
            # 标准化格式
            period = period.replace('<', '＜').replace('<=', '≤').replace('>=', '≥')
            fees.append({
                "period": period,
                "rate": rate
            })
    
    return fees

def main():
    if len(sys.argv) < 2:
        print("用法: python parse_prospectus.py <fund_code>")
        print("   或: python parse_prospectus.py <pdf_path> <fund_code>")
        sys.exit(1)
    
    # 解析参数
    if len(sys.argv) == 2:
        fund_code = sys.argv[1]
        
        # 判断是基金代码还是PDF路径
        if os.path.exists(fund_code):
            pdf_path = fund_code
            fund_code = sys.argv[2] if len(sys.argv) > 2 else "unknown"
        else:
            # 下载PDF
            pdf_path = download_prospectus(fund_code)
            if not pdf_path:
                print(json.dumps({"error": f"无法下载基金 {fund_code} 的招募说明书"}, ensure_ascii=False, indent=2))
                sys.exit(1)
    else:
        pdf_path = sys.argv[1]
        fund_code = sys.argv[2]
    
    # 提取信息
    result = extract_from_pdf(pdf_path, fund_code)
    
    # 输出JSON
    print(json.dumps(result, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
