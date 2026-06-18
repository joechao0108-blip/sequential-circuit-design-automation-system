from pathlib import Path
from datetime import date

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor
from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "Sequential_Circuit_Design_Automation_System_Report.docx"
ASSET_DIR = ROOT / "work" / "report_assets"
ASSET_DIR.mkdir(parents=True, exist_ok=True)

NAVY = "18395F"
BLUE = "2E74B5"
LIGHT_BLUE = "EAF3FB"
LIGHT_GREEN = "EDF7F0"
LIGHT_PURPLE = "F3F0FA"
GRAY = "5D6676"
LIGHT_GRAY = "F2F4F7"
WHITE = "FFFFFF"
BLACK = "111827"
FONT = "Microsoft JhengHei"
FONT_REGULAR = r"C:\Windows\Fonts\msjh.ttc"
FONT_BOLD = r"C:\Windows\Fonts\msjhbd.ttc"


def set_run_font(run, size=11, color=BLACK, bold=False, italic=False, name=FONT):
    run.font.name = name
    run._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), name)
    run._element.get_or_add_rPr().rFonts.set(qn("w:ascii"), name)
    run._element.get_or_add_rPr().rFonts.set(qn("w:hAnsi"), name)
    run.font.size = Pt(size)
    run.font.color.rgb = RGBColor.from_string(color)
    run.bold = bold
    run.italic = italic


def shade_cell(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)


def set_cell_margins(cell, top=90, start=120, bottom=90, end=120):
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    tc_mar = tc_pr.first_child_found_in("w:tcMar")
    if tc_mar is None:
        tc_mar = OxmlElement("w:tcMar")
        tc_pr.append(tc_mar)
    for margin, value in (("top", top), ("start", start), ("bottom", bottom), ("end", end)):
        node = tc_mar.find(qn(f"w:{margin}"))
        if node is None:
            node = OxmlElement(f"w:{margin}")
            tc_mar.append(node)
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")


def set_repeat_table_header(row):
    tr_pr = row._tr.get_or_add_trPr()
    tbl_header = OxmlElement("w:tblHeader")
    tbl_header.set(qn("w:val"), "true")
    tr_pr.append(tbl_header)


def set_table_geometry(table, widths_dxa, indent_dxa=120):
    total = sum(widths_dxa)
    table.autofit = False
    table.alignment = WD_TABLE_ALIGNMENT.LEFT
    tbl_pr = table._tbl.tblPr
    tbl_w = tbl_pr.find(qn("w:tblW"))
    if tbl_w is None:
        tbl_w = OxmlElement("w:tblW")
        tbl_pr.append(tbl_w)
    tbl_w.set(qn("w:w"), str(total))
    tbl_w.set(qn("w:type"), "dxa")
    tbl_ind = tbl_pr.find(qn("w:tblInd"))
    if tbl_ind is None:
        tbl_ind = OxmlElement("w:tblInd")
        tbl_pr.append(tbl_ind)
    tbl_ind.set(qn("w:w"), str(indent_dxa))
    tbl_ind.set(qn("w:type"), "dxa")

    grid = table._tbl.tblGrid
    for child in list(grid):
        grid.remove(child)
    for width in widths_dxa:
        col = OxmlElement("w:gridCol")
        col.set(qn("w:w"), str(width))
        grid.append(col)

    for row in table.rows:
        for index, cell in enumerate(row.cells):
            width = widths_dxa[index]
            tc_pr = cell._tc.get_or_add_tcPr()
            tc_w = tc_pr.find(qn("w:tcW"))
            if tc_w is None:
                tc_w = OxmlElement("w:tcW")
                tc_pr.append(tc_w)
            tc_w.set(qn("w:w"), str(width))
            tc_w.set(qn("w:type"), "dxa")
            set_cell_margins(cell)
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER


def add_table(doc, headers, rows, widths, header_fill=LIGHT_BLUE, font_size=9.5):
    table = doc.add_table(rows=1, cols=len(headers))
    table.style = "Table Grid"
    set_table_geometry(table, widths)
    set_repeat_table_header(table.rows[0])
    for index, header in enumerate(headers):
        cell = table.rows[0].cells[index]
        shade_cell(cell, header_fill)
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_after = Pt(0)
        set_run_font(p.add_run(header), size=font_size, bold=True)
    for row_index, values in enumerate(rows):
        row = table.add_row()
        for index, value in enumerate(values):
            cell = row.cells[index]
            if row_index % 2 == 1:
                shade_cell(cell, "FAFBFC")
            p = cell.paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER if len(str(value)) < 18 else WD_ALIGN_PARAGRAPH.LEFT
            set_run_font(p.add_run(str(value)), size=font_size)
    doc.add_paragraph().paragraph_format.space_after = Pt(0)
    return table


