# Projeto de gabaritos (templates/jigs) para costura programada: regras de projeto e fabricação

> Research method note: web search only. Page fetching was blocked in this session for every host tried (hoshima-int.com, alibaba.com, download.brother.com, zjtextile.com.cn, news.sewworld.com), so all findings below come from search-result snippets and summaries, not full-page reads. Numbers should be confirmed against the original documents (especially the Brother BAS-300G processing diagram, the JUKI PS-700/PS-800 manuals and the Zhejiang T/ZFB standard) before they become hard-coded defaults. Items marked "Inference" are engineering judgement, not sourced facts.

## 1. Template construction (layers, materials, thicknesses, anti-slip, clamping)

### Takeaway
The industry-standard template is a hinged multi-layer plastic sandwich, usually two plates (top + bottom) and sometimes three. PVC rigid sheet is the dominant material in Chinese garment/footwear template work. Common sheet thicknesses are 0.5 / 1.0 / 1.5 / 2.0 mm, with roughly 3 mm total stack height. Sandpaper strips are glued along both sides of the slot on the faces that touch the material.

### Cited Findings
- An acrylic sewing template is described as "a multi-layer clear plastic fixture that clamps garment parts in the right position and order". Its parts include the sewing slot, a hinge and anti-slip strips. — [Hoshima: Acrylic Sewing Templates](https://hoshima-int.com/acrylic-sewing-template-design-and-making.html) (via search summary)
- Garment-template PVC sheet comes in 0.5, 1.0, 1.5, 2.0, 2.5 and 3.5 mm. Main template members commonly use 1.0, 1.5 or 2.0 mm PVC. When a template has three or more layers, 1.0 mm PVC is common. Insert plates, presser plates and core strips use 0.5 or 1.0 mm. — [知乎 服装模板技术大全](https://zhuanlan.zhihu.com/p/462691076)
- A patent example uses three layers: top and bottom 1–1.5 mm, middle layer 0.5 mm. — [CN103015053A](https://patents.google.com/patent/CN103015053A/zh)
- JUKI PS-700 (template sewer) manual: the presser-foot height is 3 ± 0.2 mm, and the recommended template (upper + lower plates combined) thickness of 3 mm is the assumed adjustment value ("推荐模板(上下2块的合计厚度为3mm)是预想的调整值"). — [JUKI PS-700 使用说明书](https://www.juki.co.jp/industrial_j/download_j/manual_j/ps700/menu/ps700/pdf/instruction_cs.pdf); see also [JUKI PS-800-12080](https://www.juki.co.jp/industrial_j/download_j/manual_j/ps800_12080/ps800-12080%20series/menu/ps800-12080/pdf/instruction_cs.pdf)
- Brother BAS-300 series: the standard feed plate is t = 1 mm per one series guide. The BAS-300G-484 manual gives a recommended feed-plate thickness of 1.5 mm. These two sources differ by machine variant. — [Brother BAS-300 Series catalogue](https://www.supsew.com/download/Brother/Brother%20BAS-300%20Series%20Programmable%20electronic%20pattern%20sewer%20with%20cylinder%20bed.pdf); [Brother BAS-300G-484 manual](http://download.brother.com/pub/com/ism/pdf/300g484_in.pdf)
- PVC garment-template sheet suppliers list 0.5–1.5 mm. Another lists 0.05–6.0 mm. A template supplier says the correct thickness depends on ply count, fabric thickness and the machine clamp height, so the machine specification should be the reference. — [HSQY PVC garment template sheet](https://www.hsqy-plasticgroup.com/PVC-Garment-Template-Sheet-for-Pattern-Making-pd48697404.html); [Wallis Plastic](https://www.wallisplastic.com/customized-pvc-rigid-sheet-for-cutting-clothing-model-garment-templates.html); [Alibaba product insights](https://www.alibaba.com/product-insights/sewing-template-plastic.html)
- Template cutting machines are typically rated for acrylic/PVC 1–3 mm. — [知乎 服装模板技术大全](https://zhuanlan.zhihu.com/p/462691076); [Xinbopai template cutter](https://xinbopai.en.made-in-china.com/product/lmUrhjouuERG/China-Large-Area-Sewing-Template-Panel-Cutter-for-PVC-Sheet-Acrylic-Sheet.html)
- A vendor claims PVC costs about 50% of acrylic (vendor claim, treat with caution). — [知乎 服装模板技术大全](https://zhuanlan.zhihu.com/p/462691076)
- **Anti-slip:** sandpaper strips 0.4 cm (4 mm) wide are glued on both sides of the slot, on the face that contacts the cut piece, to increase friction. Most fabrics use sandpaper. Alternatives are anti-slip pads or double-sided tape in the slot area of the upper and lower plates, or locating pins inserted at suitable positions. — [服装模板技术 第10章 第三节 (QQ阅读)](https://m.iplay.qq.com/read/1032012098/10); [sewworld 服装模板知识](https://news.sewworld.com/detail-97904.html)
- Multi-layer templates must be bonded accurately so that the slots and matching edges line up across all plates. — [T/ZFB 缝制模板工艺要求 冲锋衣 – 编制说明](http://zjtextile.com.cn/upload/file/20241209/6386933548149404219113063.pdf)
- Machines can identify templates by barcode and switch the sewing program automatically. Some have pneumatic template couplings for fast changeover (e.g. Lanmax LM-1390G-HL / LM-8040G-HL, sold for footwear and insoles in Brazil). — [Lanmax LM-1390G-HL](https://lanmax.com.br/produto/costura-programada-gabarito-inteligente-lm-1390g-hl/); [Lanmax LM-8040G-HL](https://lanmax.com.br/produto/costura-programada-escaneamento-de-gabarito-lm-8040g-hl/)

### Inferences
- Reasonable app defaults: two plates of 1.5 mm each (3.0 mm total, matching JUKI's assumed value), with presets for 1.0 + 1.0 (thin leather/textile) and 2.0 + 1.0 or 2.0 + 2.0 (thick leather, with a note to re-adjust presser-foot height). Thickness should be a user/machine parameter, not a constant.
- Hinge: industrially, the two plates are joined along one long edge (usually the edge opposite the operator or the clamp side) with strong adhesive tape, or with a separate PVC/fabric hinge strip. No numeric source was found. The app should leave a hinge margin of about 10–20 mm along one edge, kept free of slots, and could draw a hinge line on its own layer.
- The sandpaper strip width (4 mm) implies the plate needs at least about 4–5 mm of solid material on each side of the slot to glue the strip.
- PVC versus acrylic: PVC is cheaper, tougher (does not crack at slot ends) and is CNC/knife-cut. Acrylic is laser-cut and transparent but brittle. Polycarbonate and FR4/epoxy plates are used for long-life templates; aluminium is used for clamp frames. Sources found here did not quantify this.

### Gaps
- No source found giving numeric hinge design (tape width, hinge gap).
- No footwear-specific source (SATRA, IBTeC, SENAI) on template construction was reachable.
- Polycarbonate/FR4/aluminium template use was not confirmed with citable sources.

## 2. Needle slot (groove) design: width, edge distance, slot ends, bridges, parallel seams

### Takeaway
Slot width is set by the presser-foot outside diameter, not by the needle: slot width = foot OD + clearance. The only explicit numeric example (Brother) is foot OD 4 mm → groove 5 mm, i.e. about +1 mm total (+0.5 mm per side). Slots should run 3–5 mm past the seam start/end so the foot has room. Islands inside closed seams must stay connected to the plate by uncut bridges. No published bridge-width rule specific to sewing templates was found.

### Cited Findings
- The slot is the needle path plus presser-foot clearance, and its width is set by the machine's presser foot. The slot must be identical on every layer and match the seam file. — [Hoshima](https://hoshima-int.com/acrylic-sewing-template-design-and-making.html) (search summary)
- Brother BAS-311/326 series: "When the outside diameter of presser foot A is 4 mm, the cassette plate groove width is processed to 5 mm". In another passage, when making a clamp from the supplied parts, the cassette plate groove width should be 5 mm. — [Brother BAS-300 Series catalogue](https://www.supsew.com/download/Brother/Brother%20BAS-300%20Series%20Programmable%20electronic%20pattern%20sewer%20with%20cylinder%20bed.pdf)
- The Brother BAS-300G-484 parts book lists a "feed plate spacer 2.5" and a "needle hole plate, 3". These are part names, not confirmed groove widths. — [BAS-300G-484 parts book](https://www.brother-usa.com/-/media/files/ism/manuals/bas-electronic-programmable-sewing-machines/bas-300g484sf/parts-book/bas-300g484sf-parts-book.pdf)
- The Brother BAS-300G-484 manual contains a "work clamp processing diagram" and "feed plate processing diagram" (section on processing work clamps and feed plate to match the sewing pattern). The left and right clamps are symmetrical. The numeric values were not captured. — [BAS-300G-484 manual](http://download.brother.com/pub/com/ism/pdf/300g484_in.pdf); [manualslib copy](https://www.manualslib.com/manual/447347/Brother-Bas-300g-484-484sf.html)
- Zhejiang group standard T/ZFB (sewing templates, outdoor jackets): determine the seam line from the production pattern (net seam usually 5 mm). Draw the slot edges at a 4–8 mm slot spacing ("以4 mm～8 mm 槽距绘制槽边缘"). Leave an extra 3–5 mm of slot at the ends for the presser foot ("留出多余槽头3 mm～5 mm，给压脚留出适当空间"). Confirm the template machine model and consider its safety distance and sewing range when setting the space from the slot to the template's upper edge. — [T/ZFB 编制说明](http://zjtextile.com.cn/upload/file/20241209/6386933548149404219113063.pdf)
  - Interpretation flag: "4–8 mm 槽距" is most likely the slot width (garment template machines use wider feet), but it could mean the distance from the seam line to the slot edge. Brother's 5 mm and the 4–8 mm figure are in the same range.
- Design must account for the presser-foot diameter and working area ("要照顾压脚的直径大小和工作面积"). — [sewworld 服装模板知识](https://news.sewworld.com/detail-97904.html) / [QQ阅读 服装模板技术](https://m.iplay.qq.com/read/1032012098/10)
- Hand-cutting cannot produce slots under 2 mm wide, so slots are machine-cut. — [知乎 服装模板技术大全](https://zhuanlan.zhihu.com/p/462691076)
- The most common cause of needle strikes on the template is a template drawn separately from the seam file, or a slot too narrow for the presser foot. — [Hoshima](https://hoshima-int.com/acrylic-sewing-template-design-and-making.html) (search summary)
- Bridges: the only number found is a generic laser stencil rule, "minimum bridge for acrylic: 1.5–2 mm". It is not from a sewing-template source. — cited in search summary of [stencilvector 模板材料指南](https://stencilvector.com/zh/blog/stencil-materials-pet-wood-acrylic-metal)

### Inferences (suggested app rules, to be validated)
- `slot_width = presser_foot_OD + 2 × clearance`, with clearance about 0.5 mm per side (Brother example). Typical results: foot OD 2–3 mm (fine footwear feet) → slot 3–4 mm; foot OD 4 mm → 5 mm; garment feet → up to 8 mm (T/ZFB). Expose foot OD and clearance as machine-profile parameters. The user's suggested 2.5–4 mm range fits small footwear feet.
- Slot centreline = seam path exactly (same file, same origin). The app should generate slots by offsetting the stitch polyline ±slot_width/2, never from a separately drawn contour.
- Slot ends: extend each open seam by 3–5 mm tangentially past the first/last stitch, then close with a round end (radius = slot_width/2). The round end avoids stress cracks in acrylic and matches a round router bit.
- Closed seams (e.g. around a logo or an eyelet panel) would cut out an island. Leave 1–3 bridges at least about 3–5 mm wide in the plate, placed where the program can do a jump/trim, or where the seam is not sewn. Alternatively, keep the island attached via the other plate (top island held by the bottom plate, and vice versa) so the seam stays fully open. The 1.5–2 mm generic bridge minimum is too fragile for PVC under clamp force (inference).
- Parallel seams (twin stitching or decorative rows): if the row spacing is less than slot_width + about 3 mm of web, merge them into one wide slot. Otherwise keep separate slots with at least a 3 mm web.
- Minimum distance from slot edge to the outer contour of the cut piece / pocket: at least the sandpaper strip width (4 mm) of solid material holding the piece, plus margin.

### Gaps
- No confirmed numeric minimum slot-to-piece-edge distance for footwear.
- No published bridge width or spacing rule for sewing templates.
- The Brother processing-diagram dimensions could not be read (fetch blocked).

## 3. Positioning: template on the machine, pieces in the template, identification, engraving

### Takeaway
Templates locate on the machine through the machine's clamp/holder (pneumatic clamp rails or pin/hook couplings, depending on brand). Programs are linked by barcode or another identifier on the template. Inside the template, leather pieces are positioned by the pocket outline, locating pins and reference/engraved marks.

### Cited Findings
- Barcode scanning automatically selects the sewing program for the mounted template. A pneumatic coupling allows quick template change. — [Lanmax LM-1390G-HL](https://lanmax.com.br/produto/costura-programada-gabarito-inteligente-lm-1390g-hl/); [Lanmax LM-8040G-HL](https://lanmax.com.br/produto/costura-programada-escaneamento-de-gabarito-lm-8040g-hl/)
- Locating pins are inserted at suitable positions in the template to fix the fabric ("在合适的位置插上定位针"). — [sewworld 服装模板知识](https://news.sewworld.com/detail-97904.html)
- Footwear upper jig patent: a pin-pattern template is placed on the jig, the textile is attached with pins, and guide pins aligned with apertures in the template set the position. — [US patent 10575595 "Adjustable jig"](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/10575595)
- Footwear template sewers commonly have sewing areas of 450×300, 600×400, 300×200 or 400×250 mm (vendor data). — [chinajinyuelai](http://www.chinajinyuelai.com/product/7389.html); [qxshangpeng](http://qxshangpeng.com/huayangji.htm); [bj-wxhx](https://www.bj-wxhx.com/cp-info.php?classID=2&id=17)
- An existing open-source tool (this project, pesponto-borges) generates DST + template DXF, tested on a Tecneo TC-3520 with a 350 × 200 mm panel. Its flow is pieces → table fit/simulation → export DST, template DXF and a 1:1 sheet. — [GitHub pesponto-borges](https://github.com/lucasmonteirodesouzaborges-rgb/pesponto-borges)

### Inferences
- The app should hold a machine profile with: sewing area, template outer size, position and diameter of the locating holes/slots for the machine's clamp pins, a clamp/no-cut zone, an origin offset from template holes to needle home, and a barcode/label zone.
- The piece pocket in the top plate should be the piece outline plus about 0.5 mm clearance. Alternatively, no pocket is cut, and the piece outline is engraved (score line) on the bottom plate as a reference mark (marca de referência). Small through-holes (about 1–2 mm) at notch positions let the operator align the piece's notches (piques).
- Engrave on the plate: model, size, piece name, left/right, program number and barcode area, on a separate engrave layer.

### Gaps
- No manufacturer-specific pin spacing or clamp geometry was found (Tecneo, Brother, JUKI, Mitsubishi). These must come from the machine manual or by measuring the user's machine.
- RFID use was not confirmed by any source found.

## 4. Laser vs CNC router cutting; kerf; DXF layer conventions

### Takeaway
Acrylic is laser-cut (CO2). PVC must not be laser-cut because it releases chlorine/HCl, so it is cut by CNC router or oscillating knife on dedicated template cutters. Kerf is machine-specific and should be measured. Cut order is inner features first, outer contour last.

### Cited Findings
- Laser cutting PVC releases chlorine-based fumes that are harmful and damage the laser. PVC should be cut on a CNC router or saw. — [plastic-depot: CNC routing vs laser cutting plastic](https://plastic-depot.com/cnc-routing-vs-laser-cutting/); [calsakplastics](https://calsakplastics.com/2026/04/08/cnc-routing-vs-laser-cutting-for-plastic-how-to-choose/)
- A Chinese template source says laser-cut PVC edges are smooth but produce HCl gas and need extraction, and that traditional lasers only cut acrylic. — [知乎 服装模板技术大全](https://zhuanlan.zhihu.com/p/462691076). This conflicts with the Western sources above: Chinese template shops do sometimes laser PVC with extraction, but it is not recommended.
- Milling-cutter (router) template machines cut slot widths set by the tool, e.g. "0.3, 0.4, 0.6" (units ambiguous in source, probably cm, i.e. 3/4/6 mm, since hand-cutting can't go below 2 mm). Laser cutting is "line cutting". — [知乎 服装模板技术大全](https://zhuanlan.zhihu.com/p/462691076)
- A patent describes a CNC sewing machine with an integrated template slotting device (motor + milling cutter), showing that slots are commonly milled. — [CN203514001U](https://patents.google.com/patent/CN203514001U/zh)
- For a router, tool diameter = slot width is the standard straight-flute practice. Small (3–6 mm) cutters are used for fine slotting. — [baidu b2bwiki 托盘开槽](https://b2bwiki.baidu.com/article/710997562344816643)
- Routers leave burrs and radiused internal corners. Lasers give sharp corners but heat-affected edges. — [plastic-depot](https://plastic-depot.com/cnc-routing-vs-laser-cutting/)
- Kerf varies with material, thickness, speed and power. LightBurn kerf offset moves the beam half the kerf outward for outside cuts and inward for inside cuts. Measure it with LightBurn's Test KerfOffset. — [LightBurn Test KerfOffset](https://docs.lightburnsoftware.com/2.1/Guides/Test-KerfOffset/); [LightBurn forum: Kerf offset clarification](https://forum.lightburnsoftware.com/t/kerf-offset-clarification/162137); [Thunder Laser: Understanding kerf](https://support.thunderlaserusa.com/portal/en/kb/articles/understanding-kerf)
- Cut order for acrylic: inner holes first, outer contour last. If inner cuts are moved to their own layer, LightBurn treats them as "outer" on that layer and the offset direction flips, so put the outer contour on a separate layer without offset. — [GWK laser acrylic guide](https://www.gwklaser.com/how-to-laser-cut-acrylic.html); [LightBurn forum](https://forum.lightburnsoftware.com/t/kerf-offset-clarification/162137)
- The 0.1–0.2 mm kerf figure was not confirmed for 3 mm acrylic in the sources found. A generic tongue-and-groove guide adds 0.1–0.2 mm for kerf. — [Handyloom](https://handyloom.com/laser-cut-tongue-groove-joints/)
- Template CAD outputs PLT to template cutters (GetonAgain), or drives a template laser cutter for cutting and engraving (Richpeace). — [GetonAgain](https://www.raiseagaintech.com/CAD_Software/garment_CAD/458.html); [Richpeace AutoSew CAD](https://www.richpeace.com/autosew_ad-show-457.html)

### Inferences (suggested DXF convention for the app)
- Export closed polylines only (LWPOLYLINE, units mm, $INSUNITS = 4), 1:1, with no blocks and no splines (convert to polylines or arcs), for RDWorks/LightBurn compatibility.
- Layers with distinct ACI colours (LightBurn maps DXF colours to its colour layers):
  - `CORTE_INTERNO` (slots, pockets, pin holes): red (1), cut first
  - `CORTE_EXTERNO` (plate outline): blue (5), cut last
  - `GRAVACAO` (labels, reference marks, piece outlines as score): black/white (7), engrave/score
  - `REFERENCIA` (seam path, machine area, clamp zone): non-printing, e.g. grey (8), excluded from output
  - One DXF per plate (top/bottom), or the plates nested side by side with a mirrored bottom plate when needed.
- Let the user pick "kerf compensation in app" (offset geometry by kerf/2) or "compensate in LightBurn" (export nominal). Never both. Default to nominal export with a note, since LightBurn/RDWorks have their own offset.
- For a CNC router, slot width should be a multiple of available bits (e.g. 3, 4, 5 mm). Internal corners get a radius ≥ bit radius automatically.

### Gaps
- No verified numeric kerf for CO2 on 1.5–3 mm acrylic. It has to be measured per machine.
- No source on lead-in conventions for template slots specifically.

## 5. Common mistakes, quality checks, testing

### Takeaway
Most failures come from geometry mismatch between the template and the stitch file (needle or foot strikes the slot edge), slots too narrow for the foot, and pieces sliding. The standard defences are a common origin, slot width set by foot OD, sandpaper or pins, and a dry run before sewing leather.

### Cited Findings
- Needle hitting the template is usually caused by a template drawn separately from the seam file, or a slot too narrow for the presser foot. All layers should be drawn from the seam file on a common origin. — [Hoshima](https://hoshima-int.com/acrylic-sewing-template-design-and-making.html) (search summary)
- Template too thick can jam the foot. Template too thin can ride up (quilting-template context, analogous). — search summary referencing [gadgetsfeed acrylic template guide](https://gadgetsfeed.com/how-to-choose-the-right-acrylic-quilting-template-for-your-project/)
- Presser-foot height is calibrated for a 3 mm total template on JUKI PS-700. Different thickness requires readjustment. — [JUKI PS-700](https://www.juki.co.jp/industrial_j/download_j/manual_j/ps700/menu/ps700/pdf/instruction_cs.pdf)
- Laser-cutting tip: multiple light passes reduce heat build-up and warping (plywood context). — [Tinkercademy](https://tinkercademy.com/blog/2019/laser-cutting-for-dummies/)
- Measure actual sheet thickness with calipers, because a thickness mismatch is a common cause of fitting problems. — [Handyloom](https://handyloom.com/laser-cut-tongue-groove-joints/)

### Inferences (checklist the app can automate)
- Automatic checks:
  - every stitch point lies within the slot with ≥ foot_OD/2 + clearance to the slot edge
  - slot overrun 3–5 mm at both ends
  - minimum web between slots ≥ 3 mm
  - no unsupported islands (flood-fill check), or bridges present
  - all geometry within the machine sewing area and outside clamp no-go zones
  - top and bottom slots identical (mirrored correctly for the bottom plate if it is cut face-down)
  - minimum distance from slot to plate outline
- Shop test procedure (common practice, not sourced): print a 1:1 paper sheet and overlay it on the plate. Run the machine in dry-run/trace mode without thread and needle-down to confirm the path stays in the slot. Then do a paper or scrap-leather test with thread and check stitch position relative to piece edges. Only then use production leather.
- Warping: thin PVC (≤ 1 mm) and large plates warp. Use thicker plates for large templates, store flat, and avoid laser overheating.
- Thread catching: deburr router-cut slot edges, and avoid sandpaper reaching into the slot edge.

### Gaps
- No reachable SATRA/IBTeC/SENAI document on footwear template QC.
- No manufacturer document describing an official dry-run test procedure for templates was retrieved.

## 6. How professional software automates template generation

### Takeaway
Commercial template CAD (Richpeace AutoSew, GetonAgain AutoSew, Chinese template systems) lets the user pick seam lines and automatically generates slots with set width and start/end extensions. It outputs both the sewing program and the cutting/engraving file for template cutters or lasers. Auto-bridges and auto-pins are not documented in what was found.

### Cited Findings
- Richpeace AutoSew CAD: select the sewing lines needing slots and set slot width, start/end points, stitch parameters, repeat and stitch length. It outputs a sewing data file for the template machine, generates the template, and sends it to a template laser cutter for cutting and engraving (vendor claims). — [Richpeace AutoSew CAD](https://www.richpeace.com/autosew_ad-show-457.html)
- GetonAgain AutoSew CAD combines pattern design, marker/nesting, template design and slot opening, and exports PLT directly to a template cutter for PVC sheets. — [GetonAgain](https://www.raiseagaintech.com/CAD_Software/garment_CAD/458.html)
- The seam is designed in pattern CAD and exported as PLT/DXF to the machine. The template slot has to match that file. — [Hoshima](https://hoshima-int.com/acrylic-sewing-template-design-and-making.html) (search summary)
- Some machines integrate a milling unit to slot templates on the sewing machine itself. — [CN203514001U](https://patents.google.com/patent/CN203514001U/zh)

### Inferences
- The minimum automation for the web app, matching commercial tools:
  1. slot = offset of the stitch path by the machine profile's foot parameters, with end extension
  2. identical top/bottom slots (bottom plate mirrored if needed)
  3. island detection with automatic bridges at jump/trim points
  4. plate outline from the machine profile (clamp model + margins)
  5. holes for the machine's locating pins plus optional piece-locating pins/notch holes
  6. engraving of labels and barcode area
  7. layered DXF per plate
  8. a 1:1 PDF for paper testing

### Gaps
- No public documentation found on auto-bridge or auto-pin algorithms in commercial software.
- Template-design sections of JUKI/Brother/Mitsubishi PC software (e.g. Brother PS-300B, JUKI PM-1) were not retrieved.
