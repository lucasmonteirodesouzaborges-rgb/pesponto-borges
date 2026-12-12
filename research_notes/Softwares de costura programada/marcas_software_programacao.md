# Programming / pattern-design software of the major industrial pattern (template) sewing machine brands

Research method note: research done 2026-12-12 with web search. Direct page fetching was blocked in this session for industrialsewingmachine.global.brother, www.juki.co.jp and partner.duerkopp-adler.com, so findings come from search-result extracts of the manufacturer PDFs and pages listed below. They were not read in full. Before relying on exact menu names, open the PDFs in a browser. Most useful primary documents to read in full:
- Brother PS-300B user manual (PDF): https://www.brother-usa.com/-/media/files/ism/manuals/programming-software/ps300b-programming-software-user-manual.pdf ; command table on ManualsLib p.102: https://www.manualslib.com/manual/441819/Brother-Ps-300b.html?page=102 ; brochure: http://download.brother.com/pub/com/ism/pdf/ps300b.pdf ; v2.50 new features: https://industrialsewingmachine.global.brother/-/media/ap2/ism/upgrade-program-file/ps300b_v250_new_feature_en.pdf
- Brother BAS-H series programmer manual: http://www.brother.com/pub/ism/pdf/bash_programmer.pdf
- JUKI PM-1 brochure: https://www.cosmaport.com/wp-content/uploads/2022/04/pm1.pdf ; https://www.busche-online.de/wp-content/uploads/2021/06/PM-1_Ver.2.pdf ; JUKI IP-420 input manual (function codes): https://www.juki.co.jp/industrial_j/download_j/manual_j/ams221en/menu/ip420_input/input_eg.pdf ; PTN-JX manual: https://www.juki.co.jp/industrial_j/download_j/manual_j/PTN-JX_E.pdf
- Mitsubishi / JUKI PLK-J catalogs: https://dl.mitsubishielectric.com/dl/fa/document/catalog/sewing/plk-j_en/PLK-J_Series_en.pdf ; https://juki.com/pub/media/wysiwyg/products/PDF/PLK-J_Series_Catalog.pdf
- Dürkopp Adler DACcad Professional Quick Start Guide 12-2024: https://www.duerkopp-adler.com/fileadmin/dag/Media/Downloads/911-210-10/DACcad_Quick-Start-Guide_EN_12-2024.pdf ; DA-CAD 5000 Help (older): https://partner.duerkopp-adler.com/commons/download/public/DACAD/DA-CAD_Help_EN.pdf

---

## 1. Which software exists per brand, and its current status (2018-2026)

### Takeaway
Each brand has one PC editor that is tied to its own controller. Brother has PS-300B (Ver. 2.60, still distributed). JUKI has PM-1 for AMS/LK machines. Mitsubishi's PLK line is now JUKI's: PTN-JX (paid) plus free tools DXF Converter, PLKJ-STEP, PLKJ-SET and PLKJ-VIEW. Dürkopp Adler has DACcad Professional, which also serves Pfaff Industrial and KSL. Chinese controller makers ship generic editors such as Dahao PDS and Richpeace AutoSew CAD. Of these, Richpeace is the only one found that explicitly generates the template (jig) cutting files.