def add_heading(doc, text, level=1):
    p = doc.add_paragraph(style=f"Heading {level}")
    p.paragraph_format.keep_with_next = True
    run = p.add_run(text)
    return p


def add_body(doc, text, bold_lead=None):
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(6)
    p.paragraph_format.line_spacing = 1.1
    if bold_lead and text.startswith(bold_lead):
        set_run_font(p.add_run(bold_lead), bold=True)
        set_run_font(p.add_run(text[len(bold_lead):]))
    else:
        set_run_font(p.add_run(text))
    return p


def add_bullets(doc, items):
    for item in items:
        p = doc.add_paragraph(style="List Bullet")
        p.paragraph_format.space_after = Pt(4)
        p.paragraph_format.line_spacing = 1.1
        set_run_font(p.add_run(item))


def add_numbers(doc, items):
    for item in items:
        p = doc.add_paragraph(style="List Number")
        p.paragraph_format.space_after = Pt(4)
        p.paragraph_format.line_spacing = 1.1
        set_run_font(p.add_run(item))


def add_callout(doc, label, text, fill=LIGHT_BLUE):
    table = doc.add_table(rows=1, cols=1)
    table.style = "Table Grid"
    set_table_geometry(table, [9360])
    cell = table.cell(0, 0)
    shade_cell(cell, fill)
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(0)
    set_run_font(p.add_run(f"{label}："), bold=True, color=NAVY)
    set_run_font(p.add_run(text), color=BLACK)
    doc.add_paragraph().paragraph_format.space_after = Pt(0)


def add_page_number(paragraph):
    paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    run = paragraph.add_run("第 ")
    set_run_font(run, size=9, color=GRAY)
    fld_begin = OxmlElement("w:fldChar")
    fld_begin.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = " PAGE "
    fld_end = OxmlElement("w:fldChar")
    fld_end.set(qn("w:fldCharType"), "end")
    run._r.extend([fld_begin, instr, fld_end])
    end_run = paragraph.add_run(" 頁")
    set_run_font(end_run, size=9, color=GRAY)


def configure_styles(doc):
    section = doc.sections[0]
    section.page_width = Inches(8.5)
    section.page_height = Inches(11)
    section.top_margin = Inches(0.8)
    section.bottom_margin = Inches(0.75)
    section.left_margin = Inches(0.9)
    section.right_margin = Inches(0.9)
    section.header_distance = Inches(0.35)
    section.footer_distance = Inches(0.35)

    normal = doc.styles["Normal"]
    normal.font.name = FONT
    normal._element.rPr.rFonts.set(qn("w:eastAsia"), FONT)
    normal.font.size = Pt(11)
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.line_spacing = 1.1

    for style_name, size, color, before, after in (
        ("Heading 1", 16, BLUE, 16, 8),
        ("Heading 2", 13, BLUE, 12, 6),
        ("Heading 3", 12, NAVY, 8, 4),
    ):
        style = doc.styles[style_name]
        style.font.name = FONT
        style._element.rPr.rFonts.set(qn("w:eastAsia"), FONT)
        style.font.size = Pt(size)
        style.font.color.rgb = RGBColor.from_string(color)
        style.font.bold = True
        style.paragraph_format.space_before = Pt(before)
        style.paragraph_format.space_after = Pt(after)
        style.paragraph_format.keep_with_next = True

    for list_name in ("List Bullet", "List Number"):
        style = doc.styles[list_name]
        style.font.name = FONT
        style._element.rPr.rFonts.set(qn("w:eastAsia"), FONT)
        style.font.size = Pt(11)
        style.paragraph_format.left_indent = Inches(0.5)
        style.paragraph_format.first_line_indent = Inches(-0.25)
        style.paragraph_format.space_after = Pt(4)


def set_headers_footers(doc):
    for section in doc.sections:
        header = section.header
        hp = header.paragraphs[0]
        hp.alignment = WD_ALIGN_PARAGRAPH.LEFT
        set_run_font(hp.add_run("Sequential Circuit Design Automation System | 專題報告"), size=9, color=GRAY)
        footer = section.footer
        add_page_number(footer.paragraphs[0])


def rounded_rect(draw, box, fill, outline, radius=18, width=3):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def arrow(draw, start, end, color="#18395F", width=5):
    draw.line([start, end], fill=color, width=width)
    x1, y1 = start
    x2, y2 = end
    if abs(x2 - x1) > abs(y2 - y1):
        sign = 1 if x2 > x1 else -1
        points = [(x2, y2), (x2 - sign * 18, y2 - 10), (x2 - sign * 18, y2 + 10)]
    else:
        sign = 1 if y2 > y1 else -1
        points = [(x2, y2), (x2 - 10, y2 - sign * 18), (x2 + 10, y2 - sign * 18)]
    draw.polygon(points, fill=color)


