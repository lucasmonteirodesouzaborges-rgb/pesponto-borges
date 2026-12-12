# Sewing data for programmable pattern sewers: file formats and stitch-generation quality rules

Research context: the project's software today writes Tajima DST (0.1 mm units, max 12.1 mm per record, trim encoded as 3 small jumps). Goal: make it robust and close to market software.

Network note: in this research session the following hosts were blocked (DNS not resolvable from the sandbox), so their pages were only seen as search snippets, not fetched: edutechwiki.unige.ch, community.kde.org, docs.wilcom.com, industrialsewingmachine.global.brother, www.juki.co.jp, www.silmaq.com.br (Dahao NS manuals in Portuguese), inkstitch.org. GitHub raw source (pyembroidery, Ink/Stitch) was fetched and read directly, and is the most reliable primary material below.

## 1. DST format details relevant to industrial pattern sewers

### Takeaway
DST is a 512-byte ASCII header + 3-byte balanced-ternary records (max +/-121 units = 12.1 mm per axis per record). There is NO trim code in standard DST: trim is inferred by the machine from N consecutive jumps (usually 3, configurable on Brother machines, and the machine setting must match the file). Color change and stop share the same code. The project's current "trim = 3 small jumps" is exactly the de-facto convention used by pyembroidery.

### Cited Findings
- Header (pyembroidery writer): ASCII fields terminated by CR: `LA:` name (default "Untitled"), `ST:` stitch count, `CO:` color-change count, `+X`, `-X`, `+Y`, `-Y` extents (absolute bounds, 0.1 mm), `AX`, `AY` last stitch position (Y negated), `MX`, `MY` = 0, `PD:` = `******`. Extended header adds `AU` (author), `CP` (copyright), `TC` lines (thread hex color, description, catalog). Header ends with 0x1A and is padded with spaces to 512 bytes. — [pyembroidery DstWriter.py](https://github.com/EmbroidePy/pyembroidery/blob/main/pyembroidery/DstWriter.py)
- Header is always 512 bytes but only ~125 bytes carry data; rest padded with 0x20. Stitch data starts at byte 512. — [EduTechWiki DST (search snippet)](https://edutechwiki.unige.ch/en/Embroidery_format_DST); [rustitch dst source](https://docs.rs/crate/rustitch/0.2.2/source/src/dst/mod.rs)
- Records: 3 bytes; X and Y each split into balanced-ternary place values 81, 27, 9, 3, 1 -> range +/-121 units. Y is negated in file (DST +Y is up). Encoder raises error if a delta can't be represented. `MAX_STITCH_DISTANCE = MAX_JUMP_DISTANCE = 121`, `PPMM = 10`. — [pyembroidery DstWriter.py](https://github.com/EmbroidePy/pyembroidery/blob/main/pyembroidery/DstWriter.py)
- Byte-2 command bits (writer): STITCH = b2 bits 0,1 set (0x03); JUMP = 0x03 | bit7 (0x83); COLOR_CHANGE = 0b11000011 (0xC3) with b0=b1=0; STOP = same 0xC3 as color change; END = 0b11110011 (0xF3); SEQUIN_MODE = 0b01000011 (0x43). — [pyembroidery DstWriter.py](https://github.com/EmbroidePy/pyembroidery/blob/main/pyembroidery/DstWriter.py)
- Reader decode order on byte 2: END if `b2 & 0xF3 == 0xF3`; COLOR CHANGE if `b2 & 0xC3 == 0xC3` (no separate stop decoding); SEQUIN MODE if `b2 & 0x43 == 0x43`; JUMP/move if `b2 & 0x83 == 0x83` (sequin eject when sequin mode on); else STITCH. — [pyembroidery DstReader.py](https://github.com/EmbroidePy/pyembroidery/blob/main/pyembroidery/DstReader.py)
- Trim: written as a series of jumps, default `trim_at = 3`: (+2,+2), (-4,-4), (+2,+2) — net zero displacement, "hits the jump limit on the machine". — [pyembroidery DstWriter.py](https://github.com/EmbroidePy/pyembroidery/blob/main/pyembroidery/DstWriter.py); also described in [Wilcom/EduTech search snippets](https://edutechwiki.unige.ch/en/Embroidery_format_DST)
- Trim is assumed after a set number of consecutive jumps, "often 3 but could be as high as 5". — [EduTechWiki DST (snippet)](https://edutechwiki.unige.ch/en/Embroidery_format_DST)
- Brother machines: jump-to-trim count is a user setting; "if 3 is specified, sequential 3 jump codes will be converted to the trim code, but sequential 2 jump codes will not"; the setting must match the count used when the file was created, otherwise trims happen unexpectedly or not at all. — [Brother PR-620 manual p.166 (via search)](https://www.manualslib.com/manual/22136/Brother-Pr-620.html?page=166); [Brother PR655 manual p.202](https://www.manualowl.com/m/Brother%20International/PR655/Manual/606144?page=202)
- pyembroidery reader infers trims after reading: `interpolate_trims(jumps_to_require_trim, distance_to_require_trim, clipping=True)` inserts a trim at the START of a jump run when jump_count == threshold (default 3) or accumulated jump |dx| or |dy| > distance threshold; with `clipping=True` a jump run with net zero displacement is DELETED. Leading jumps before the first stitch are never trimmed. — [pyembroidery EmbPattern.py](https://github.com/EmbroidePy/pyembroidery/blob/main/pyembroidery/EmbPattern.py)
- Dahao variant: with Dahao selected, Wilcom writes a "modified protocol for non-standard use of Jump codes": 1 jump = drop sequin A, 2 jumps on the same spot = sequin B, 3 jumps = sequin C; Tajima uses one jump per sequin drop. (This is for Dahao EMBROIDERY controllers.) — [Wilcom: Specify mapping rules for Dahao DST (snippet)](https://docs.wilcom.com/embroiderystudio/27/en/OnlineHelp/Production/export/export-27.htm); [Wilcom sequin machine formats](https://docs.wilcom.com/embroiderystudio/28/en/OnlineHelp/Mixed/sequin_basics/sequin_basics-4.htm)
- Zero-length stitches: DST has no special "empty stitch" type; it is a 0,0 STITCH record. Wilcom defines an "empty stitch" as a tight zero-length lockstitch used with or instead of tie-in/tie-off — i.e. pro software does emit zero-length stitches intentionally as needle penetrations. — [Wilcom: Add empty stitches & jumps (snippet)](https://docs.wilcom.com/embroiderystudio/27/en/OnlineHelp/Quality/connectors/connectors-12.htm)
- pyembroidery's transcoder does not filter zero-length stitches (passes through as normal stitch); `jump_at` emits a JUMP even if position unchanged. — [pyembroidery EmbEncoder.py](https://github.com/EmbroidePy/pyembroidery/blob/main/pyembroidery/EmbEncoder.py)
- Doubling tie stitches (auto ties added on top of digitized ties) "will often cause thread breaks and/or mistrims". — [Melco: Troubleshooting Tie Stitches](https://melco-service.com/source1/Troubleshooting_Tie_Stitches.htm)

### Inferences
- The 3-jump trim with net-zero displacement is the right default, but it is fragile in two ways: (a) the receiving machine's "jumps-to-trim" parameter must equal 3; (b) any intermediate converter that "clips" zero-net jump runs (pyembroidery does with `clipping=True`, after inserting a trim) or that merges jumps would change the meaning. Recommend: make the jump count configurable per machine profile (3/4/5) and never emit 3+ consecutive jumps for an ordinary feed move unless a trim is wanted — a long feed (>12.1 mm needs multiple jump records) will itself be read as a trim on machines that count jumps. Mitigation used by market software: split long feeds into at most (N-1) jumps, or accept that long moves trim (usually desirable on pattern sewers).
- Because STOP and COLOR CHANGE share 0xC3, a pattern sewer reading DST cannot distinguish them; on single-needle pattern sewers this code is typically mapped to a pause/stop. Treat it as "machine stop" in the software.
- For an END record, write 0x00 0x00 0xF3 and keep `+X/-X/+Y/-Y` and `ST` correct — controllers use extents to check the pattern against the sewing area.
- Zero-length stitch records are valid and will be executed as needle penetrations on embroidery machines (that is how "empty stitches" work); whether a given pattern-sewer controller (Dahao/Brother/JUKI) drops them or executes them could not be confirmed — test on the target machine.

### Gaps
- No official Tajima specification was found; all byte details are reverse-engineered (pyembroidery, rustitch, EduTechWiki).
- Could not confirm how Dahao PATTERN-sewer controllers (e.g. NS/JK series, sold in Brazil by Silmaq) interpret DST jumps (feed with presser up vs. down, jump-to-trim count). The NS-2210/3020/6040 manual has a "Supported Data Format" section 2.5.3 — [Silmaq PDF](https://www.silmaq.com.br/wp-content/uploads/2025/01/NS-2210-3020-6040.pdf) — but the host was blocked; read it directly.
- No source found documenting whether Brother BAS / JUKI AMS controllers treat DST jumps as "feed" (presser up, no needle) when importing DST.

## 2. Other formats used by pattern sewers; open specs/libraries

### Takeaway
Pattern-sewer vendors use proprietary formats (Brother PS-300B data, JUKI VDT, Dahao/Chinese controllers' own formats) with no public spec; DST, DXF, PLT (HPGL) and AI are the common interchange inputs. Open libraries (pyembroidery) read DSB and DSZ (Tajima/Barudan-family) which, unlike DST, have explicit TRIM and STOP codes.

### Cited Findings
- pyembroidery read/write: PES, DST, EXP, JEF, VP3, U01, PEC, XXX, TBF, GCODE; read-only: DSB, DSZ, SEW, 10O, 100, BRO, DAT, EMD, EXY, FXY, GT, HUS, INB, JPX, KSM, MAX, MIT, NEW, PCD, PCM, PCQ, PCS, PHB, PHC, SHV, STC, STX, TAP, ZHS, ZXY. Encoder settings: `max_stitch`, `max_jump`, `full_jump`, `round`, `needle_count`, `thread_change_command`, `long_stitch_contingency` (default NEEDLE_JUMP; alt SEW_TO, NONE), `tie_on`/`tie_off` (THREE_SMALL or NONE), `explicit_trim` (default False). — [pyembroidery README](https://github.com/EmbroidePy/pyembroidery)
- DSB records (after a DST-style 512-byte header): byte0 = control, byte1 = Y, byte2 = X (unsigned magnitudes); sign bits 0x40 (Y) and 0x20 (X); `(ctrl & 0x1F)==0` stitch, `==1` jump; 0xF8 end; 0xE7 TRIM; 0xE8 STOP; 0xE9–0xF7 needle change 1–15. — [pyembroidery DsbReader.py](https://github.com/EmbroidePy/pyembroidery/blob/main/pyembroidery/DsbReader.py)
- DSZ records: byte0 = Y, byte1 = X, byte2 = control; sign bits 0x40 (X) and 0x20 (Y); `(ctrl&0x1F)==0` stitch, `==1` jump; 0x82 STOP; 0x9B TRIM; 0x83–0x9A needle change `(ctrl-0x83)>>1`; end at EOF/unknown code. — [pyembroidery DszReader.py](https://github.com/EmbroidePy/pyembroidery/blob/main/pyembroidery/DszReader.py)
- DST and DSB share the same header information, stitch data entirely different. — [EduTechWiki (snippet)](https://edutechwiki.unige.ch/en/Embroidery_format_DST)
- JUKI: vector files `VD00xxx.VDT` are "data of needle entry point created with PM-1", a "format of the data which can be used in common among JUKI sewing machines". PM-1 targets AMS (B/C/D types), LK-1900, LK-1900A. — [JUKI IP-100 manual p.91](https://www.manualslib.com/manual/1063311/Juki-Ip-100.html?page=91); [JUKI PM-1 product page](https://www.juki.co.jp/industrial_e/products_e/others_e/software_e/detail.php?cd=PM-1_E)
- JUKI PTN-JX software has a DXF import function. JUKI template-machine software reads "dxf, dst, dsb, ai, plt, tzf" and other formats; a JUKI-related controller spec "Convert DXF / AI / PLT / DST format to SLW format". — [JUKI PTN-JX manual](https://www.juki.co.jp/industrial_j/download_j/manual_j/PTN-JX_E.pdf); [JUKI PS800 pattern manual (snippet)](https://www.juki.co.jp/industrial_j/download_j/manual_j/ps800_8045/ps800-8045%20series/menu/pattern/pattern_eg.pdf)
- Brother PS-300B: "stitch data used on the sewing machine will be automatically generated from outline data"; sewing pattern data for existing models and external data can be used; outputs to the media of four typical machines. — [Brother PS-300B page](https://industrialsewingmachine.global.brother/en-ap/software/ps300b/index); [PS-300B v2.50 new features PDF](https://industrialsewingmachine.global.brother/-/media/ap2/ism/upgrade-program-file/ps300b_v250_new_feature_en.pdf?rev=-1)
- A user of a Brother BAS-310 reports no public info on producing the machine's .HFC files from PS-300B output. — [HxC2001 forum](https://hxc2001.com/floppy/forum/viewtopic.php?p=25509)
- .SEW extension is ambiguous (used by Brother/Janome-related software; pyembroidery's SEW reader is the Janome embroidery format). — [FilExt SEW](https://filext.com/ja/fairu-kakuchoshi/SEW); [pyembroidery README](https://github.com/EmbroidePy/pyembroidery)
- libembroidery (Embroidermodder) claims "over 45 embroidery specific formats" plus vector formats; per-format details are in source, not README. — [libembroidery README](https://github.com/Embroidermodder/libembroidery)

### Inferences
- If the target Dahao pattern controller accepts DSB, writing DSB gives explicit TRIM (0xE7) and STOP (0xE8) codes, removing the jump-count ambiguity of DST. Worth checking section 2.5.3 of the Dahao NS manual.
- Brother PS-300B / JUKI VDT formats are closed; DXF/PLT/DST are the realistic interchange paths into vendor software. Offering DXF (outline) + DST (needle points) export covers both "machine reads stitches" and "vendor software regenerates stitches".
- pyembroidery is a good reference/test oracle: round-trip the generated DST through `DstReader` and verify stitch count, extents, inferred trims.

### Gaps
- No public spec found for Dahao pattern-sewer native format(s), Brother pattern-sewer native data, Mitsubishi pattern formats, or Tajima DSZ writing; "NSP" format not found in any source.
- HPGL/PLT usage by specific pattern sewers was not verified beyond JUKI listing PLT as input.

## 3. Stitch generation rules used by professional software

### Takeaway
Market practice: corners are forced to be needle points (split at sharp angle), each segment between corners is divided into equal stitches (ceil(L/pitch)), curves get shorter stitches via chord-deviation tolerance, start/end tacks are short back-and-forth stitches, and machine speed is reduced automatically for long pitches. Pattern sewers accept 0.05/0.1–12.7 mm pitch, so DST's 12.1 mm is the binding limit.

### Cited Findings
- Ink/Stitch running stitch: path split into pieces where turn angle > ~45° (cos test vs sqrt(0.5)), only if piece >= 2*tolerance, so "corners land on stitch points". Within a piece, stitch placement uses Zhao-Saalfeld sleeve fitting with `tolerance` = max deviation from the true path; tight curves end stitches early -> shorter stitches on curves. Even mode: `ceil(d / stitch_length)` divides remaining distance evenly. `min_stitch_length` default 0.1 (stitches shorter are skipped in strict mode). Helper `split_segment_even_dist` uses `segments = ceil(distance / max_length)`. — [Ink/Stitch running_stitch.py](https://github.com/inkstitch/inkstitch/blob/main/lib/stitches/running_stitch.py)
- Ink/Stitch docs: higher tolerance lets stitches be farther from the path and "sharp corners may be rounded". — [Ink/Stitch bean/running stitch docs](https://inkstitch.org/docs/stitches/bean-stitch/)
- Ink/Stitch tack (start) and lock (end) stitches are placed at the beginning/end of a block and before/after jumps or trims; default "half stitch" = two half stitches back and two forth relative to stitch length; can be forced or suppressed; locks skipped when jump shorter than a "collapse length" unless forced. Bean stitch = each stitch repeated forward/back (triple stitch) for a heavier line. — [Ink/Stitch tack and lock stitches](https://inkstitch.org/docs/stitches/lock-stitches/); [preferences](https://inkstitch.org/docs/preferences/)
- pyembroidery THREE_SMALL tie: interpolation fractions (0.33, 0.66, 0.33, 0) toward the previous (tie-off) or next (tie-on) stitch, clamped to max_stitch. Long stitches: SEW_TO splits into equal stitches (`ceil`), NEEDLE_JUMP splits with jumps. — [pyembroidery EmbEncoder.py](https://github.com/EmbroidePy/pyembroidery/blob/main/pyembroidery/EmbEncoder.py)
- Wilcom places tie-ins inside the shape on the second stitch; tie-ins are needed when the preceding connector was trimmed. — [Wilcom automatic tie-in (snippet)](https://docs.wilcom.com/embroiderystudio/28/en/OnlineHelp/Quality/connectors/connectors-6.htm)
- Brother PS-300B display: a path longer than the maximum stitch length is shown in red. — [PS-300B (snippet)](https://industrialsewingmachine.global.brother/en-ap/software/ps300b/index)
- Machine limits: Brother BAS-326H-484: stitch length 0.05–12.7 mm, 220 x 100 mm area, 2,200 sti/min, 20,000 stitches/program, 999 programs; base BAS-326H 2,800 sti/min only when stitch length <= 4 mm. — [Brother BAS-326H-484 spec](https://industrialsewingmachine.global.brother/en-ap/e_pattern/bas326h484/spec/index.aspx); [BAS-326H spec](https://industrialsewingmachine.global.brother/en-ap/e_pattern/bas326h/spec/index.aspx)
- JUKI AMS-210EN: stitch length 0.1–12.7 mm in 0.05 mm steps; 2,800 sti/min up to 4 mm pitch, "sewing speed is automatically controlled according to the stitching pitch". Older AMS-210D: 2,500 rpm at 0.1–3.0 mm, 2,300 at 3.1–3.8 mm, 2,000 at 3.9–4.0 mm. Intermediate presser: lift 20 mm, stroke standard 4 mm (0–10 mm), variable lower position 0–3.5 mm (max 0–7.0). — [JUKI AMS-210EN catalog](https://www.juki.co.jp/industrial_e/download_e/catalog_e/ams210en1306_7450.pdf); [JUKI AMS-210EN series](https://juki.com/ams-210en-series)
- Leather edge distance (craft rule of thumb, not footwear standard): stitch line set back about one leather thickness; finer grain allows closer; thin (~1 mm) leather needs a wider margin; cap around 1/4 in. — [leatherworker.net: distance from edge](https://leatherworker.net/forum/topic/86255-distance-from-the-edge); [leatherworker.net: stitch border](https://leatherworker.net/forum/topic/62723-stitch-border)
- SPI conversion: SPI = 25.4 / stitch length mm; 3 mm ≈ 8.5 SPI, 4 mm ≈ 6.5 SPI; hobby guidance 5–6 SPI rugged, 7–9 SPI fine work. — [Sailrite](https://www.sailrite.com/leatherworking-techniques-to-know); [Lee Valley chisels](https://www.leevalley.com/en-gb/shop/tools/hand-tools/chisels/specialty/76712-leather-stitching-chisels-and-awl-sets)
- Footwear seam strength is tested by ISO 17697:2016 / SATRA TM180; a SATRA case attributed a seam failure (upper tearing) to "little stitching margin" and over-skived edge. An adidas seam-strength procedure uses a 17 needles-per-inch jig (≈1.5 mm pitch) based on ISO 17697-A. — [ISO 17697:2016](https://www.iso.org/standard/60979.html); [SATRA TM180](https://satra.com/test_methods/detail.php?id=140); [SATRA bulletin](https://www.satra.com/bulletin/article.php?id=2774); [adidas procedure (Google Doc, snippet)](https://docs.google.com/document/d/1EdwtUuF30esN89ro5zvtYIn4pOtcF5iF/export?format=pdf)

### Inferences
- Recommended generator: (1) detect corners (angle threshold ~30–45°, configurable) and force needle points there; (2) for each segment between corners, n = ceil(L / pitch_target), pitch = L/n (equal division); (3) on curves, subdivide by chord-deviation tolerance (e.g. 0.1–0.2 mm) so tight radii get shorter stitches; (4) clamp every record to <= 12.1 mm (DST) even though machines allow 12.7 mm; (5) drop/merge stitches shorter than a min (≈0.3–0.5 mm in leather, to avoid perforating/tearing — no source found for the exact number; Ink/Stitch uses 0.1 mm for fabric); (6) start/end backtack: 2–3 stitches reverse over the seam line (pyembroidery 0.33/0.66 pattern or Ink/Stitch half-stitch), or condensed (short) stitches; avoid adding auto-ties when the path already has them (Melco).
- Speed: emit/plan longer pitches with lower speed (machines auto-limit above ~4 mm). DST carries no speed, so speed lives in machine parameters or the vendor format.
- For leather, a tack that re-enters the same holes (backtack on the same line, same points) is preferable to new holes near existing ones; ensure backtack points coincide exactly with the forward points (no 0.1 mm rounding drift — pyembroidery does NOT round interpolated tie points, so the project should round in absolute coordinates, then diff).
- Always compute DST deltas from rounded absolute positions (accumulate in absolute 0.1 mm integers) to avoid cumulative drift.

### Gaps
- No primary source found for footwear-industry stitch density (stitches/cm) or edge-distance standards for shoe uppers (likely in paywalled SATRA/brand specs); figures above are craft rules of thumb.
- No primary source found for "first stitches slow start" values on pattern sewers (it is a machine parameter on Brother/JUKI/Dahao; manuals blocked).
- No published minimum needle-hole spacing for leather found.

## 4. Sewing order/path optimization; presser considerations

### Takeaway
Market software offers automatic sequencing (Brother PS-300B "auto sequence" computes multiple sewing orders for the user to choose) and presser/feed behaviour is configured per machine (intermediate presser stroke/height); DST cannot encode presser height.

### Cited Findings
- PS-300B v2.50: "auto sequence function can calculate the multiple sewing order and you can select the preferable result"; "sequence play" mode added to confirm sewing order. — [PS-300B v2.50 new features](https://industrialsewingmachine.global.brother/-/media/ap2/ism/upgrade-program-file/ps300b_v250_new_feature_en.pdf?rev=-1)
- JUKI PS800 software: "all kinds of control instructions can be added to any points of sewing". — [JUKI PS800 pattern manual (snippet)](https://www.juki.co.jp/industrial_j/download_j/manual_j/ps800_8045/ps800-8045%20series/menu/pattern/pattern_eg.pdf)
- JUKI AMS-210EN intermediate presser: stroke 0–10 mm (std 4), variable lower position 0–3.5 mm (max 7.0). — [JUKI AMS-210EN catalog](https://www.juki.co.jp/industrial_e/download_e/catalog_e/ams210en1306_7450.pdf)

### Inferences
- Implement a nearest-neighbour + 2-opt (or TSP-style) order with direction reversal of each open path, minimizing total feed distance; respect user-locked order constraints (e.g. inner seams before outer). Compare count of trims too, since each trim costs time.
- Commands like presser height change, thread tension change, or speed change per point exist in vendor formats (JUKI/Brother) but not in DST; if needed, they must be set on the machine or the target's native format.

### Gaps
- No primary documentation found on presser-foot behaviour at sharp turns (e.g. needle-down pivot) for pattern sewers; manuals were blocked.

## 5. Simulation / verification practices

### Takeaway
Vendor software shows the needle path, order (sequence play), and flags over-length segments in red; machines rely on header extents and controller checks against the sewing area. Cycle-time estimation can be computed from stitches × speed(pitch) + feeds + trims.

### Cited Findings
- PS-300B: slow-draw preview and newer "sequence play"; over-max-length lines displayed in red. — [PS-300B v2.50 new features](https://industrialsewingmachine.global.brother/-/media/ap2/ism/upgrade-program-file/ps300b_v250_new_feature_en.pdf?rev=-1)
- Speed depends on pitch (2,800 sti/min only up to 4 mm on BAS-326H and AMS-210EN; stepped speeds on AMS-210D). — [JUKI AMS-210EN catalog](https://www.juki.co.jp/industrial_e/download_e/catalog_e/ams210en1306_7450.pdf); [Brother BAS-326H spec](https://industrialsewingmachine.global.brother/en-ap/e_pattern/bas326h/spec/index.aspx)
- Sewing area example: 220 × 100 mm (BAS-326H). DST header carries +X/-X/+Y/-Y extents. — [Brother BAS-326H spec](https://industrialsewingmachine.global.brother/en-ap/e_pattern/bas326h/spec/index.aspx); [pyembroidery DstWriter.py](https://github.com/EmbroidePy/pyembroidery/blob/main/pyembroidery/DstWriter.py)

### Inferences
- Verification checklist for the project's exporter: every record |dx|,|dy| <= 121; extents within machine area (minus clamp margin) relative to the machine origin; no unintended runs of >= N jumps (N = machine trim count); no stitch shorter than min; corners present; first/last stitch tack present; stitch count <= machine program limit (e.g. 20,000 on BAS-326H-484); round-trip read with pyembroidery to confirm.
- Cycle-time estimate: sum over stitches of 60 / speed(pitch) + feed moves at machine feed speed + trim time + start/stop ramps (needs per-machine parameters; no published values found).

### Gaps
- No published formula for cycle time from Brother/JUKI/Dahao software; no documentation found on collision (clamp/presser vs. template) checking in vendor software.
