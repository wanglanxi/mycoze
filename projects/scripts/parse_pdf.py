#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
招募说明书PDF解析脚本
提取：产品名称、基金管理人、申购费率表、赎回费率表、风险揭示章节
"""

import sys
import re
import json
import pdfplumber
from typing import Dict, List, Optional

def extract_fund_name(text: str) -> str:
    """提取基金名称"""
    patterns = [
        r'([^\s\n"]{2,20}(?:混合型|股票型|债券型|指数型|货币式|灵活配置型)(?:证券)?(?:投资)?基金)',
        r'(?:基金名称|产品名称)[:：]\s*([^\n\r]{5,40})',
    ]

    for pattern in patterns:
        match = re.search(pattern, text, re.IGNORECASE)
        if match:
            name = match.group(1).strip()
            if len(name) >= 4:
                return name
    return "未找到基金名称"

def extract_fund_manager(text: str) -> str:
    """提取基金管理人名称"""
    patterns = [
        r'基金管理人\s*[:：]\s*([^\n\r]{2,30})(?:有限公司|股份有限公司)?',
        r'([^\n\r]{2,20}基金管理有限公司)',
    ]

    for pattern in patterns:
        match = re.search(pattern, text)
        if match:
            name = match.group(0).strip()
            name = re.sub(r'^\s*基金管理人\s*[:：]\s*', '', name)
            if '基金' in name or '管理' in name:
                return name
    return "未找到基金管理人"

def extract_purchase_fee_table(text: str) -> List[Dict[str, str]]:
    """提取申购费率表"""
    fee_table = []

    # 查找申购费率相关段落
    purchase_section = ""
    in_purchase_section = False
    lines = text.split('\n')

    for i, line in enumerate(lines):
        line = line.strip()
        # 找到"申购费用"或包含"申购费率"和"递减"的行
        if '申购费用' in line or ('申购费率' in line and '递减' in line) or ('申购费率' in line and '如下' in line):
            in_purchase_section = True
            continue
        elif in_purchase_section:
            # 遇到赎回费率或管理费结束
            if '赎回费率' in line or ('管理费' in line and '托管费' in line):
                break
            purchase_section += line + "\n"

    if not purchase_section:
        return []

    # 解析费率表
    for line in purchase_section.split('\n'):
        line = line.strip()
        if not line:
            continue

        # 匹配: 条件 + 百分比费率
        m = re.search(r'([^%\s]+)\s+([\d．,.]+\s*%)', line)
        if m:
            condition = m.group(1).strip().replace('．', '.')
            rate = m.group(2).strip().replace('．', '.').replace(',', '')
            fee_table.append({'condition': condition, 'rate': rate})
            continue

        # 匹配: 条件 + 固定金额
        m2 = re.search(r'([^%\s]+)\s+(每笔[\d,]+元)', line)
        if m2:
            condition = m2.group(1).strip()
            rate = m2.group(2).strip()
            fee_table.append({'condition': condition, 'rate': rate})

    return fee_table

def extract_redemption_fee_table(text: str) -> List[Dict[str, str]]:
    """提取赎回费率表 - 只取A类份额的费率"""
    fee_table = []

    # 查找赎回费率相关段落 - A类份额
    redemption_section = ""
    in_redemption_section = False
    found_a_class = False
    lines = text.split('\n')

    for i, line in enumerate(lines):
        line = line.strip()
        # 找到A类赎回费率表格开始
        if 'A类' in line and '赎回费率' in line and ('如下' in line or '如下表' in line):
            found_a_class = True
            in_redemption_section = True
            continue
        elif in_redemption_section:
            # 遇到C类赎回费率或管理费结束
            if 'C类' in line or '管理费' in line or '托管费' in line or '销售服务费' in line:
                break
            redemption_section += line + "\n"

    if not redemption_section:
        return []

    # 解析赎回费率表
    for line in redemption_section.split('\n'):
        line = line.strip()
        if not line:
            continue

        # 匹配: 持有期限 + 百分比费率
        m = re.search(r'((?:T?\s*[＜<≤≥\d\s日年个月]+)+)\s+([\d．.]+\s*%)', line)
        if m:
            period = m.group(1).strip().replace('．', '.')
            rate = m.group(2).strip().replace('．', '.')
            # 清理period
            period = re.sub(r'\s+', '', period)
            if period and rate:
                fee_table.append({'period': period, 'rate': rate})

    return fee_table

def find_risk_disclosure_section(full_text: str) -> str:
    """查找风险揭示章节位置"""
    # 查找目录中的风险揭示
    patterns = [
        r'第\s*([一二三四五六七八九十百千\d]+)\s*部分\s*风险揭示',
    ]

    for pattern in patterns:
        match = re.search(pattern, full_text)
        if match:
            return f"第{match.group(1)}部分"

    return "未找到风险揭示章节"

def parse_pdf(pdf_path: str, fund_code: str) -> Dict:
    """解析招募说明书PDF"""
    result = {
        'productCode': fund_code,
        'productName': '',
        'fundManager': '',
        'purchaseFeeRate': '',
        'purchaseFeeTable': [],
        'redemptionFeeRate': '',
        'redemptionFeeTable': [],
        'riskDisclosureSection': '',
        'rawText': ''
    }

    try:
        with pdfplumber.open(pdf_path) as pdf:
            all_text = ""
            for page in pdf.pages:
                text = page.extract_text()
                if text:
                    all_text += text + "\n\n"

            result['rawText'] = all_text[:5000]

            # 提取基金名称
            result['productName'] = extract_fund_name(all_text[:3000])

            # 提取基金管理人
            result['fundManager'] = extract_fund_manager(all_text[:3000])

            # 提取申购费率表
            result['purchaseFeeTable'] = extract_purchase_fee_table(all_text)

            # 提取赎回费率表
            result['redemptionFeeTable'] = extract_redemption_fee_table(all_text)

            # 查找风险揭示章节
            result['riskDisclosureSection'] = find_risk_disclosure_section(all_text)

    except Exception as e:
        result['error'] = str(e)

    return result

def main():
    if len(sys.argv) < 3:
        print(json.dumps({'error': '用法: python parse_pdf.py <pdf_path> <fund_code>'}))
        sys.exit(1)

    pdf_path = sys.argv[1]
    fund_code = sys.argv[2]

    result = parse_pdf(pdf_path, fund_code)
    print(json.dumps(result, ensure_ascii=False, indent=2))

if __name__ == '__main__':
    main()