### Cited Findings
**Brother PS-300B**
- "Sewing Data Programming Software". Brother says you can create original patterns and easily modify existing pattern data, which "reduces the time for resizing and correcting" — [Brother PS-300B page](https://industrialsewingmachine.global.brother/en-ap/software/ps300b/index)
- Brother lists a Ver. 2.60 upgrade for Windows 7/8/8.1/10. The PS-300B CD-ROM is required to upgrade — [Brother upgrade page](https://industrialsewingmachine.global.brother/en-emea/upgrade/index)
- Ver. 2.50 added a "sequence play" function to confirm stitching order — [PS-300B v2.50 new features PDF](https://industrialsewingmachine.global.brother/-/media/ap2/ism/upgrade-program-file/ps300b_v250_new_feature_en.pdf?rev=-1)
- Brother machines (BAS-H series, e.g. BAS-311H/326H/360H/365H) can also be programmed at the machine with the "BAS H Series Programmer" (on-machine teaching) — [BAS-H Programmer manual](http://www.brother.com/pub/ism/pdf/bash_programmer.pdf)

**JUKI PM-1**
- "Programming software for computer-controlled sewing machines", used to input and edit sewing data for JUKI machines — [JUKI Europe PM-1](https://jukieurope.com/en/ism/product/pm-1); [JUKI PM-1 page](https://www.juki.co.jp/industrial_e/products_e/others_e/software_e/detail.php?cd=PM-1_E)
- Supported models: AMS series (B, C, D, E, EN types), LK-1900, LBH-1790, AMB-289, LZ-2290A, DP-2100, PS-700 and AP-876 — [Cosmaport PM-1 brochure](https://www.cosmaport.com/wp-content/uploads/2022/04/pm1.pdf)
- A third-party download site lists version 3.20. This is not confirmed on JUKI's site — [FreeDownloadManager](https://en.freedownloadmanager.org/Windows-PC/JUKI-PM-1.html)

**Mitsubishi PLK (now JUKI)**
- JUKI TECHNOSOLUTIONS CORPORATION was established on 1 July 2022 (JUKI 80%, Mitsubishi Electric 20%). JUKI group overseas subsidiaries took over Mitsubishi Electric's overseas industrial sewing machine business — [Mitsubishi Electric news 2022](https://www.mitsubishielectric.com/news/2022/pdf/0701.pdf); [JUKI topic](https://www.juki.co.jp/en/topics/5622)
- PLK-J series: the first jointly developed product, on sale from 11 Oct 2023 — [Apparel Resources](https://apparelresources.com/technology-news/manufacturing-tech/juki-technosolutions-corporation-launches-first-jointly-developed-product-plk-j-series/)
- Software in the PLK-J catalog: "DXF Converter" (conversion and editing of CAD data), "PLKJ-STEP" (create/edit simple sequences), "PLKJ-SET" (edit machine settings) and "PLKJ-VIEW" (data management/viewing). Free versions are downloadable — [Mitsubishi PLK-J catalog](https://dl.mitsubishielectric.com/dl/fa/document/catalog/sewing/plk-j_en/PLK-J_Series_en.pdf); [JUKI PLK-J catalog](https://juki.com/pub/media/wysiwyg/products/PDF/PLK-J_Series_Catalog.pdf)
- "PTN-JX" is JUKI's paid programming software for PLK machines. It supports PLK-J, G, E and B series and includes PTN-GX — [Prizzi Sewing listing](https://prizzisewing.com/products/juki-ptn-jx-programming-software-for-plk-includes-ptn-gx); manual: [PTN-JX_E.pdf](https://www.juki.co.jp/industrial_j/download_j/manual_j/PTN-JX_E.pdf)
- Mitsubishi's download page lists PLK-G system software v18 (2019), PLK-J v24 (2021), "PLK-VIEW" PC program v1.00 (2015) and a "PLK-E series PC program" v1.28 (2017) — [mtco-web software page](http://www.mtco-web.co.jp/english/sewing_machine/download/software.html)

**Dürkopp Adler / Pfaff / KSL**
- "DACcad Professional is a seam programming software, which can be used for different sewing automats from Dürkopp Adler, Pfaff Industrial and KSL". The quick start guide covers DA CNC models 806N / 906 / 910 / 911 / 911R — [DACcad Quick Start Guide 12-2024](https://www.duerkopp-adler.com/fileadmin/dag/Media/Downloads/911-210-10/DACcad_Quick-Start-Guide_EN_12-2024.pdf)
- The older product, "DA-CAD 5000" (software v2.0, 2011 manual), creates seam programs, loads contours from DXF, edits programs and transfers them to the machine control — [DA-CAD Help EN](https://partner.duerkopp-adler.com/commons/download/public/DACAD/DA-CAD_Help_EN.pdf)
- DACcad runs on "tablet, notebooks and desktop PC" — [DA DACcad page](https://partner.duerkopp-adler.com/en/main/products/intro_DACcad.html)
- The 911-210-10 and 911-211-10 can be programmed by "teach-in programming" at the touchscreen panel or with external PC software — [DA 911-210-10 product page](https://www.duerkopp-adler.com/products/industrial-sewing-machines/industrial-applications/hkl-site-m-types/cnc-units/911-210-10)
- Pfaff 3588 (pocket setter): socket 2 is for the "programming system OSCA", which can use "existing CAD data records to generate seam programs". Programs load via the SD card slot — [Pfaff 3588 manual, ManualsLib](https://www.manualslib.com/manual/1478738/Pfaff-3588-05-020.html)

**Generic / Chinese editors**
- Dahao "PDS" (Pattern Designing System) covers bartack, button, buttonhole, template/pattern sewing and zigzag machines. It opens DXF, PLT and VDT and saves DHP, DSB and DXF. A manual lists imports DHP, DST, DSB, 6XX, VDT, NSP and DXF, plus a "second origin" setting — [Hobkirk PDS for Zoje](https://www.hobkirk.co.uk/pds-software-for-zoje-pattern-sewers); [Dahao PDS 2019 manual, Scribd](https://www.scribd.com/document/857309219/Dahao-PDS-2019-01)
- "Richpeace AutoSew CAD" comes in Free and Commercial versions — [Richpeace AutoSew Free](https://www.richpeace.com/autosew_ad-show-456.html); [Commercial](https://www.richpeace.com/autosew_ad-show-457.html)
- An open-source "StitchLine" (GitHub, Rust+Tauri) opens DXF/AI/PLT/HPGL/DST/DSB and saves SLW machine files for Sew_Soft pattern-sewing CAD. It is a hobby project and unverified — [GitHub stitchline](https://github.com/ahmedverona34-bot/stitchline)
- A forum post says the programs used for such machines are typically "Juki PM-1 and Dahao (chinese software)" — [Victorian Sweatshop forum](https://www.victoriansweatshop.com/post/all-for-computerized-pattern-sewing-machines-and-embroidery-machines-13544477?trail=550)

### Inferences
- In practice, "market standard" for brand software is one closed editor per controller. Interoperability comes from DXF in and the brand's own binary format out. Chinese controllers (Dahao, Richpeace and others) read each other's formats (DSB, DST, VDT, NSP, DXF, PLT), and that broad import is the de-facto interoperability layer.
- Mitsubishi as a separate brand is effectively gone. For current products, look at JUKI PLK-J + PTN-JX.

### Gaps
- No full feature list for PS-300B Ver. 2.60 or PM-1 Ver. 3.x was retrievable (fetch blocked).
- A Mitsubishi "PS-300-type editor" name could not be confirmed. "PS-300" is the Brother product. Mitsubishi's tools are PTN-GX/PTN-JX, PLK-VIEW and the DXF Converter.
- No dedicated Pfaff/KSL template-sewing editor was found besides DACcad and OSCA. Current Pfaff template units (e.g. the PFAFF 3590 series) were not researched.

---

## 2. Features for creating sewing data (geometry, offset, stitches, tacking, zigzag)

### Takeaway
All the professional editors share the same base workflow: draw or import an outline (point, line, arc, circle, curve), then auto-generate stitches at a given pitch. Most also offer offset/parallel seams, zigzag, per-section parameters and coordinate editing. DACcad adds "parallel seam" and "position-accurate interpolation". PS-300B separates "outline data" from "stitch data" and has dedicated Offset and Border (zigzag) tools.

### Cited Findings
**Brother PS-300B**
- Stitch data used on the machine "will be automatically generated from outline data". You can also create stitch data directly without outline data — [PS-300B manual via Scribd](https://www.scribd.com/document/669252600/PS-300B-Eng)
- Preset patterns can be modified, and presets differ per machine model — [PS-300B tutorial via Scribd](https://www.scribd.com/document/669252600/PS-300B-Eng)
- "Offset" tool: works on selected outlines, and you enter the offset value in mm — [PS-300B user manual](https://www.brother-usa.com/-/media/files/ism/manuals/programming-software/ps300b-programming-software-user-manual.pdf)
- "Border" function: creates stitch data "to stitch the outline with zigzag stitching of the specified width". Settings: zigzag pitch (interval of peaks, 0.1–40 mm), "zigzag point" (stitches between peaks), and shape N or V — [PS-300B user manual](https://www.brother-usa.com/-/media/files/ism/manuals/programming-software/ps300b-programming-software-user-manual.pdf); [Manualzz copy](https://manualzz.com/doc/1438797/brother-ps-300b-instruction-manual)
- You can check and edit sewing data point by point and move points by changing their coordinates. The table of contents includes creating outline data, manual stitch data and exporting to the machine — [ManualsLib PS-300B](https://www.manualslib.com/manual/441819/Brother-Ps-300b.html)

**JUKI PM-1**
- Input is interactive on a PC, with a digitizer (RS-232C, Graphtech binary-1/binary-2 format) or a scanner (trace BMP images) — [Arch Sewing PM-1](http://www.archsewing.com/newmachines/juki/PM_1.html); [JUKI PM-1 PDF](https://www.juki.co.jp/industrial_e/admin/pdata/filedata/349/pm1.pdf)
- Coordinates can be corrected by keyboard. There are template functions for the LBH-1790 (buttonhole) — [Busche PM-1 Ver.2 PDF](https://www.busche-online.de/wp-content/uploads/2021/06/PM-1_Ver.2.pdf)

**JUKI PTN-JX (PLK)**
- Draws patterns on screen with linear, arc, circle, curve and zigzag input, plus editing functions — [Prizzi PTN-JX](https://prizzisewing.com/products/juki-ptn-jx-programming-software-for-plk-includes-ptn-gx)

**Dürkopp Adler DACcad Professional**
- The 5-step workflow includes drawing the pattern and "creating sections". Stitch length, sewing speed, thread tension, lift stroke etc. are set per section. "By clicking on the stitch calculation button, the sewing points are generated automatically." Tools named include "parallel seam" and "position-accurate interpolation" — [DACcad Quick Start Guide](https://www.duerkopp-adler.com/fileadmin/dag/Media/Downloads/911-210-10/DACcad_Quick-Start-Guide_EN_12-2024.pdf)
- "Existing contours as DXF-file can be edited and changed directly" — [DACcad Quick Start Guide](https://www.duerkopp-adler.com/fileadmin/dag/Media/Downloads/911-210-10/DACcad_Quick-Start-Guide_EN_12-2024.pdf)

**Richpeace AutoSew CAD**
- For each sewing line you set slot width, start/end points, sewing parameters, repeat and stitch length. It also does "automatic sewing-order arrangement", has motif libraries and uses matching points for start positions — [Richpeace AutoSew Commercial](https://www.richpeace.com/autosew_ad-show-457.html); [Richpeace manual excerpt, Scribd](https://www.scribd.com/document/641641450/Richpeace-Manualv8v9-171-346)

**Dahao PDS**
- Lets you "insert the object at any position of the stitch form point" — [Dahao PDS on software.informer](https://dahao-pattern-design-system.software.informer.com/2.4/)

### Inferences
- The "outline → automatic stitch generation per section, with per-section parameters" model (PS-300B outline/stitch data, DACcad sections + stitch calculation) is the core concept the in-house app should mirror. Each section should carry its own pitch, speed, tension and foot height, not one global value.
- Zigzag/"border" stitching with pitch, width and N/V shape is a standard feature in Brother, PTN-JX and Dahao. The in-house app lacks it.
- Position-accurate interpolation (DACcad) suggests that pitch is adjusted so stitches land exactly on corners and section ends. That is good corner handling.

### Gaps
- No exact documentation was found for the start/end backtack types in these PC editors (back-tack vs overlap vs condensed stitch), or for their parameter names. On-machine panels (Brother, JUKI IP-420) are known to have back-tack/condensed settings, but this was not confirmed in the fetched text.
- Multiple-seam handling (sewing order of several seams, jump between them) was confirmed only as "automatic sewing-order arrangement" (Richpeace) and "sequence play" (Brother).
- No ornamental/decorative stitch library details were found except Richpeace "motif libraries".

---

## 3. Machine function codes that can be placed along the path

### Takeaway
All major brands let you insert function codes at points along the path: trim, stop, speed change, presser-foot height, thread tension, optional outputs and second origin. Brother's PS-300B code list is the richest of the confirmed lists. It filters codes by machine model and refuses to export codes the target model does not support.

### Cited Findings
**Brother PS-300B** ("The Codes and Their Functions", manual p.102)
- Thread trim ("Trims threads."), needle deflection on/off, and a max-speed limit code with 8 levels ("Change Speed") — [ManualsLib p.102](https://www.manualslib.com/manual/441819/Brother-Ps-300b.html?page=102)
- "Presser Foot Height" (7 levels), "Thread Release" (operates the thread-releasing device) and a thread tension code — [ManualsLib PS-300B](https://www.manualslib.com/manual/441819/Brother-Ps-300b.html)
- Other code names found: "Split", "Trigger", "Optional Output" (timing of an optional output / electric output), "Two Step Tension", "Slide Pocket Clamp", and a stop code that halts the needle at the upper or lower position — [ManualsLib PS-300B](https://www.manualslib.com/manual/441819/Brother-Ps-300b.html); [Brother PS-300B user manual](https://www.brother-usa.com/-/media/files/ism/manuals/programming-software/ps300b-programming-software-user-manual.pdf)
- Upgrades added an "absolute tension" code for BAS-360H, BAS-365H, KE-430H and BE-438H, and a "digital tension" code for some models — [Brother upgrade page](https://industrialsewingmachine.global.brother/en-ap/upgrade/index.aspx)
- "When outputting, the codes which are not specified for the selected model cannot be outputted" (model-aware validation) — [Brother PS-300B user manual](https://www.brother-usa.com/-/media/files/ism/manuals/programming-software/ps300b-programming-software-user-manual.pdf)

**JUKI AMS / IP-420 (data used by PM-1)**
- Thread trimming is function code 001 and can be inserted mid-pattern, followed by a "Stop" command if needed. The presser moves during this operation — [JUKI IP-420 Input Instruction Manual](https://www.juki.co.jp/industrial_j/download_j/manual_j/ams221en/menu/ip420_input/input_eg.pdf)
- The intermediate presser has an adjustable reference value (clearance about 0.5 mm, set to thread thickness). A clamp inversion setting is reached through a function code — [JUKI AMS-210E manual](https://www.juki.co.jp/industrial_j/download_j/manual_j/ams210eip410_ams210ecp20/AMS-210E-EG.pdf); [JUKI AMS-221EN/IP-420 manual](https://www.juki.co.jp/industrial_j/download_j/manual_j/ams221en/menu/ams221en/pdf/instruction_eg.pdf)

**Mitsubishi/JUKI PLK-J**
- "The feed motion, presser foot motion, and digital tension can be set in the stitching data" — [JUKI PLK-J catalog](https://juki.com/pub/media/wysiwyg/products/PDF/PLK-J_Series_Catalog.pdf)
- The presser foot auto-adjusts its height after automatically measuring fabric thickness along the stitching pattern — [Mitsubishi PLK-J catalog](https://dl.mitsubishielectric.com/dl/fa/document/catalog/sewing/plk-j_en/PLK-J_Series_en.pdf)
- The technical manual code list includes "2nd home position" and thread trimming among the function codes — [PLK-J Technical Manual, ManualsLib](https://www.manualslib.com/manual/1812217/Mitsubishi-Electric-Plk-J-Series.html)
- Limits: max 20,000 stitches/pattern, 9,000 patterns, USB flash memory — [JUKI PLK-J catalog](https://juki.com/pub/media/wysiwyg/products/PDF/PLK-J_Series_Catalog.pdf)

**Dürkopp Adler**
- Per-section parameters in DACcad: stitch length, sewing speed, thread tension and "lift stroke" (foot stroke) — [DACcad Quick Start Guide](https://www.duerkopp-adler.com/fileadmin/dag/Media/Downloads/911-210-10/DACcad_Quick-Start-Guide_EN_12-2024.pdf)
- The DA machine sewing-foot stroke is up to 9 mm and switchable per operation. Controllers have thread-tension lift and a second stitch length — [DA DAC basic/classic parameter lists](https://www.duerkopp-adler.com/fileadmin/dag/Media/Downloads/274/0791_274901.pdf)

**Dahao PDS**
- Second origin point setting — [Dahao PDS 2019 manual, Scribd](https://www.scribd.com/document/857309219/Dahao-PDS-2019-01)

### Inferences
- A minimal market-standard function-code set for the in-house app's DST/proprietary export: trim, stop (needle up/down), speed level, presser-foot height (levels), thread tension (absolute/2-step), thread release, optional output N on/off (pneumatic), second origin/2nd home, and jump/feed. Tajima DST can only express stitch/jump/color-change(stop)/end. Richer codes therefore need either native formats (Brother/JUKI/PLK/Dahao DSB) or the convention of mapping "color change" to stop/trim on the controller. This needs checking per controller.
- Model-aware export validation, as in Brother's code filtering, is a cheap professional touch: keep a per-machine profile with allowed codes, sewing area and max pitch.

### Gaps
- No confirmed full list of JUKI PM-1 function codes (e.g. intermediate presser up/down codes, output codes) or DACcad output/input commands. The full IP-420 input manual and DA-CAD Help PDFs hold them.
- How DST/DSB jump and stop map to trim on Chinese controllers was not confirmed.

---

## 4. Simulation, checking, error detection, optimization, time estimation

### Takeaway
The confirmed simulation features are stitch-order playback (Brother "sequence play", JUKI colored needle-drop points), data preview, and on-machine trial sewing / sew-off driven from the PC (JUKI). Automatic sewing-order optimization was found only in Richpeace. No source confirmed sewing-time estimation or collision checking in the PC tools.

### Cited Findings
- Brother PS-300B Ver. 2.50: "sequence play function" to confirm stitching order — [PS-300B v2.50 new features](https://industrialsewingmachine.global.brother/-/media/ap2/ism/upgrade-program-file/ps300b_v250_new_feature_en.pdf?rev=-1)
- JUKI PM-1: "data preview function" shows data configuration before reading. Needle drop points are colored to check sewing sequence — [JUKI Europe PM-1](https://jukieurope.com/en/ism/product/pm-1); [Cosmaport PM-1 brochure](https://www.cosmaport.com/wp-content/uploads/2022/04/pm1.pdf)
- JUKI PM-1: "By connecting with a personal computer line, sewing machine equipped with the latest operation panel can perform sew-off and data can be checked and edited on the spot" — [JUKI PM-1 page](https://www.juki.co.jp/industrial_e/products_e/others_e/software_e/detail.php?cd=PM-1_E); see also the trial sewing function in [LK-1901A manual](https://www.manualslib.com/manual/3251988/Juki-Lk-1901a.html?page=123)
- Brother: export blocks codes unsupported by the selected model — [PS-300B user manual](https://www.brother-usa.com/-/media/files/ism/manuals/programming-software/ps300b-programming-software-user-manual.pdf)
- Richpeace: automatic sewing-order arrangement — [Richpeace manual excerpt](https://www.scribd.com/document/641641450/Richpeace-Manualv8v9-171-346)

### Inferences
- Area-limit checking is implied by the per-model selection in PS-300B, PM-1 and PTN-JX, since each model has a fixed sewing area. It is not explicitly confirmed in the sources found.
- An in-house app that adds animated stitch playback, colored stitch order, an area/max-pitch/stitch-count check (e.g. PLK-J 20,000 stitches) and a time estimate (stitches ÷ speed per section + trims) would match or exceed what the documentation shows.

### Gaps
- No source found on density checks, collisions (needle vs clamp/template), or sewing-time estimation in brand PC software.

---

## 5. File formats, transfer, data management

### Takeaway
DXF import is universal (PS-300B, DACcad, PLK DXF Converter / PTN-JX for R12–R14, Dahao). PS-300B also exports DXF. Brand-native binary formats go out on USB or other media. JUKI PM-1 originally relied on scanner/digitizer input. Chinese editors read the widest range of formats: DXF, PLT, DST, DSB, VDT, NSP, DHP and 6XX.

### Cited Findings
- PS-300B reads DXF CAD data. DXF import options: "automatic connection/no connection of outline of DXF data can be selected at data reading", and layers can be selected on DXF input. Sewing data saved as DXF "can only be read by CAD software" — [PS-300B brochure](http://download.brother.com/pub/com/ism/pdf/ps300b.pdf); [Brother upgrade page](https://industrialsewingmachine.global.brother/en-emea/upgrade/index.aspx); [PS-300B user manual](https://www.brother-usa.com/-/media/files/ism/manuals/programming-software/ps300b-programming-software-user-manual.pdf)
- PS-300B imports sewing data from the machine's storage media and exports for "the four typical sewing machine's media" — [PS-300B manual, Scribd](https://www.scribd.com/document/669252600/PS-300B-Eng)
- JUKI data formats: PM-1 creates "needle entry point" (vector) data. A "sewing standard format" is common across JUKI machines. AMS-221F can copy vector-format data from AMS-EN/IP-420 by USB. Pattern numbers run 1–999 (body and media) and can be selected by number or name. Shortcut buttons hold up to 10 patterns per folder — [JUKI PM-1 PDF](https://www.juki.co.jp/industrial_e/admin/pdata/filedata/349/pm1.pdf); [JUKI AMS-221F/IP-500 manual](https://www.juki.co.jp/industrial_j/download_j/manual_j/ams221f/menu/ams221f/pdf/instruction_eg.pdf)
- IP-420 media must be formatted by the IP-420. Patterns are read/written by pattern kind and number — [JUKI IP-420 manual](https://manualmachine.com/juki/ip420/1212965-instruction-manual/)
- PLK-J / PTN-JX: PLK J and G data, DXF R12, R13, R14. Storage is USB flash memory, up to 9,000 patterns — [Mitsubishi PLK-J catalog](https://dl.mitsubishielectric.com/dl/fa/document/catalog/sewing/plk-j_en/PLK-J_Series_en.pdf); [Prizzi PTN-JX](https://prizzisewing.com/products/juki-ptn-jx-programming-software-for-plk-includes-ptn-gx)
- A third-party "DXF to PLK-G File Converter" tool exists (YouTube demo) — [YouTube](https://www.youtube.com/watch?v=OcUCjNvGDig)
- DACcad / DA-CAD: DXF contour load and program transfer to the machine control — [DA-CAD Help](https://partner.duerkopp-adler.com/commons/download/public/DACAD/DA-CAD_Help_EN.pdf)
- Pfaff 3588: OSCA uses CAD data. Programs and software load by SD card — [Pfaff 3588 manual](https://www.manualslib.com/manual/1478738/Pfaff-3588-05-020.html)
- Dahao PDS: opens DXF, PLT, VDT (JUKI), DST, DSB, NSP, DHP and 6XX. Saves DHP, DSB and DXF. Transfers to the controller — [Hobkirk](https://www.hobkirk.co.uk/pds-software-for-zoje-pattern-sewers); [Dahao PDS manual](https://www.scribd.com/document/857309219/Dahao-PDS-2019-01)
- Dahao emCAD outputs DST and DSB — [Dahao emCAD manual, Scribd](https://www.scribd.com/document/945784594/EmCAD-User-Manual)
- KSL KL 500: "BoxPc" option shows machine/production data on a machine website — [KSL KL 500](https://www.ksl-joining.com/en/portfolio/robotic/kl-500)

### Inferences
- To be "market standard" for import, support DXF with a layer chooser and an auto-join tolerance for open outlines (as in PS-300B), plus PLT/HPGL and AI/SVG. For export, offer DST plus DSB (Barudan, widely read by Chinese controllers). Ideally also offer one native format (JUKI VDT/vector, Brother, or PLK) if a target machine is known.
- Program numbering (1–999 on JUKI, up to 9,000 on PLK-J) and named patterns are the norm. The app should let users assign a machine program number and name per export.

### Gaps
- The extensions of Brother's native data and PLK native file names were not confirmed in sources found. They are believed to be e.g. Brother ".SEW"-type files and PLK "NNN.DAT"-type files, but these are unverified and should not be relied on.
- No network transfer (Ethernet/Wi-Fi) feature for these brand PC editors was confirmed. Media is USB, SD or CF, plus PC link for JUKI sew-off.

---

## 6. Template / jig (pallet) features: cutting files, slots, identification

### Takeaway
The big brands' editors focus on sewing data. No source showed PS-300B, PM-1, PTN-JX or DACcad generating template cutting files. Template generation (slots, laser/blade/pen output) was found in Richpeace AutoSew CAD. Template identification for automatic program selection exists as a Brother BAS barcode option and as automatic template recognition on the Pfaff/KSL KL 500.

### Cited Findings
- Richpeace "sewing template tool": creates sewing slots and lines on patterns and sets template parameters such as width and corner style. Template type can be sewing, laser cut, blade cut or pen. Laser step (≤1 mm recommended) and laser speed apply to auto-sew machines. The software "automatically generates the sewing template and inputs data to the template laser cutter". The free version can "output template cutting files used on laser cutting machines" — [Richpeace manual excerpt, Scribd](https://www.scribd.com/document/641641450/Richpeace-Manualv8v9-171-346); [Richpeace AutoSew Free](https://www.richpeace.com/autosew_ad-show-456.html); [Richpeace presentation, SlideShare](https://www.slideshare.net/slideshow/presentation-for-richpeace-auto-sewing-system-on-jacket-shirt-production-77949301/77949301)
- Brother "BAS Barcode system" (option for the BAS-H series) changes the pattern number by reading a barcode, preventing a mismatch between jig ("zig") and pattern number. It is recommended with the "auto-lock sensor" and "cassette clamp system" — [Brother BAS Barcode system](https://industrialsewingmachine.global.brother/en-ap/solution/customized-devices/for_pattern_sewing/bas-barcode-system)
- BAS-H panel: normal and cycle program numbers can be registered to direct-selection keys, with program info on one screen — [BAS H panel manual](http://download.brother.com/pub/com/ism/pdf/bash_panel.pdf); [BAS-H feature page](https://industrialsewingmachine.global.brother/en-ap/e_pattern/feature/bas/index.aspx)
- Pfaff/KSL KL 500: "automatic template recognition in the loading area", triggering of additional features, barcode recording/printer, and material/colour recognition. A vision system compares the master image with the piece in the template — [Pfaff KL 500](https://www.pfaff-industrial.com/en/portfolio/robotic/kl-500); [KSL KL 500](https://www.ksl-joining.com/en/portfolio/robotic/kl-500)
- JUKI AMS-221F: pattern selection is by number or name. No barcode/RFID/QR selection was found in the manuals searched — [JUKI AMS-221F/IP-500 manual](https://www.juki.co.jp/industrial_j/download_j/manual_j/ams221f/menu/ams221f/pdf/instruction_eg.pdf)
- PLK-J: tooling is needed for micro-adjustment of the hook, intermediate presser, etc. — [JUKI PLK-J catalog](https://juki.com/pub/media/wysiwyg/products/PDF/PLK-J_Series_Catalog.pdf)

### Inferences
- The in-house app's acrylic-template DXF generator is already beyond the brand editors and comparable to Richpeace. Useful additions from Richpeace: slot width per seam, corner style, start/end extension of slots, and separate output types (laser / blade / pen engrave) with laser step/speed.
- A barcode/QR engraved or labelled on the template, with the program number, matches the Brother BAS barcode option. The app could generate this mark directly in the template DXF.

### Gaps
- No confirmed RFID template identification for Brother or JUKI pattern sewers was found.
- No source confirmed automatic alignment-hole/pin, hinge or clamp-position generation in any editor.

---

## 7. UI / workflow practices that make them "professional"

### Takeaway
Confirmed professional UI elements include coordinate-level point editing, DXF layer selection, sequence playback, model-aware code filtering, data preview, multi-platform clients (DACcad on tablet/PC), and on-machine teach-in as a complement. Undo history, grids, measurement and 1:1 printing were not confirmed in the snippets available.

### Cited Findings
- Point coordinate editing and point moving (PS-300B) — [ManualsLib PS-300B](https://www.manualslib.com/manual/441819/Brother-Ps-300b.html)
- Layer selection on DXF import and auto-connect of outlines (PS-300B upgrades) — [Brother upgrade page](https://industrialsewingmachine.global.brother/en-emea/upgrade/index.aspx)
- Data preview before reading and colored needle points (PM-1) — [JUKI Europe PM-1](https://jukieurope.com/en/ism/product/pm-1)
- DACcad runs on tablet, notebook and desktop. Its quick-start guide is a 5-step workflow ("learn the basics in 10 minutes") — [DA DACcad intro](https://partner.duerkopp-adler.com/en/main/products/intro_DACcad.html); [DACcad Quick Start Guide](https://www.duerkopp-adler.com/fileadmin/dag/Media/Downloads/911-210-10/DACcad_Quick-Start-Guide_EN_12-2024.pdf)
- Tool split by purpose in PLK-J: converter, sequence (STEP), settings (SET) and viewer (VIEW) — [Mitsubishi PLK-J catalog](https://dl.mitsubishielectric.com/dl/fa/document/catalog/sewing/plk-j_en/PLK-J_Series_en.pdf)
- PLKJ-STEP demo: "step sequence function" (chaining patterns/steps) — [YouTube PLK-J step sequence](https://www.youtube.com/watch?v=KVApQfmtxOY)
- Cycle programs (chaining several patterns) on BAS-H — [BAS H panel manual](http://download.brother.com/pub/com/ism/pdf/bash_panel.pdf)

### Inferences
- "Cycle"/"step sequence" programs (several sub-patterns sewn in sequence, e.g. with an operator stop between) are a recurring concept at Brother and PLK. The in-house app could model them as an ordered list of seams with stops.

### Gaps
- Undo history, layers within the editor, grids/snap, measurement tools, 1:1 print and reports could not be verified from accessible text. Read the full PS-300B and DA-CAD Help manuals.
- Concrete YouTube tutorial/trade-press coverage (footwear/leather goods) was not reached within the tool budget.
