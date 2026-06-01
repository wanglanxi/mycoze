#!/usr/bin/env python3
"""PDF Prospectus Parser - Extracts key information from fund prospectus PDFs"""

import sys
import json
import re
import os
import tempfile

try:
    import pdfplumber
except ImportError:
    print(json.dumps({"error": "Please install pdfplumber: pip install pdfplumber"}))
    sys.exit(1)


def extract_text_from_pdf(pdf_path):
    """Extract text from PDF file using pdfplumber"""
    try:
        all_text = []
        with pdfplumber.open(pdf_path) as pdf:
            max_pages = min(len(pdf.pages), 50)
            for i in range(max_pages):
                page = pdf.pages[i]
                text = page.extract_text()
                if text:
                    all_text.append(text)
        return '\n\n'.join(all_text)
    except Exception as e:
        return f"Error extracting PDF: {str(e)}"


def normalize_text(text):
    """Normalize text for parsing"""
    return re.sub(r'\s+', ' ', text)


def parse_prospectus(text, fund_code):
    """Parse key information from prospectus text"""
    result = {
        "productCode": fund_code,
        "productName": "",
        "fundManager": "",
        "purchaseFeeRate": "",
        "redemptionFeeRate": "",
        "riskDisclosureSection": "",
        "rawText": text[:5000] if len(text) > 5000 else text
    }
    
    normalized = normalize_text(text)
    
    # 1. Extract product code
    code_patterns = [
        r'基金\s*代码[：:]\s*(\d{6})',
        r'产品\s*代码[：:]\s*(\d{6})',
        r'基金代码[：:]\s*(\d{6})'
    ]
    for pattern in code_patterns:
        match = re.search(pattern, normalized, re.IGNORECASE)
        if match:
            result["productCode"] = match.group(1)
            break
    
    # 2. Extract product name - 从前300字符中提取
    name_patterns = [
        # 匹配 "XXX混合型证券投资基金" 或 "XXX混合型基金"
        r'([^\s]{2,15}(?:混合型|股票型|债券型|指数型|货币式)(?:证券)?投资基金)',
        # 也匹配带引号的格式
        r'\"([^\"]{5,25}(?:混合型|股票型|债券型|指数型|货币式)(?:证券)?投资基金)\"',
    ]
    for pattern in name_patterns:
        match = re.search(pattern, normalized[:300], re.IGNORECASE)
        if match:
            name = match.group(1).strip()
            # 排除"招募说明书"等后缀
            name = re.sub(r'(招募说明书|更新招募说明书)$', '', name)
            if len(name) >= 5:
                result["productName"] = name
                break
    
    # 3. Extract fund manager - 精确匹配
    manager_patterns = [
        r'基金管理人[：:]\s*([^\n，,。\s]{2,15})(?:有限公司)?',
    ]
    for pattern in manager_patterns:
        match = re.search(pattern, normalized[:1000], re.IGNORECASE)
        if match:
            manager = match.group(1).strip()
            if len(manager) >= 2:
                result["fundManager"] = manager if '管理' in manager else manager + '有限公司'
                break
    
    # 4. Extract purchase fee rate
    purchase_sections = re.findall(
        r'(?:申购|认购)(?:费率|费用)[^\n]{0,3000}',
        normalized, re.IGNORECASE
    )
    
    best_purchase_rate = ""
    for section in purchase_sections:
        rate_matches = re.findall(r'(\d+\.?\d*%)', section)
        for rate in rate_matches:
            try:
                rate_val = float(re.sub(r'%', '', rate))
                if 0.1 <= rate_val <= 5.0:
                    if not best_purchase_rate:
                        best_purchase_rate = rate
                    elif abs(rate_val - 1.0) < abs(float(best_purchase_rate.rstrip('%')) - 1.0):
                        best_purchase_rate = rate
            except:
                pass
    
    if best_purchase_rate:
        result["purchaseFeeRate"] = best_purchase_rate
    
    # 5. Extract redemption fee rate
    redemption_sections = re.findall(
        r'(?:赎回)(?:费率|费用)[^\n]{0,3000}',
        normalized, re.IGNORECASE
    )
    
    best_redemption_rate = ""
    for section in redemption_sections:
        rate_matches = re.findall(r'(\d+\.?\d*%)', section)
        for rate in rate_matches:
            try:
                rate_val = float(re.sub(r'%', '', rate))
                if 0.1 <= rate_val <= 2.0:
                    if not best_redemption_rate:
                        best_redemption_rate = rate
                    elif abs(rate_val - 0.5) < abs(float(best_redemption_rate.rstrip('%')) - 0.5):
                        best_redemption_rate = rate
            except:
                pass
    
    if best_redemption_rate:
        result["redemptionFeeRate"] = best_redemption_rate
    
    # 6. Locate risk disclosure section
    section_patterns = [
        r'第([一二三四五六七八九十\d]+)[章节部]?\s*[、\.]\s*(?:风险|投资风险)',
        r'风险[揭披显示][^\n]{0,100}第([一二三四五六七八九十\d]+)[章节部]?',
        r'第([一二三四五六七八九十\d]+)[章节部]?\s*(?:风险|投资风险)',
    ]
    
    for pattern in section_patterns:
        match = re.search(pattern, normalized, re.IGNORECASE)
        if match:
            section_num = match.group(1)
            result["riskDisclosureSection"] = f"第{section_num}部分"
            break
    
    if not result["riskDisclosureSection"]:
        risk_section_match = re.search(r'风险揭示\s*[^\n]{0,50}', normalized, re.IGNORECASE)
        if risk_section_match:
            result["riskDisclosureSection"] = risk_section_match.group(0)[:30]
        else:
            risk_idx = normalized.find('风险')
            if 0 < risk_idx < 50000:
                context = normalized[max(0, risk_idx-200):risk_idx+50]
                chapter_match = re.search(r'第([一二三四五六七八九十\d]+)[章节部]', context)
                if chapter_match:
                    result["riskDisclosureSection"] = f"第{chapter_match.group(1)}部分"
    
    return result


def main():
    if len(sys.argv) < 2:
        pdf_data = sys.stdin.buffer.read()
        fund_code = "000000"
    else:
        pdf_path = sys.argv[1]
        fund_code = sys.argv[2] if len(sys.argv) > 2 else "000000"
        with open(pdf_path, 'rb') as f:
            pdf_data = f.read()
    
    with tempfile.NamedTemporaryFile(suffix='.pdf', delete=False) as tmp:
        tmp.write(pdf_data)
        tmp_path = tmp.name
    
    try:
        text = extract_text_from_pdf(tmp_path)
        result = parse_prospectus(text, fund_code)
        print(json.dumps(result, ensure_ascii=False))
    finally:
        os.unlink(tmp_path)


if __name__ == '__main__':
    main()