def make_architecture_diagram(path):
    image = Image.new("RGB", (1500, 700), "white")
    draw = ImageDraw.Draw(image)
    font = ImageFont.truetype(FONT_REGULAR, 32)
    bold = ImageFont.truetype(FONT_BOLD, 34)
    small = ImageFont.truetype(FONT_REGULAR, 25)
    boxes = [
        ((60, 225, 310, 475), "輸入層", ["Mealy / Moore", "State Table", "JK / T / D"] , "#EAF3FB"),
        ((390, 120, 760, 300), "FSM 計算核心", ["State Encoding", "Excitation Table", "Transition Model"], "#EDF7F0"),
        ((390, 390, 760, 570), "布林化簡核心", ["Quine-McCluskey", "K-Map", "SOP Equation"], "#F3F0FA"),
        ((850, 70, 1180, 245), "分析輸出", ["方程式", "FF Recommendation", "State Diagram"], "#FFF7E8"),
        ((850, 285, 1180, 460), "圖形輸出", ["Gate-level SVG", "Zoom / Fullscreen", "SVG Export"], "#EAF3FB"),
        ((850, 500, 1180, 650), "模擬輸出", ["Input Sequence", "Timing Waveform"], "#EDF7F0"),
        ((1260, 225, 1440, 475), "使用者", ["檢視", "比較", "匯出"], "#F2F4F7"),
    ]
    for box, title, lines, fill in boxes:
        rounded_rect(draw, box, fill, "#9AA8B8")
        x1, y1, x2, y2 = box
        draw.text(((x1+x2)/2, y1+24), title, font=bold, fill="#18395F", anchor="ma")
        for i, line in enumerate(lines):
            draw.text(((x1+x2)/2, y1+78+i*38), line, font=small, fill="#273244", anchor="ma")
    arrow(draw, (310, 350), (390, 210))
    arrow(draw, (310, 350), (390, 480))
    arrow(draw, (760, 210), (850, 155))
    arrow(draw, (760, 480), (850, 370))
    arrow(draw, (760, 480), (850, 575))
    arrow(draw, (1180, 155), (1260, 285))
    arrow(draw, (1180, 370), (1260, 350))
    arrow(draw, (1180, 575), (1260, 420))
    image.save(path)


def make_flow_diagram(path):
    image = Image.new("RGB", (1400, 920), "white")
    draw = ImageDraw.Draw(image)
    bold = ImageFont.truetype(FONT_BOLD, 31)
    small = ImageFont.truetype(FONT_REGULAR, 24)
    steps = [
        ("1", "讀取與驗證 State Table", "檢查狀態、輸入、次態與輸出"),
        ("2", "建立 FSM Model", "蒐集狀態集合並推導 state/input bits"),
        ("3", "產生 State Encoding", "以二進位編碼 Present / Next State"),
        ("4", "建立 Excitation Table", "計算 JK、T、D 所需輸入"),
        ("5", "Boolean Simplification", "Prime implicants、覆蓋選擇與 SOP"),
        ("6", "產生多種輸出", "K-Map、方程式、推薦、State/Timing Diagram"),
        ("7", "Gate-level SVG", "解析 expression 並配置 NOT / AND / OR / FF"),
    ]
    y = 45
    for index, (number, title, detail) in enumerate(steps):
        box = (180, y, 1220, y+92)
        fill = "#EAF3FB" if index % 2 == 0 else "#EDF7F0"
        rounded_rect(draw, box, fill, "#8FA2B8", radius=16)
        draw.ellipse((205, y+20, 257, y+72), fill="#18395F")
        draw.text((231, y+46), number, font=bold, fill="white", anchor="mm")
        draw.text((290, y+20), title, font=bold, fill="#18395F")
        draw.text((290, y+57), detail, font=small, fill="#344054")
        if index < len(steps)-1:
            arrow(draw, (700, y+92), (700, y+122), width=4)
        y += 122
    image.save(path)


def add_figure(doc, image_path, caption, width=6.25):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.keep_with_next = True
    p.add_run().add_picture(str(image_path), width=Inches(width))
    cap = doc.add_paragraph()
    cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    cap.paragraph_format.space_after = Pt(8)
    set_run_font(cap.add_run(caption), size=9.5, color=GRAY, italic=True)


