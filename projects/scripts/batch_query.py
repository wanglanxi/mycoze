#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
批量基金信息查询脚本
读取Excel文件中的基金代码，查询每只基金的信息，输出到新的Excel文件
"""

import sys
import json
import re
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
  let responseData = '';
  res.on('data', (chunk) => responseData += chunk);
  res.on('end', () => {{
    console.log(responseData);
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
  let responseData = '';
  res.on('data', (chunk) => responseData += chunk);
  res.on('end', () => {{
    console.log(responseData);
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
        
        prospectus_url = None
        for doc in docs:
            display_name = doc.get('displayName', '')
            if '招募说明书' in display_name or '招募说明' in display_name:
                prospectus_url = doc.get('oaasUrl', '')
                if prospectus_url:
                    break
        
        if not prospectus_url and docs:
            prospectus_url = docs[0].get('oaasUrl', '')
        
        if prospectus_url:
            if prospectus_url.startswith('//'):
                prospectus_url = 'https:' + prospectus_url
            
            pdf_path = f'/tmp/prospectus_{fund_code}.pdf'
            subprocess.run(['curl', '-k', '-s', '-L', '-o', pdf_path, prospectus_url], timeout=60)
            
            if os.path.exists(pdf_path) and os.path.getsize(pdf_path) > 1000:
                return pdf_path
    
    return None

def extract_risk_section(pdf_path: str) -> str:
    """从PDF中提取风险揭示章节位置"""
    try:
        import pdfplumber
        
        with pdfplumber.open(pdf_path) as pdf:
            full_text = ""
            for i in range(min(50, len(pdf.pages))):
                text = pdf.pages[i].extract_text()
                if text:
                    full_text += f"\n=== Page {i+1} ===\n{text}"
        
        patterns = [
            r'风险揭示[^\n甲乙丙丁]*?第[零一二三四五六七八九十百千0-9]+部分',
            r'风险揭示的??(?:内容|说明|披露)[^\n]*?(?:第[零一二三四五六七八九十百千0-9]+部分|第[0-9]+部分)',
            r'(?:第[零一二三四五六七八九十百千0-9]+部分|第[0-9]+部分)[^\n]*?风险揭示',
            r'([零一二三四五六七八九十百千0-9]+)[、,，]\s*风险揭示',  # 匹配 "十八、风险揭示" 格式
        ]
        
        for pattern in patterns:
            match = re.search(pattern, full_text)
            if match:
                section = match.group(0)
                # 提取章节编号（可能是"十八"或"第...部分"格式）
                section_match = re.search(r'第?[零一二三四五六七八九十百千0-9]+部分', section)
                if section_match:
                    return section_match.group(0)
                # 如果匹配的是"十八、风险揭示"格式，直接返回"第X部分"
                num_match = re.search(r'[零一二三四五六七八九十百千0-9]+[、]', section)
                if num_match:
                    num = num_match.group(0).rstrip('、')
                    return f"第{num}部分"
        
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

def query_fund(fund_code: str) -> Dict[str, Any]:
    """查询单只基金信息"""
    result = {
        "productCode": fund_code,
        "productName": "",
        "fundManager": "",
        "riskDisclosureSection": "",
        "purchaseFeeTable": [],
        "redemptionFeeTable": []
    }
    
    # 获取基金详情
    fund_detail = get_fund_detail(fund_code)
    if fund_detail:
        # 优先使用fundShortName（已经是完整名称），否则使用fundName
        result["productName"] = fund_detail.get('fundShortName') or fund_detail.get('fundName', '')
        result["fundManager"] = fund_detail.get('fundCompanyName', '')
    
    # 获取费率数据
    fee_data = get_fund_fee(fund_code)
    if fee_data:
        purchase_fees = []
        redemption_fees = []
        
        for item in fee_data:
            rate_type = item.get('rateType', '')
            rate = item.get('rate', '')
            rate_value = item.get('rateValue', '').strip()
            holding_period = item.get('holdingPeriod', '').strip()
            
            if '申购' in rate_type:
                if '元/笔' in rate:
                    formatted_rate = rate
                else:
                    formatted_rate = f"{rate}%"
                
                if rate_value:
                    purchase_fees.append(f"{rate_value}: {formatted_rate}")
                else:
                    purchase_fees.append(f"无金额限制: {formatted_rate}")
            
            elif '赎回' in rate_type:
                formatted_rate = f"{rate}%"
                if holding_period:
                    period = holding_period.replace(' ', '')
                    redemption_fees.append(f"{period}: {formatted_rate}")
        
        result["purchaseFeeTable"] = purchase_fees
        result["redemptionFeeTable"] = redemption_fees
    
    # 从PDF获取风险揭示章节
    pdf_path = download_prospectus(fund_code)
    if pdf_path:
        risk_section = extract_risk_section(pdf_path)
        if risk_section:
            result["riskDisclosureSection"] = risk_section
        # 清理PDF
        try:
            os.remove(pdf_path)
        except:
            pass
    
    return result

def read_excel(file_path: str) -> List[str]:
    """读取Excel文件中的基金代码"""
    import openpyxl
    
    fund_codes = []
    
    try:
        wb = openpyxl.load_workbook(file_path)
        
        # 读取第一个工作表
        ws = wb.active
        
        # 遍历所有单元格，提取6位数字作为基金代码
        for row in ws.iter_rows():
            for cell in row:
                if cell.value:
                    value = str(cell.value).strip()
                    # 检查是否为6位数字
                    if re.match(r'^\d{6}$', value):
                        if value not in fund_codes:
                            fund_codes.append(value)
        
        wb.close()
    except Exception as e:
        print(f"读取Excel失败: {e}", file=sys.stderr)
    
    return fund_codes

def write_excel(file_path: str, data: List[Dict[str, Any]]):
    """将结果写入Excel文件"""
    import openpyxl
    from openpyxl.styles import Font, Alignment, Border, Side, PatternFill
    
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "基金信息查询结果"
    
    # 设置表头
    headers = [
        "基金代码",
        "基金名称",
        "基金管理人",
        "风险揭示章节",
        "申购费率",
        "赎回费率"
    ]
    
    # 表头样式
    header_font = Font(bold=True, size=11)
    header_fill = PatternFill(start_color="4472C4", end_color="4472C4", fill_type="solid")
    header_font_white = Font(bold=True, size=11, color="FFFFFF")
    thin_border = Border(
        left=Side(style='thin'),
        right=Side(style='thin'),
        top=Side(style='thin'),
        bottom=Side(style='thin')
    )
    
    for col, header in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col, value=header)
        cell.font = header_font_white
        cell.fill = header_fill
        cell.alignment = Alignment(horizontal='center', vertical='center')
        cell.border = thin_border
    
    # 写入数据
    for row_idx, item in enumerate(data, 2):
        # 基金代码（存储为文本格式，防止科学计数法）
        code_cell = ws.cell(row=row_idx, column=1, value=str(item.get('productCode', '')))
        code_cell.border = thin_border
        code_cell.number_format = '@'  # 文本格式
        code_cell.alignment = Alignment(horizontal='center')
        
        # 基金名称
        ws.cell(row=row_idx, column=2, value=item.get('productName', '')).border = thin_border
        
        # 基金管理人
        ws.cell(row=row_idx, column=3, value=item.get('fundManager', '')).border = thin_border
        
        # 风险揭示章节
        ws.cell(row=row_idx, column=4, value=item.get('riskDisclosureSection', '')).border = thin_border
        
        # 申购费率（多行合并为字符串）
        purchase_fees = item.get('purchaseFeeTable', [])
        if isinstance(purchase_fees, list):
            purchase_text = '\n'.join(str(f) for f in purchase_fees)
        else:
            purchase_text = str(purchase_fees)
        
        cell = ws.cell(row=row_idx, column=5, value=purchase_text)
        cell.border = thin_border
        cell.alignment = Alignment(wrap_text=True, vertical='top')
        
        # 赎回费率
        redemption_fees = item.get('redemptionFeeTable', [])
        if isinstance(redemption_fees, list):
            redemption_text = '\n'.join(str(f) for f in redemption_fees)
        else:
            redemption_text = str(redemption_fees)
        
        cell = ws.cell(row=row_idx, column=6, value=redemption_text)
        cell.border = thin_border
        cell.alignment = Alignment(wrap_text=True, vertical='top')
    
    # 设置列宽
    ws.column_dimensions['A'].width = 12
    ws.column_dimensions['B'].width = 25
    ws.column_dimensions['C'].width = 25
    ws.column_dimensions['D'].width = 15
    ws.column_dimensions['E'].width = 40
    ws.column_dimensions['F'].width = 30
    
    # 设置行高（数据行）
    for row in range(2, len(data) + 2):
        ws.row_dimensions[row].height = 60
    
    wb.save(file_path)

def main():
    if len(sys.argv) < 3:
        print("用法: python batch_query.py <input_excel> <output_excel>", file=sys.stderr)
        sys.exit(1)
    
    input_path = sys.argv[1]
    output_path = sys.argv[2]
    
    # 读取输入文件
    print(f"正在读取Excel文件: {input_path}", file=sys.stderr)
    fund_codes = read_excel(input_path)
    
    if not fund_codes:
        print("未找到基金代码", file=sys.stderr)
        sys.exit(1)
    
    print(f"找到 {len(fund_codes)} 个基金代码", file=sys.stderr)
    
    # 查询每只基金
    results = []
    for i, code in enumerate(fund_codes, 1):
        # 输出JSON格式进度（供前端解析）
        progress_data = {
            "type": "progress",
            "current": i,
            "total": len(fund_codes),
            "fundCode": code,
            "message": f"正在处理 {i}/{len(fund_codes)}: {code}"
        }
        print(f"PROGRESS:{json.dumps(progress_data, ensure_ascii=False)}", flush=True)
        
        result = query_fund(code)
        results.append(result)
        
        # 输出完成信息
        complete_data = {
            "type": "complete_item",
            "current": i,
            "total": len(fund_codes),
            "fundCode": code,
            "fundName": result.get('productName', '未知')
        }
        print(f"COMPLETE:{json.dumps(complete_data, ensure_ascii=False)}", flush=True)
    
    # 写入输出文件
    print(f"正在生成结果文件: {output_path}", file=sys.stderr)
    write_excel(output_path, results)
    print(f"DONE", flush=True)

if __name__ == "__main__":
    main()