def cover_page(doc):
    for _ in range(5):
        doc.add_paragraph()
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(10)
    set_run_font(p.add_run("專題製作報告書"), size=18, color=BLUE, bold=True)
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(8)
    set_run_font(p.add_run("Sequential Circuit Design"), size=28, color=NAVY, bold=True)
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(12)
    set_run_font(p.add_run("Automation System"), size=28, color=NAVY, bold=True)
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(40)
    set_run_font(p.add_run("循序電路設計自動化系統"), size=18, color=GRAY)
    add_table(doc, ["項目", "內容"], [
        ["作者", "1140501 趙昱翔"],
        ["開發技術", "HTML、CSS、JavaScript、SVG"],
        ["專題類型", "數位邏輯 / FSM / 教學輔助工具"],
        ["完成日期", "2026 年 6 月 18 日"],
    ], [2200, 7160], header_fill=LIGHT_BLUE, font_size=11)
    for _ in range(2):
        doc.add_paragraph()
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    set_run_font(p.add_run("本系統由使用者輸入 FSM State Table，自動完成狀態編碼、Flip-Flop 輸入方程式、布林化簡、K-Map、State Diagram、Timing Diagram 與 Gate-level Circuit Diagram。"), size=11, color=GRAY)
    doc.add_page_break()


def build_report():
    architecture = ASSET_DIR / "architecture.png"
    workflow = ASSET_DIR / "workflow.png"
    make_architecture_diagram(architecture)
    make_flow_diagram(workflow)

    doc = Document()
    configure_styles(doc)
    set_headers_footers(doc)
    cover_page(doc)

    add_heading(doc, "摘要", 1)
    add_body(doc, "本專題建置一套以網頁技術實作的循序電路設計自動化系統。使用者可透過可編輯的 FSM State Table 輸入 Present State、Input、Next State 與 Output，系統便能自動建立有限狀態機模型、完成狀態編碼、計算 JK／T／D Flip-Flop excitation、化簡布林函數，並產生 K-Map、State Diagram、Timing Diagram 以及 Gate-level Sequential Circuit Diagram。")
    add_body(doc, "系統採用純 HTML、CSS 與 JavaScript，不依賴後端伺服器，可直接以瀏覽器執行並部署至 GitHub Pages。除基本設計自動化外，系統亦加入 Flip-Flop IC package 成本比較、SVG 電路圖縮放／全螢幕／匯出，以及依輸入序列執行 FSM transition simulation 等功能。")
    add_callout(doc, "核心成果", "將原本需要人工查表、編碼、化簡與繪圖的循序電路設計流程，整合為可重複、可視化且可驗證的網頁工具。", LIGHT_GREEN)

    add_heading(doc, "報告架構", 1)
    add_numbers(doc, [
        "專題背景、目標與需求分析",
        "系統架構與技術選擇",
        "完整製作流程與核心演算法",
        "使用者介面及所有功能介紹",
        "測試方法、成果、部署與未來改進",
    ])

    add_heading(doc, "1. 專題背景與目標", 1)
    add_heading(doc, "1.1 背景", 2)
    add_body(doc, "循序電路設計同時牽涉狀態表、狀態編碼、Flip-Flop excitation、布林函數化簡與邏輯閘配置。若完全以人工完成，不僅步驟多，也容易在 minterm、don't-care、反相變數或接線過程中出錯。尤其當 Flip-Flop 類型改變時，必須重新計算輸入方程式，造成大量重複工作。")
    add_heading(doc, "1.2 專題目標", 2)
    add_bullets(doc, [
        "提供直覺的 FSM State Table 輸入介面，並支援 Mealy 與 Moore 模型。",
        "依狀態數量自動推導 state bits 與二進位 state encoding。",
        "支援 JK、T、D Flip-Flop，並產生對應的 simplified input equations。",
        "以 K-Map 與 SOP expression 呈現布林化簡結果。",
        "動態繪製 gate-level circuit、state diagram 與 timing waveform。",
        "比較不同 Flip-Flop 所需的 7404／7408／7432 IC package，推薦成本較低的選擇。",
        "提供純前端、免安裝與可部署至 GitHub Pages 的使用方式。",
    ])
    add_heading(doc, "1.3 使用情境", 2)
    add_table(doc, ["使用者", "使用情境", "可獲得的價值"], [
        ["學生", "練習 FSM 與循序電路題目", "立即核對方程式、K-Map 與波形"],
        ["教師", "展示 Mealy/Moore 與不同 FF 的差異", "用同一份資料產生多種視覺結果"],
        ["設計者", "快速比較 JK、T、D 實作成本", "減少重複 excitation 與 gate 計算"],
    ], [1500, 3900, 3960])

    add_heading(doc, "2. 系統需求分析", 1)
    add_heading(doc, "2.1 功能需求", 2)
    add_table(doc, ["編號", "功能需求", "完成方式"], [
        ["FR-01", "FSM State Table 編輯", "表格列可新增、清除、載入範例；Input/Output 使用 0/1 下拉選單"],
        ["FR-02", "Mealy / Moore 切換", "共用 Present State、Input、Next State、Output 四欄，圖形語意依模型切換"],
        ["FR-03", "State Encoding", "依狀態數 N 計算 ceil(log2 N) 並依出現順序編碼"],
        ["FR-04", "FF Equation", "支援 JK、T、D 與組合輸出"],
        ["FR-05", "Boolean Simplification", "以 prime implicants 與 covering 選擇產生 SOP"],
        ["FR-06", "K-Map", "最多四變數顯示格狀 K-Map，超過時退化為 truth table"],
        ["FR-07", "Circuit Diagram", "解析 expression 後繪製 NOT、AND、OR、FF 與 wiring"],
        ["FR-08", "State / Timing Diagram", "依 FSM 動態產生狀態轉移圖與數位波形"],
        ["FR-09", "成本推薦", "以 7404、7408、7432 package 數估算不同 FF 成本"],
        ["FR-10", "匯出與檢視", "Circuit SVG 支援 zoom、fullscreen 與 SVG export"],
    ], [900, 2500, 5960], font_size=9)
    add_heading(doc, "2.2 非功能需求", 2)
    add_bullets(doc, [
        "可攜性：不需要後端，下載三個主要檔案即可執行。",
        "可維護性：HTML、CSS、JavaScript 分離，功能以函式切分。",
        "可讀性：Input、Output1、Output2 使用不同淺色背景與獨立捲動區。",
        "正確性：Generate 流程含輸入驗證，並透過 smoke test 驗證主要輸出。",
        "可延伸性：布林 parser、gate renderer、timing simulator 均可繼續擴充。",
    ])

    add_heading(doc, "3. 系統架構與技術選擇", 1)
    add_figure(doc, architecture, "圖 1　系統整體架構")
    add_heading(doc, "3.1 前端技術", 2)
    add_table(doc, ["技術", "用途", "選用原因"], [
        ["HTML5", "頁面結構、控制項、表格與輸出區", "瀏覽器原生支援，部署簡單"],
        ["CSS3", "三欄式工作區、色彩、響應式與捲動", "不依賴框架即可精確控制版面"],
        ["JavaScript", "FSM 建模、化簡、模擬與事件處理", "可於使用者端即時計算"],
        ["SVG", "邏輯閘、電路線路、State/Timing Diagram", "向量格式清楚、可縮放且可匯出"],
        ["GitHub Pages", "靜態網站發佈", "免費、適合純前端專題"],
    ], [1400, 3500, 4460])
    add_heading(doc, "3.2 檔案結構", 2)
    add_table(doc, ["檔案", "責任"], [
        ["index.html", "定義 Input、Output1、Output2、工具列、Timing Simulator 與頁尾結構"],
        ["style.css", "控制三欄版面、表格、面板、波形、SVG 元件與響應式顯示"],
        ["script.js", "包含 FSM 計算、布林化簡、圖形生成、模擬、成本估算與匯出"],
        ["work/smoke-test.js", "以 fake DOM 驗證 Generate 後主要輸出是否存在"],
    ], [1900, 7460])

    add_heading(doc, "4. 完整製作流程", 1)
    add_figure(doc, workflow, "圖 2　Generate 與分析流程")
    add_heading(doc, "4.1 第一階段：建立介面骨架", 2)
    add_body(doc, "先建立 index.html、style.css 與 script.js，配置左側輸入、中間分析輸出、右側電路圖的三欄工作區。State Table 採可編輯表格，並將 Input/Output 限制為 0/1 下拉選單，以降低輸入錯誤。")
    add_heading(doc, "4.2 第二階段：FSM 資料模型", 2)
    add_body(doc, "readStateTableRows() 將每列轉換為 present、input、next、output 物件；buildFsmModel() 蒐集狀態與輸入集合，建立 stateEncoding 與 inputEncoding Map。若共有 N 個狀態，所需狀態位元數為 n = max(1, ceil(log2 N))。")
    add_heading(doc, "4.3 第三階段：Excitation 與方程式", 2)
    add_body(doc, "buildExcitationTable() 對每個 transition 比較目前位元 Q 與次態位元 Q+，建立 JK、T、D excitation。接著 buildFlipFlopEquations() 依使用者選擇建立各 FF input 的 minterm、zero 與 don't-care 集合。")
    add_table(doc, ["Q", "Q+", "J", "K", "T", "D"], [
        ["0", "0", "0", "X", "0", "0"],
        ["0", "1", "1", "X", "1", "1"],
        ["1", "0", "X", "1", "1", "0"],
        ["1", "1", "X", "0", "0", "1"],
    ], [1100, 1100, 1100, 1100, 1100, 1100], header_fill=LIGHT_GREEN)
    add_heading(doc, "4.4 第四階段：布林化簡", 2)
    add_numbers(doc, [
        "將 minterms 與 don't-cares 依 1 的數量分組。",
        "比較相鄰群組，僅一個 bit 不同時合併為含 '-' 的 implicant。",
        "重複合併直到無法再合併，取得 prime implicants。",
        "找出 essential prime implicants，並選擇能覆蓋剩餘 minterms 的組合。",
        "將 bit pattern 轉換成 SOP expression，例如 Q0'Q1X0 + Q0X0'。",
    ])
    add_heading(doc, "4.5 第五階段：圖形生成", 2)
    add_body(doc, "parseEquationToTerms() 將 SOP expression 拆解為 product terms 與 literals。帶有反相符號的 literal 產生 NOT gate；多個 literal 的 product term 產生 AND gate；多個 product term 再以 OR gate 合併。所有元件以 SVG path、line 與 text 動態建立，並以 routing channel 降低導線與 gate 重疊。")
    add_heading(doc, "4.6 第六階段：互動、模擬與部署", 2)
    add_body(doc, "完成 Generate 後，再加入 K-Map 切換、diagram zoom/fullscreen/export、State Diagram label collision avoidance、Timing Diagram input sequence simulation，以及 GitHub Pages 靜態部署。")

    add_heading(doc, "5. 核心演算法說明", 1)
    add_heading(doc, "5.1 State Encoding", 2)
    add_body(doc, "狀態依 State Table 首次出現順序加入集合，再依索引轉為固定寬度二進位。三個狀態 A、B、C 需要 2 bits，可分別編為 00、01、10。若 input 本身已是同寬二進位字串，系統直接採用；否則建立 input encoding。")
    add_heading(doc, "5.2 Mealy 與 Moore", 2)
    add_table(doc, ["比較項目", "Mealy", "Moore"], [
        ["Output 相依性", "Current State + Input", "Current State"],
        ["State Table", "每列包含 Present、Input、Next、Output", "同樣使用四欄，Output 代表該 state 的輸出"],
        ["State Diagram", "transition label 顯示 Input/Output", "node 內顯示 Z，transition 只顯示 Input"],
        ["Timing Output", "依當次 transition 取得", "依 current state 取得"],
    ], [2000, 3680, 3680])
    add_heading(doc, "5.3 K-Map", 2)
    add_body(doc, "K-Map 依 Gray code 排列 row/column，cell 顯示 0、1 或 X。化簡式覆蓋到的格子會加上框線，使畫面中的圈選概念與 simplified expression 一致。當變數超過四個時，為避免 K-Map 過度膨脹，系統改以 truth table 呈現。")
    add_heading(doc, "5.4 Flip-Flop IC Package 推薦", 2)
    add_body(doc, "系統以化簡後 equation 估算 NOT、2-input AND、2-input OR 數量，再換算常見 TTL IC package。推薦先比較 package 總數；若相同，再比較 2-input gate equivalent，以避免只看 gate 種類而忽略封裝容量。")
    add_table(doc, ["IC", "功能", "每 package 容量", "估算規則"], [
        ["7404", "NOT", "6 gates", "反相 literal 數 / 6，向上取整"],
        ["7408", "2-input AND", "4 gates", "n-input AND 以 n-1 個 2-input AND 串接"],
        ["7432", "2-input OR", "4 gates", "m 個 product terms 以 m-1 個 OR 串接"],
    ], [1400, 2100, 2100, 3760], header_fill=LIGHT_GREEN)

    add_heading(doc, "6. 使用者介面與完整功能介紹", 1)
    add_heading(doc, "6.1 Input 區", 2)
    add_table(doc, ["功能", "操作方式", "系統反應"], [
        ["Model Type", "選擇 Mealy 或 Moore", "切換 state diagram 與 timing output 語意"],
        ["Flip-Flop Type", "選擇 JK、T、D 或全部", "產生相對應 equation 與 K-Map"],
        ["State Table", "輸入 Present State、Input、Next State、Output", "建立目前 FSM transition model"],
        ["Add Row / Clear", "新增或清空資料列", "即時更新可輸入表格"],
        ["Load Example", "載入 A/B/C 狀態範例", "便於快速展示 Generate 流程"],
        ["State Bit Prefix", "修改 Q 等變數前綴", "更新 Q0、Q1 等 state variable 名稱"],
    ], [2200, 3100, 4060])
    add_heading(doc, "6.2 Output1 分析區", 2)
    add_bullets(doc, [
        "State Variables / Encoding：顯示 state bits、state encoding 與 input encoding。",
        "Flip-Flop Input Equations：依 FF 與 state bit 列出 simplified equations。",
        "Flip-Flop Recommendation：比較 JK、T、D 的 IC package 成本並標示 Recommended。",
        "K-Map：使用左右箭頭切換每個 FF input 的 K-Map。",
        "State Diagram：以節點與曲線箭頭呈現 transition；自動配置 label 並避免重疊。",
    ])
    add_heading(doc, "6.3 Output2 圖形與模擬區", 2)
    add_bullets(doc, [
        "Sequential Circuit Diagram：以 input rails、NOT/AND/OR gates、Flip-Flops、CLK bus 與 outputs 組成完整 SVG schematic。",
        "Zoom In / Zoom Out：預設 fit 全圖，放大後可在面板內水平與垂直捲動。",
        "Fullscreen：將 circuit panel 切換為全螢幕檢視。",
        "SVG Export：下載目前生成的 gate-level circuit diagram。",
        "Timing Diagram Simulator：輸入 101101 或逗號／空格分隔 sequence，模擬 transition 並繪出 CLK、X、Q0/Q1...、Z 波形。",
    ])
    add_callout(doc, "Timing 初始條件", "模擬器以 State Table 中第一個出現的 state 為 initial state；若某個 cycle 找不到 current state/input 對應的 transition，會停止並顯示錯誤。", LIGHT_PURPLE)

    add_heading(doc, "7. 電路圖 SVG 生成與配置", 1)
    add_heading(doc, "7.1 Boolean Parser", 2)
    add_body(doc, "parser 先移除空白並以 '+' 切開 sum terms，再依變數名稱長度由長到短辨識 literal，避免 Q1 與 Q10 等名稱被錯誤切割。每個 literal 記錄 name 與 inverted，形成可供 renderer 使用的結構。")
    add_heading(doc, "7.2 Gate 形狀", 2)
    add_table(doc, ["元件", "SVG 表示", "生成條件"], [
        ["NOT", "三角形 path + output bubble", "literal 帶有 '"],
        ["AND", "D 型半圓 path", "product term 含兩個以上 literals"],
        ["OR", "標準 OR 曲線 path", "expression 含兩個以上 product terms"],
        ["Flip-Flop", "固定尺寸 block + pin labels", "依目前選擇顯示 JK、T 或 D"],
        ["Wire", "水平／垂直 SVG path", "input rails、gate pins、FF input/output、CLK"],
    ], [1500, 3100, 4760])
    add_heading(doc, "7.3 Layout 策略", 2)
    add_bullets(doc, [
        "Input rails 固定置於上方，每個 equation 只取用需要的 signal。",
        "Vertical taps 使用不同 x channel，降低同方向導線重疊。",
        "NOT、AND、OR 與 FF 使用分區座標，gate input 先進 routing channel 再接 pin。",
        "FF 移至右側獨立區，Q output 連到最右側；Q' 只畫短線。",
        "CLK 使用底部水平 bus，再垂直接到每個 FF。",
        "SVG viewBox 會依 equations 數量增加高度，預設以 100% fit 顯示。",
    ])

    add_heading(doc, "8. 測試與驗證", 1)
    add_heading(doc, "8.1 測試策略", 2)
    add_body(doc, "專案使用 Node.js fake DOM 執行 smoke-test.js，模擬按下 Generate 並檢查 status、encoding、equation、K-Map、SVG gate、rails、FF block 與 viewBox 是否生成。此外，開發過程針對 D-only、Mealy/Moore state diagram、IC recommendation、timing simulator 與 zoom fit 進行額外測試。")
    add_table(doc, ["測試項目", "預期結果", "結果"], [
        ["JavaScript syntax", "node --check script.js 無語法錯誤", "通過"],
        ["Generate smoke test", "主要分析與 SVG 輸出存在", "通過"],
        ["D Flip-Flop", "只選 D 時產生 D0/D1，不混入 J/K", "通過"],
        ["Mealy / Moore", "transition/node output 標示不同", "通過"],
        ["IC package recommendation", "表格包含 7404/7408/7432 與推薦", "通過"],
        ["Timing simulation", "依 sequence 更新 table model 與 waveform", "通過"],
        ["Diagram zoom", "預設 100% fit，按 + 後變為 115%", "通過"],
        ["State table columns", "Mealy 使用 Present/Input/Next/Output 四欄", "通過"],
    ], [2500, 5000, 1860], header_fill=LIGHT_GREEN)
    add_heading(doc, "8.2 錯誤處理", 2)
    add_bullets(doc, [
        "沒有有效 State Table row 時拒絕 Generate。",
        "Present State、Input 或 Next State 缺少時指出資料列編號。",
        "Timing simulation 找不到 transition 時指出 cycle、state 與 input。",
        "尚未 Generate circuit 時按 SVG export，顯示錯誤狀態。",
        "超過四變數的 K-Map 改用 truth table，避免不可讀的格狀圖。",
    ])

    add_heading(doc, "9. GitHub 與網站部署", 1)
    add_numbers(doc, [
        "在 GitHub 建立 public repository，不預先加入 README。",
        "於專案資料夾執行 git init、git add .、git commit。",
        "將 branch 設為 main，加入 remote origin 後 push。",
        "Repository Settings > Pages 選擇 Deploy from a branch。",
        "Branch 選 main、資料夾選 /(root)，等待 GitHub Pages 發佈。",
        "日後修改後執行 git add .、git commit -m '訊息'、git push 即可更新網站。",
    ])
    add_callout(doc, "部署條件", "本專案為純靜態網站，index.html、style.css 與 script.js 位於 repository root，因此可直接使用 GitHub Pages。Custom domain 並非必要。", LIGHT_BLUE)

    add_heading(doc, "10. 專題成果與限制", 1)
    add_heading(doc, "10.1 完成成果", 2)
    add_bullets(doc, [
        "完成由 State Table 到 Gate-level Circuit 的端到端自動化。",
        "同一份 FSM 可比較 JK、T、D 三種實作。",
        "分析結果同時包含方程式、K-Map、State Diagram、Timing Diagram 與成本推薦。",
        "系統可直接於瀏覽器執行並公開部署。",
    ])
    add_heading(doc, "10.2 目前限制", 2)
    add_bullets(doc, [
        "IC package 成本為邏輯閘封裝估算，尚未納入 Flip-Flop IC 本身、propagation delay、fan-out 與功耗。",
        "Gate-level auto-routing 採規則式 channel placement，複雜大型 FSM 仍可能需要更進階的 graph routing。",
        "State encoding 目前採依序 binary encoding，尚未比較 Gray、one-hot 或最佳化 encoding。",
        "Timing simulator 以理想數位波形呈現，不含 setup/hold、clock skew 與 gate delay。",
    ])
    add_heading(doc, "10.3 未來改進", 2)
    add_bullets(doc, [
        "加入 one-hot、Gray 與自動最佳 state assignment 比較。",
        "加入 propagation delay 與 critical path 分析。",
        "提供 State Diagram、Timing Diagram 的 SVG/PNG 匯出。",
        "加入專案儲存、JSON 匯入／匯出與可重現範例。",
        "使用圖論 placement/routing 演算法改善大型 circuit schematic。",
        "加入完整單元測試，覆蓋 Boolean minimization 的 edge cases。",
    ])

    add_heading(doc, "11. 結論", 1)
    add_body(doc, "本專題成功將循序電路設計中的資料輸入、狀態編碼、Flip-Flop excitation、布林化簡與圖形輸出整合到單一網頁系統。系統不只提供答案，也透過 K-Map、State Diagram、Timing Diagram 與 gate-level schematic 呈現設計推導過程，適合作為數位邏輯課程的學習與展示工具。")
    add_body(doc, "透過純前端架構與 GitHub Pages 部署，使用者可在不安裝額外軟體的情況下使用。此專題亦證明 HTML、CSS、JavaScript 與 SVG 足以建立具有演算法、模擬與 CAD 視覺化能力的互動式工程工具。")

    add_heading(doc, "附錄 A：快速操作流程", 1)
    add_numbers(doc, [
        "選擇 Mealy 或 Moore Model。",
        "選擇 JK、T、D 或 JK + T + D。",
        "在 State Table 輸入 Present State、Input、Next State、Output。",
        "按 Generate 產生 encoding、equations、recommendation、K-Map、state/circuit diagrams。",
        "在 Output2 輸入 timing sequence 並按 Simulate。",
        "使用 +、-、Fullscreen 檢視 circuit，或按 SVG 匯出。",
    ])
    add_heading(doc, "附錄 B：主要 JavaScript 函式對照", 1)
    add_table(doc, ["模組", "主要函式", "用途"], [
        ["FSM", "buildFsmModel()", "建立 states、inputs 與 encoding"],
        ["Excitation", "buildExcitationTable()", "計算 JK、T、D transition requirements"],
        ["Equation", "buildFlipFlopEquations()", "建立每個 FF input 的布林函數"],
        ["Simplification", "simplifyBoolean()", "產生 prime implicants 與 SOP"],
        ["K-Map", "renderKmapViewer()", "建立可切換 K-Map"],
        ["State Diagram", "renderStateDiagram()", "建立節點、transition 與 label collision avoidance"],
        ["Timing", "simulateFsmSequence()", "依 input sequence 執行 FSM"],
        ["Circuit", "renderDiagram()", "建立 gate-level SVG schematic"],
        ["Cost", "estimateEquationSetPackageCost()", "估算 IC package 並推薦 FF"],
        ["Export", "exportCircuitSvg()", "下載 circuit SVG"],
    ], [1700, 3300, 4360], font_size=9)

    doc.core_properties.title = "Sequential Circuit Design Automation System 專題製作報告書"
    doc.core_properties.author = "1140501 趙昱翔"
    doc.core_properties.subject = "FSM 循序電路設計自動化系統"
    doc.core_properties.keywords = "FSM, Sequential Circuit, JK Flip-Flop, T Flip-Flop, D Flip-Flop, K-Map, SVG"
    doc.save(OUT)
    return OUT


if __name__ == "__main__":
    print(build_report())
