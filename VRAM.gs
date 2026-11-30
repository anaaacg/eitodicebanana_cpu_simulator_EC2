/**
 * EitoDiceBanana CPU Simulator
 * Virtual Memory Visualization (VRAM) & Live Activity Monitor
 *
 * Renders the full 512-byte Virtual Address Space (000h - 1FFh) as a
 * 32 x 16 hexadecimal matrix (mirroring MEMORIA physical RAM) and
 * shows what functionality VRAM is fulfilling live during execution:
 * - Instruction Fetch / Decode (Code Segment 000h - 07Fh, L1I)
 * - Data Reads / Writes (Data Segment 080h - 1FFh, L1D / Write-Through)
 * - Page Faults, FIFO Victim Evictions, Swap Out (Dirty), Swap In
 * - Pinned I/O Buffers (0E8h-0EFh KBD, 0F8h-0FFh LCD) & MMIO (1F8h-1FFh)
 */

const VRAM_SHEET_NAME = "VRAM";
const VRAM_HIGHLIGHT_KEY = "EDB_VRAM_HIGHLIGHT";
const VRAM_LAST_FAULT_KEY = "EDB_VRAM_LAST_FAULT";
const VRAM_ACTIVITY_KEY = "EDB_VRAM_ACTIVITY";

const VRAM_COLORS = {
  codeBg: "#29271F",
  residentBg: "#242427",
  dirtyBg: "#362D1D",
  swapBg: "#1E293B",
  swapText: "#93C5FD",
  nonResidentBg: "#1A1A1D",
  nonResidentText: "#71717A",
  pinnedIoBg: "#1C2D2A",
  mmioBg: "#1D312B",
  mmioText: "#6EE7B7"
};

const VRAM_LAYOUT = {
  sheet: VRAM_SHEET_NAME,
  startRow: 6,
  startColumn: 2, // B
  rows: 32,
  columns: 16,
  colVPN: 18,    // R
  colStatus: 19, // S
  panelStartCol: 21 // U
};

// ============================================================
// SHEET ACCESS & HELPERS
// ============================================================

function vramSheetIfExists_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) return null;
  return ss.getSheetByName(VRAM_SHEET_NAME);
}

function vramSheet_() {
  const sheet = vramSheetIfExists_();
  if (!sheet) {
    throw new Error('Sheet "' + VRAM_SHEET_NAME + '" not found. Run setupVRAMSheet() first.');
  }
  return sheet;
}

function vramAddressToCell_(virtualAddress) {
  validateVirtualAddress_(virtualAddress);
  return {
    row: VRAM_LAYOUT.startRow + Math.floor(virtualAddress / 16),
    column: VRAM_LAYOUT.startColumn + (virtualAddress % 16)
  };
}

function vramHex3_(value) {
  return Number(value).toString(16).toUpperCase().padStart(3, "0");
}

function vramMnemonic_(virtualAddress, value) {
  if (virtualAddress < 0x80) {
    const extra = {
      0x05: "IN reg, [KBD]",
      0x06: "OUT [LCD], reg"
    };
    if (extra[value]) return extra[value];
    if (typeof getMnemonic === "function") {
      return getMnemonic(value);
    }
  }
  if (value >= 32 && value <= 126) {
    return "ASCII '" + String.fromCharCode(value) + "'";
  }
  return "-";
}

function vramDescribeSegment_(virtualAddress, vpn) {
  if (typeof isKeyboardMappedAddress_ === "function" &&
      isKeyboardMappedAddress_(virtualAddress)) {
    return "KBD MMIO (1F8h-1FFh)";
  }
  if (virtualAddress >= 0xE8 && virtualAddress <= 0xEF) {
    return "KBD FIFO (0E8h-0EFh)";
  }
  if (virtualAddress >= 0xF8 && virtualAddress <= 0xFF) {
    return "LCD BUFFER (0F8h-0FFh)";
  }
  if (virtualAddress < 0x80) {
    return "CODE (VPN " + vpn + ")";
  }
  return "DATA (VPN " + vpn + ")";
}

/**
 * Reads all 256 physical RAM bytes from MEMORIA!B6:Q21 in a single batch call.
 */
function vramReadPhysicalMatrixBytes_() {
  const bytes = Array(VM_PHYSICAL_RAM_SIZE).fill(0);
  let memSheet = null;
  try {
    memSheet = memorySheet_();
  } catch (error) {
    return bytes;
  }

  const values = memSheet.getRange(
    MEMORY_LAYOUT.startRow,
    MEMORY_LAYOUT.startColumn,
    16,
    16
  ).getDisplayValues();

  for (let r = 0; r < 16; r++) {
    for (let c = 0; c < 16; c++) {
      const addr = r * 16 + c;
      const raw = String(values[r][c] || "00").trim();
      const parsed = parseInt(raw, 16);
      bytes[addr] = Number.isInteger(parsed) && parsed >= 0 && parsed <= 255 ? parsed : 0;
    }
  }

  return bytes;
}

function vramCellVisualForAddress_(virtualAddress, entry, paging) {
  const C = CONFIG.COLORS;
  const vpn = Math.floor(virtualAddress / VIRTUAL_PAGE_SIZE);

  if (typeof isKeyboardMappedAddress_ === "function" &&
      isKeyboardMappedAddress_(virtualAddress)) {
    return { bg: VRAM_COLORS.mmioBg, fg: VRAM_COLORS.mmioText };
  }

  if (entry && entry.present === 1) {
    if (entry.pfn === 7 &&
        ((virtualAddress >= 0xE8 && virtualAddress <= 0xEF) ||
         (virtualAddress >= 0xF8 && virtualAddress <= 0xFF))) {
      return { bg: VRAM_COLORS.pinnedIoBg, fg: VRAM_COLORS.mmioText };
    }
    if (virtualAddress < 0x80) {
      return { bg: VRAM_COLORS.codeBg, fg: C.white };
    }
    if (entry.dirty === 1) {
      return { bg: VRAM_COLORS.dirtyBg, fg: C.yellow };
    }
    return { bg: VRAM_COLORS.residentBg, fg: C.white };
  }

  const inSwap = paging && paging.swapPages &&
    Object.prototype.hasOwnProperty.call(paging.swapPages, String(vpn));

  if (inSwap) {
    return { bg: VRAM_COLORS.swapBg, fg: VRAM_COLORS.swapText };
  }

  return { bg: VRAM_COLORS.nonResidentBg, fg: VRAM_COLORS.nonResidentText };
}

/**
 * Builds the complete 512-byte virtual memory image combining:
 * - Physical RAM (for resident pages, Present = 1)
 * - Emulated Swap store (for evicted dirty pages)
 * - Backing store pageData (for non-resident clean pages)
 * - Live Keyboard FIFO window mapped into virtual MMIO (1F8h-1FFh)
 */
function vramBuildSnapshot_() {
  const pageTable = getPageTable_();
  const paging = getPagingState_();
  const ramBytes = vramReadPhysicalMatrixBytes_();

  const kbdCountRaw = PropertiesService
    .getDocumentProperties()
    .getProperty(typeof KEYBOARD_QUEUE_COUNT_KEY !== "undefined" ? KEYBOARD_QUEUE_COUNT_KEY : "EDB_KEYBOARD_QUEUE_COUNT");
  const kbdCount = Math.max(0, Math.min(8, Number(kbdCountRaw) || 0));

  const virtualBytes = Array(VIRTUAL_MEMORY_SIZE).fill(0);
  const pages = [];
  let residentCount = 0;
  let swapCount = 0;
  let dirtyCount = 0;

  for (let vpn = 0; vpn < VIRTUAL_PAGE_COUNT; vpn++) {
    const entry = pageTable.entries[vpn];
    const isPresent = entry && entry.present === 1 && isValidPFN(entry.pfn);
    const inSwap = Boolean(
      !isPresent &&
      paging.swapPages &&
      Object.prototype.hasOwnProperty.call(paging.swapPages, String(vpn))
    );
    const hasBacking = Boolean(
      !isPresent &&
      !inSwap &&
      paging.pageData &&
      Object.prototype.hasOwnProperty.call(paging.pageData, String(vpn))
    );

    let pageBytes;
    let locationText;
    let flagText;
    let stateLabel;

    if (isPresent) {
      residentCount++;
      if (entry.dirty === 1) dirtyCount++;

      const physBase = entry.pfn * VIRTUAL_PAGE_SIZE;
      pageBytes = ramBytes.slice(physBase, physBase + VIRTUAL_PAGE_SIZE);

      if (typeof isPagingPinnedFrame_ === "function" && isPagingPinnedFrame_(entry.pfn)) {
        locationText = "PINNED PFN 7";
        stateLabel = "PINNED I/O";
      } else {
        locationText = "RAM [PFN " + entry.pfn + "]";
        stateLabel = entry.dirty === 1 ? "DIRTY" : "RESIDENT";
      }
      flagText = "P=1 D=" + entry.dirty + " R=" + entry.referenced;
    } else if (inSwap) {
      swapCount++;
      pageBytes = paging.swapPages[vpn].slice();
      locationText = "SWAP (DISK)";
      flagText = "P=0 IN SWAP";
      stateLabel = "SWAP";
    } else if (hasBacking) {
      pageBytes = paging.pageData[vpn].slice();
      locationText = "BACKING (P=0)";
      flagText = "P=0 NON-RES";
      stateLabel = "BACKING";
    } else {
      pageBytes = Array(VIRTUAL_PAGE_SIZE).fill(0);
      locationText = "BACKING (P=0)";
      flagText = "P=0 EMPTY";
      stateLabel = "BACKING";
    }

    for (let offset = 0; offset < VIRTUAL_PAGE_SIZE; offset++) {
      const vAddr = vpn * VIRTUAL_PAGE_SIZE + offset;
      let b = pageBytes[offset];

      // Keep 1F8h-1FFh synchronized with the live Keyboard FIFO stored at E8h-EFh.
      if (vAddr >= 0x1F8 && vAddr <= 0x1FF) {
        const kbdIndex = vAddr - 0x1F8;
        b = kbdIndex < kbdCount ? ramBytes[0xE8 + kbdIndex] : 0;
        flagText = "1F8-1FF: MMIO";
      }

      virtualBytes[vAddr] = isValidByte(b) ? b : 0;
    }

    pages.push({
      vpn: vpn,
      entry: entry,
      isPresent: isPresent,
      inSwap: inSwap,
      pfn: isPresent ? entry.pfn : null,
      dirty: isPresent ? entry.dirty : 0,
      referenced: isPresent ? entry.referenced : 0,
      locationText: locationText,
      flagText: flagText,
      stateLabel: stateLabel
    });
  }

  return {
    virtualBytes: virtualBytes,
    pages: pages,
    pageTable: pageTable,
    paging: paging,
    counts: {
      resident: residentCount,
      inSwap: swapCount,
      dirty: dirtyCount,
      pageFaults: Number(paging.pageFaults || 0)
    }
  };
}

// ============================================================
// SHEET SETUP & LAYOUT
// ============================================================

/**
 * Creates or updates the dedicated "VRAM" sheet non-destructively.
 * Safe to run repeatedly; never modifies other simulator sheets.
 */
function setupVRAMSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error("Active spreadsheet not found.");

  let sheet = ss.getSheetByName(VRAM_SHEET_NAME);
  if (!sheet) {
    const paginas = ss.getSheetByName("PAGINAS");
    const insertIndex = paginas ? paginas.getIndex() : ss.getSheets().length;
    sheet = ss.insertSheet(VRAM_SHEET_NAME, insertIndex);
  }

  const C = CONFIG.COLORS;

  if (sheet.getMaxRows() < 42) {
    sheet.insertRowsAfter(sheet.getMaxRows(), 42 - sheet.getMaxRows());
  }
  if (sheet.getMaxColumns() < 26) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), 26 - sheet.getMaxColumns());
  }

  sheet.getRange(1, 1, 42, 26).breakApart();
  sheet.clear();
  sheet.clearConditionalFormatRules();

  sheet.getRange(1, 1, 42, 26)
    .setBackground(C.background)
    .setFontColor(C.white)
    .setFontFamily("Roboto Mono")
    .setFontSize(9)
    .setVerticalAlignment("middle");

  sheet.setHiddenGridlines(true);
  sheet.setTabColor(C.yellow);
  sheet.setFrozenRows(3);

  // Column widths tuned so 32x16 matrix + Page column + Live Panel fit cleanly on screen.
  sheet.setColumnWidth(1, 52);
  for (let col = 2; col <= 17; col++) {
    sheet.setColumnWidth(col, 42);
  }
  sheet.setColumnWidth(18, 92);  // R: VPN + Range
  sheet.setColumnWidth(19, 128); // S: Physical mapping / Swap / Backing
  sheet.setColumnWidth(20, 18);  // T: Spacer
  sheet.setColumnWidth(21, 122); // U: Left labels
  sheet.setColumnWidth(22, 85);  // V
  sheet.setColumnWidth(23, 85);  // W
  sheet.setColumnWidth(24, 112); // X: Right labels
  sheet.setColumnWidth(25, 85);  // Y
  sheet.setColumnWidth(26, 85);  // Z

  sheet.setRowHeights(1, 3, 26);
  sheet.setRowHeights(4, 34, 22);

  // Title banner
  sheet.getRange("B2:Z2").merge()
    .setValue("EitoDiceBanana  /  VIRTUAL MEMORY (VRAM)")
    .setBackground(C.background)
    .setFontColor(C.yellow)
    .setFontSize(17)
    .setFontWeight("bold");

  sheet.getRange("B3:Z3").merge()
    .setValue("512 BYTE VIRTUAL ADDRESS SPACE (000h - 1FFh)  |  16 PAGES x 32 BYTES  |  LIVE MMU, SWAP & MMIO VIEW")
    .setFontColor(C.muted)
    .setFontSize(9);

  // Matrix headers
  sheet.getRange("B4:Q4").merge()
    .setValue("VIRTUAL MEMORY MATRIX (000h - 1FFh)")
    .setBackground(C.panelAlt)
    .setFontColor(C.yellow)
    .setFontWeight("bold")
    .setHorizontalAlignment("left");

  sheet.getRange("R4:S4").merge()
    .setValue("PAGE MAPPING")
    .setBackground(C.panelAlt)
    .setFontColor(C.yellow)
    .setFontWeight("bold")
    .setHorizontalAlignment("center");

  // Column hex offsets 0..F
  const colHeaders = [];
  for (let c = 0; c < 16; c++) {
    colHeaders.push(c.toString(16).toUpperCase());
  }
  sheet.getRange(5, 2, 1, 16)
    .setValues([colHeaders])
    .setBackground(C.background)
    .setFontColor(C.yellow)
    .setFontWeight("bold")
    .setHorizontalAlignment("center");

  sheet.getRange("R5:S5")
    .setValues([["PAGE / RANGE", "LOCATION / FLAGS"]])
    .setBackground(C.background)
    .setFontColor(C.muted)
    .setFontWeight("bold")
    .setFontSize(8)
    .setHorizontalAlignment("center");

  // Row hex base addresses 000..1F0
  const rowLabels = [];
  for (let r = 0; r < 32; r++) {
    rowLabels.push([vramHex3_(r * 16)]);
  }
  sheet.getRange(6, 1, 32, 1)
    .setNumberFormat("@")
    .setValues(rowLabels)
    .setFontColor(C.yellow)
    .setFontWeight("bold")
    .setHorizontalAlignment("center");

  sheet.getRange(6, 2, 32, 16)
    .setNumberFormat("@")
    .setHorizontalAlignment("center");

  sheet.getRange(6, 18, 32, 2)
    .setBackground(C.panel)
    .setHorizontalAlignment("center")
    .setFontSize(8);

  // Page boundary horizontal dividers (every 2 rows = 32 bytes)
  for (let vpn = 0; vpn < VIRTUAL_PAGE_COUNT; vpn++) {
    const firstRow = VRAM_LAYOUT.startRow + vpn * 2;
    sheet.getRange(firstRow, 2, 1, 18).setBorder(
      true, null, null, null, null, null,
      vpn === 4 ? C.yellow : C.border,
      SpreadsheetApp.BorderStyle.SOLID
    );
  }

  // Right-side Panel 1: Live VRAM Functionality
  sheet.getRange("U4:Z4").merge()
    .setValue("1. LIVE VRAM FUNCTIONALITY (EN VIVO)")
    .setBackground(C.panelAlt)
    .setFontColor(C.yellow)
    .setFontWeight("bold");

  sheet.getRange("U6:U7").merge()
    .setValue("ACTIVE ROLE")
    .setFontColor(C.muted)
    .setFontWeight("bold");
  sheet.getRange("V6:Z7").merge()
    .setBackground(C.panel)
    .setFontColor(C.green)
    .setFontWeight("bold")
    .setWrap(true)
    .setHorizontalAlignment("left");

  const pairRows = [8, 9, 10, 12, 13];
  pairRows.forEach(function(r) {
    sheet.getRange(r, 21).setFontColor(C.muted).setFontWeight("bold").setFontSize(8);
    sheet.getRange(r, 22, 1, 2).merge()
      .setBackground(C.panel).setFontColor(C.white).setFontWeight("bold").setHorizontalAlignment("center");
    sheet.getRange(r, 24).setFontColor(C.muted).setFontWeight("bold").setFontSize(8);
    sheet.getRange(r, 25, 1, 2).merge()
      .setBackground(C.panel).setFontColor(C.white).setFontWeight("bold").setHorizontalAlignment("center");
  });

  sheet.getRange("U11")
    .setValue("CACHE / BUS")
    .setFontColor(C.muted)
    .setFontWeight("bold")
    .setFontSize(8);
  sheet.getRange("V11:Z11").merge()
    .setBackground(C.panel)
    .setFontColor(C.white)
    .setFontWeight("bold")
    .setHorizontalAlignment("center");

  sheet.getRange("U15:Z16").merge()
    .setValue("VRAM unifica los 512 bytes virtuales (000h-1FFh): páginas residentes en RAM, páginas sucias expulsadas a Swap, respaldo limpio y alias MMIO 1F8h-1FFh.")
    .setBackground(C.panelAlt)
    .setFontColor(C.muted)
    .setFontSize(8)
    .setWrap(true);

  // Right-side Panel 2: Byte Inspector
  sheet.getRange("U18:Z18").merge()
    .setValue("2. VRAM BYTE INSPECTOR")
    .setBackground(C.panelAlt)
    .setFontColor(C.yellow)
    .setFontWeight("bold");

  const inspectorLabels = [
    [20, "ADDRESS"],
    [21, "HEX"],
    [22, "BINARY"],
    [23, "DEC / ASCII"],
    [24, "MNEMONIC"]
  ];
  inspectorLabels.forEach(function(item) {
    sheet.getRange(item[0], 21)
      .setValue(item[1])
      .setFontColor(C.muted)
      .setFontWeight("bold")
      .setFontSize(8);
    sheet.getRange(item[0], 22, 1, 5).merge()
      .setBackground(C.panel)
      .setFontColor(C.yellow)
      .setFontWeight("bold")
      .setHorizontalAlignment("center")
      .setNumberFormat("@");
  });

  // Right-side Panel 3: Color Legend
  sheet.getRange("U26:Z26").merge()
    .setValue("3. SEGMENTS & COLOR LEGEND")
    .setBackground(C.panelAlt)
    .setFontColor(C.yellow)
    .setFontWeight("bold");

  const legendItems = [
    [28, "CODE", VRAM_COLORS.codeBg, C.white, "000h-07Fh: Code Segment (VPN 0-3, L1I Fetch)"],
    [29, "RESIDENT", VRAM_COLORS.residentBg, C.white, "P=1, D=0: Page mapped cleanly in RAM"],
    [30, "DIRTY", VRAM_COLORS.dirtyBg, C.yellow, "P=1, D=1: Modified in RAM (needs Swap if evicted)"],
    [31, "PIN I/O", VRAM_COLORS.pinnedIoBg, VRAM_COLORS.mmioText, "Frame 7: KBD 0E8h-0EFh & LCD 0F8h-0FFh"],
    [32, "SWAP", VRAM_COLORS.swapBg, VRAM_COLORS.swapText, "P=0: Evicted dirty page preserved in Swap"],
    [33, "BACKING", VRAM_COLORS.nonResidentBg, VRAM_COLORS.nonResidentText, "P=0: Non-resident page on backing store"],
    [34, "MMIO", VRAM_COLORS.mmioBg, VRAM_COLORS.mmioText, "1F8h-1FFh: Keyboard FIFO MMIO alias"],
    [35, "READ", C.green, C.background, "Last virtual byte READ (green highlight)"],
    [36, "WRITE", C.yellow, C.background, "Last virtual byte WRITTEN (yellow highlight)"],
    [37, "FAULT", C.red, C.background, "PAGE FAULT triggered on access (red)"]
  ];

  legendItems.forEach(function(item) {
    const r = item[0];
    sheet.getRange(r, 21)
      .setValue(item[1])
      .setBackground(item[2])
      .setFontColor(item[3])
      .setFontWeight("bold")
      .setFontSize(8)
      .setHorizontalAlignment("center");
    sheet.getRange(r, 22, 1, 5).merge()
      .setValue(item[4])
      .setBackground(C.panel)
      .setFontColor(C.muted)
      .setFontSize(8)
      .setHorizontalAlignment("left");
  });

  PropertiesService.getDocumentProperties().deleteProperty(VRAM_HIGHLIGHT_KEY);
  PropertiesService.getDocumentProperties().deleteProperty(VRAM_LAST_FAULT_KEY);

  syncVRAMDisplay({
    operation: "READY",
    accessType: "-",
    role: "IDLE / READY — 512 B virtuales mapeados (VPN 0-7 en RAM, VPN 8-15 no residentes)",
    virtualAddress: null,
    physicalAddress: null,
    value: null,
    cachePath: "L1I (Code) | L1D -> L2 -> RAM (Data)"
  });

  SpreadsheetApp.flush();
  return true;
}

/**
 * Opens the VRAM sheet, creating it non-destructively if missing and syncing live state.
 */
function openVRAMSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!vramSheetIfExists_()) {
    setupVRAMSheet();
  } else {
    syncVRAMDisplay();
  }
  ss.setActiveSheet(ss.getSheetByName(VRAM_SHEET_NAME));
  ss.toast("VRAM 512-byte live matrix synchronized", "EitoDiceBanana", 3);
}

// ============================================================
// MATRIX & PANEL SYNCHRONIZATION
// ============================================================

function vramUpdateLivePanel_(sheet, snapshot, info) {
  const C = CONFIG.COLORS;
  const data = info || {};

  const savedRaw = PropertiesService.getDocumentProperties().getProperty(VRAM_ACTIVITY_KEY);
  let lastSaved = {};
  if (savedRaw) {
    try { lastSaved = JSON.parse(savedRaw); } catch (e) { lastSaved = {}; }
  }

  const state = Object.assign({
    role: "IDLE / READY — 512 B virtuales listos para ejecución",
    operation: "READY",
    accessType: "-",
    virtualAddress: null,
    physicalAddress: null,
    value: null,
    cachePath: "L1I / L1D -> L2 -> RAM"
  }, lastSaved, data);

  PropertiesService.getDocumentProperties().setProperty(VRAM_ACTIVITY_KEY, JSON.stringify(state));

  const vAddr = state.virtualAddress;
  const hasAddr = isValidVirtualAddress(vAddr);
  const vpn = hasAddr ? Math.floor(vAddr / VIRTUAL_PAGE_SIZE) : null;
  const offset = hasAddr ? (vAddr % VIRTUAL_PAGE_SIZE) : null;

  const vAddrText = hasAddr ? vramHex3_(vAddr) + "h (" + vAddr + ")" : "--";
  const segText = hasAddr ? vramDescribeSegment_(vAddr, vpn) : "-";
  const vpnOffText = hasAddr ? "VPN " + vpn + " | Off " + byteToHex_(offset) + "h" : "--";

  let physText = "--";
  if (hasAddr) {
    const pg = snapshot.pages[vpn];
    if (typeof isKeyboardMappedAddress_ === "function" && isKeyboardMappedAddress_(vAddr)) {
      physText = "MMIO -> RAM " + byteToHex_(0xE8 + (vAddr - 0x1F8)) + "h";
    } else if (pg && pg.isPresent) {
      const pa = pg.pfn * VIRTUAL_PAGE_SIZE + offset;
      physText = "PFN " + pg.pfn + " -> " + byteToHex_(pa) + "h";
    } else if (pg && pg.inSwap) {
      physText = "IN SWAP (Evicted)";
    } else {
      physText = "NON-RESIDENT (P=0)";
    }
  }

  const panelGrid = [
    ["ACTIVE ROLE", state.role, "", "", "", ""],
    ["", "", "", "", "", ""],
    ["OPERATION", state.operation, "", "ACCESS TYPE", state.accessType, ""],
    ["VIRTUAL ADDR", vAddrText, "", "SEGMENT", segText, ""],
    ["VPN / OFFSET", vpnOffText, "", "PHYSICAL MAP", physText, ""],
    ["CACHE / BUS", state.cachePath, "", "", "", ""],
    ["RESIDENT", snapshot.counts.resident + " / 16", "", "IN SWAP", snapshot.counts.inSwap + " páginas", ""],
    ["DIRTY PAGES", String(snapshot.counts.dirty), "", "PAGE FAULTS", String(snapshot.counts.pageFaults), ""]
  ];

  sheet.getRange(6, 21, 8, 6).setValues(panelGrid);

  let opBg = C.panel;
  let opFg = C.green;
  if (state.operation.indexOf("FAULT") !== -1 || state.operation.indexOf("SWAP OUT") !== -1) {
    opBg = C.red;
    opFg = C.background;
  } else if (state.operation.indexOf("WRITE") !== -1) {
    opBg = C.yellow;
    opFg = C.background;
  } else if (state.operation.indexOf("SWAP IN") !== -1 || state.operation.indexOf("MMIO") !== -1) {
    opBg = VRAM_COLORS.swapBg;
    opFg = VRAM_COLORS.swapText;
  }
  sheet.getRange(8, 22).setBackground(opBg).setFontColor(opFg);

  let roleFg = C.green;
  if (state.operation.indexOf("FAULT") !== -1) roleFg = C.red;
  else if (state.operation.indexOf("WRITE") !== -1) roleFg = C.yellow;
  else if (state.operation.indexOf("SWAP IN") !== -1 || state.operation.indexOf("MMIO") !== -1) roleFg = VRAM_COLORS.swapText;
  sheet.getRange(6, 22).setFontColor(roleFg);

  if (hasAddr) {
    const val = isValidByte(state.value) ? state.value : snapshot.virtualBytes[vAddr];
    const asciiExtra = (val >= 32 && val <= 126) ? " ('" + String.fromCharCode(val) + "')" : "";
    sheet.getRange(20, 22, 5, 1).setValues([
      [vramHex3_(vAddr) + "h"],
      [byteToHex_(val)],
      [byteToBinary_(val)],
      [String(val) + asciiExtra],
      [vramMnemonic_(vAddr, val)]
    ]);
  } else {
    sheet.getRange(20, 22, 5, 1).setValues([["--"], ["--"], ["--"], ["--"], ["-"]]);
  }
}

function vramClearHighlight_(sheet, pageTable, paging) {
  const props = PropertiesService.getDocumentProperties();
  const prev = props.getProperty(VRAM_HIGHLIGHT_KEY);
  if (prev !== null) {
    const addr = Number(prev);
    if (isValidVirtualAddress(addr)) {
      const vpn = Math.floor(addr / VIRTUAL_PAGE_SIZE);
      const entry = pageTable.entries[vpn];
      const visual = vramCellVisualForAddress_(addr, entry, paging);
      const pos = vramAddressToCell_(addr);
      sheet.getRange(pos.row, pos.column)
        .setBackground(visual.bg)
        .setFontColor(visual.fg)
        .setFontWeight("normal");
    }
  }
  props.deleteProperty(VRAM_HIGHLIGHT_KEY);
}

function vramHighlightCell_(sheet, virtualAddress, operation, pageTable, paging) {
  const C = CONFIG.COLORS;
  vramClearHighlight_(sheet, pageTable, paging);

  const pos = vramAddressToCell_(virtualAddress);
  const action = String(operation || "READ").toUpperCase();
  const bg = action === "FAULT" ? C.red : (action === "WRITE" ? C.yellow : C.green);

  sheet.getRange(pos.row, pos.column)
    .setBackground(bg)
    .setFontColor(C.background)
    .setFontWeight("bold");

  PropertiesService.getDocumentProperties()
    .setProperty(VRAM_HIGHLIGHT_KEY, String(virtualAddress));
}

/**
 * Full batched sync of the 32x16 matrix, page sidebar, and live panel.
 */
function syncVRAMDisplay(activityInfo) {
  const sheet = vramSheetIfExists_();
  if (!sheet) return false;

  const snapshot = vramBuildSnapshot_();
  const C = CONFIG.COLORS;

  const hexMatrix = [];
  const bgMatrix = [];
  const fgMatrix = [];

  for (let r = 0; r < 32; r++) {
    const hexRow = [];
    const bgRow = [];
    const fgRow = [];
    for (let c = 0; c < 16; c++) {
      const vAddr = r * 16 + c;
      const vpn = Math.floor(vAddr / VIRTUAL_PAGE_SIZE);
      const pg = snapshot.pages[vpn];
      const visual = vramCellVisualForAddress_(vAddr, pg.entry, snapshot.paging);

      hexRow.push(byteToHex_(snapshot.virtualBytes[vAddr]));
      bgRow.push(visual.bg);
      fgRow.push(visual.fg);
    }
    hexMatrix.push(hexRow);
    bgMatrix.push(bgRow);
    fgMatrix.push(fgRow);
  }

  sheet.getRange(6, 2, 32, 16)
    .setValues(hexMatrix)
    .setBackgrounds(bgMatrix)
    .setFontColors(fgMatrix)
    .setFontWeight("normal");

  const metaValues = [];
  const metaColors = [];
  for (let vpn = 0; vpn < VIRTUAL_PAGE_COUNT; vpn++) {
    const pg = snapshot.pages[vpn];
    const startH = vramHex3_(vpn * VIRTUAL_PAGE_SIZE);
    const endH = vramHex3_((vpn + 1) * VIRTUAL_PAGE_SIZE - 1);

    let locColor = C.muted;
    if (pg.isPresent) {
      locColor = pg.pfn === 7 ? VRAM_COLORS.mmioText : (pg.dirty === 1 ? C.yellow : C.green);
    } else if (pg.inSwap) {
      locColor = VRAM_COLORS.swapText;
    }

    metaValues.push(["PAGE " + vpn, pg.locationText]);
    metaColors.push([C.white, locColor]);

    metaValues.push([startH + "-" + endH + "h", pg.flagText]);
    metaColors.push([C.muted, pg.inSwap ? VRAM_COLORS.swapText : (pg.isPresent ? C.white : C.muted)]);
  }

  sheet.getRange(6, 18, 32, 2)
    .setValues(metaValues)
    .setFontColors(metaColors);

  PropertiesService.getDocumentProperties().deleteProperty(VRAM_HIGHLIGHT_KEY);
  vramUpdateLivePanel_(sheet, snapshot, activityInfo);
  return true;
}

/**
 * Updates only the 2 matrix rows + R:S mapping for a single VPN (fast incremental update).
 */
function vramSyncSinglePageRows_(sheet, vpn, snapshot) {
  const C = CONFIG.COLORS;
  const pg = snapshot.pages[vpn];
  const startRow = VRAM_LAYOUT.startRow + vpn * 2;
  const startAddr = vpn * VIRTUAL_PAGE_SIZE;

  const hexRows = [[], []];
  const bgRows = [[], []];
  const fgRows = [[], []];

  for (let rowHalf = 0; rowHalf < 2; rowHalf++) {
    for (let c = 0; c < 16; c++) {
      const vAddr = startAddr + rowHalf * 16 + c;
      const visual = vramCellVisualForAddress_(vAddr, pg.entry, snapshot.paging);
      hexRows[rowHalf].push(byteToHex_(snapshot.virtualBytes[vAddr]));
      bgRows[rowHalf].push(visual.bg);
      fgRows[rowHalf].push(visual.fg);
    }
  }

  sheet.getRange(startRow, 2, 2, 16)
    .setValues(hexRows)
    .setBackgrounds(bgRows)
    .setFontColors(fgRows)
    .setFontWeight("normal");

  const startH = vramHex3_(startAddr);
  const endH = vramHex3_(startAddr + VIRTUAL_PAGE_SIZE - 1);
  let locColor = C.muted;
  if (pg.isPresent) {
    locColor = pg.pfn === 7 ? VRAM_COLORS.mmioText : (pg.dirty === 1 ? C.yellow : C.green);
  } else if (pg.inSwap) {
    locColor = VRAM_COLORS.swapText;
  }

  sheet.getRange(startRow, 18, 2, 2)
    .setValues([
      ["PAGE " + vpn, pg.locationText],
      [startH + "-" + endH + "h", pg.flagText]
    ])
    .setFontColors([
      [C.white, locColor],
      [C.muted, pg.inSwap ? VRAM_COLORS.swapText : (pg.isPresent ? C.white : C.muted)]
    ]);
}

// ============================================================
// LIVE HOOKS CALLED BY SIMULATOR SUBSYSTEMS
// ============================================================

function vramSyncDisplaySafely_(operation, roleText) {
  try {
    if (!vramSheetIfExists_()) return;
    PropertiesService.getDocumentProperties().deleteProperty(VRAM_LAST_FAULT_KEY);
    syncVRAMDisplay(operation ? {
      operation: operation,
      accessType: "-",
      role: roleText || operation,
      virtualAddress: null,
      value: null,
      cachePath: "L1I / L1D -> L2 -> RAM"
    } : undefined);
  } catch (error) {
    // Keep non-VRAM tests and operations safe if sheet layout is unavailable.
  }
}

/**
 * Tracks a resolved Page Fault / FIFO replacement / Swap transfer in real time.
 */
function vramTrackPageFaultSafely_(details) {
  try {
    const sheet = vramSheetIfExists_();
    if (!sheet || !details) return;

    const snapshot = vramBuildSnapshot_();

    // Refresh only affected pages (evicted victim and newly loaded VPN).
    if (details.victimVPN !== null && details.victimVPN !== undefined) {
      vramSyncSinglePageRows_(sheet, details.victimVPN, snapshot);
    }
    vramSyncSinglePageRows_(sheet, details.vpn, snapshot);

    let faultSummary;
    let opBadge;
    if (details.victimVPN !== null && details.victimVPN !== undefined && details.victimDirty) {
      if (details.fromSwap) {
        faultSummary = "PAGE FAULT + SWAP OUT (VPN " + details.victimVPN + ") + SWAP IN (VPN " + details.vpn + " -> PFN " + details.frame + ")";
        opBadge = "FAULT/SWAP";
      } else {
        faultSummary = "PAGE FAULT + FIFO + SWAP OUT (VPN " + details.victimVPN + " a Swap) -> VPN " + details.vpn + " cargado en PFN " + details.frame;
        opBadge = "SWAP OUT";
      }
    } else if (details.fromSwap) {
      faultSummary = "PAGE FAULT + SWAP IN — VPN " + details.vpn + " restaurado desde Swap hacia PFN " + details.frame;
      opBadge = "SWAP IN";
    } else if (details.victimVPN !== null && details.victimVPN !== undefined) {
      faultSummary = "PAGE FAULT + FIFO (Evicción limpia VPN " + details.victimVPN + ") -> VPN " + details.vpn + " en PFN " + details.frame;
      opBadge = "PAGE FAULT";
    } else {
      faultSummary = "PAGE FAULT + CARGA — VPN " + details.vpn + " cargado (32 B) en marco libre PFN " + details.frame;
      opBadge = "PAGE FAULT";
    }

    const props = PropertiesService.getDocumentProperties();
    props.setProperty(VRAM_LAST_FAULT_KEY, JSON.stringify({
      summary: faultSummary,
      opBadge: opBadge,
      vpn: details.vpn,
      frame: details.frame
    }));

    const vAddr = isValidVirtualAddress(details.virtualAddress) ? details.virtualAddress : details.vpn * VIRTUAL_PAGE_SIZE;
    vramHighlightCell_(sheet, vAddr, "FAULT", snapshot.pageTable, snapshot.paging);
    vramUpdateLivePanel_(sheet, snapshot, {
      role: faultSummary,
      operation: opBadge,
      accessType: "PAGING / MMU",
      virtualAddress: vAddr,
      value: snapshot.virtualBytes[vAddr],
      cachePath: "MMU Trap -> FIFO/Swap -> PFN " + details.frame
    });
  } catch (error) {
    // UI refresh should never abort execution.
  }
}

/**
 * Tracks a live virtual memory READ, WRITE, FETCH, DECODE or MMIO access.
 */
function vramTrackAccessSafely_(virtualAddress, value, operation, accessType, translation) {
  try {
    const sheet = vramSheetIfExists_();
    if (!sheet) return;

    const props = PropertiesService.getDocumentProperties();
    const snapshot = vramBuildSnapshot_();
    const vpn = Math.floor(virtualAddress / VIRTUAL_PAGE_SIZE);
    const pg = snapshot.pages[vpn];
    const pos = vramAddressToCell_(virtualAddress);
    const op = String(operation || "READ").toUpperCase();
    const kind = String(accessType || "DATA").toUpperCase();

    // Update target page rows when writing (updates Dirty color + status + byte).
    if (op === "WRITE") {
      vramSyncSinglePageRows_(sheet, vpn, snapshot);
    } else {
      // Ensure the read cell shows the exact byte and page flags (R=1) stay current.
      sheet.getRange(pos.row, pos.column).setValue(byteToHex_(value));
      sheet.getRange(VRAM_LAYOUT.startRow + vpn * 2 + 1, 19).setValue(pg.flagText);
    }

    vramHighlightCell_(sheet, virtualAddress, op, snapshot.pageTable, snapshot.paging);

    // Check if a Page Fault just occurred during this exact access.
    const faultRaw = props.getProperty(VRAM_LAST_FAULT_KEY);
    props.deleteProperty(VRAM_LAST_FAULT_KEY);
    let lastFault = null;
    if (faultRaw) {
      try { lastFault = JSON.parse(faultRaw); } catch (e) { lastFault = null; }
    }

    let roleText;
    let opBadge = op;
    let cachePath;

    if (kind === "MMIO") {
      roleText = "MMIO KEYBOARD READ — Leyendo " + byteToHex_(value) + "h desde ventana 1F8h-1FFh (sin paginación)";
      opBadge = "MMIO READ";
      cachePath = "MMIO Bypass (Direct Keyboard FIFO E8h-EFh)";
    } else if (kind === "INSTRUCTION") {
      roleText = "INSTRUCTION FETCH/DECODE — CPU lee " + byteToHex_(value) + "h (" + vramMnemonic_(virtualAddress, value) + ") vía VPN " + vpn + " -> PFN " + (translation ? translation.pfn : pg.pfn);
      cachePath = "MMU -> L1I -> L2 -> RAM";
    } else if (op === "WRITE") {
      roleText = "DATA WRITE (STORE) — Escribe " + byteToHex_(value) + "h en " + vramHex3_(virtualAddress) + "h; VPN " + vpn + " marcado DIRTY (D=1)";
      cachePath = "MMU -> L1D Write-Through -> L2 -> RAM";
    } else {
      roleText = "DATA READ (LOAD) — Lee " + byteToHex_(value) + "h desde " + vramHex3_(virtualAddress) + "h vía VPN " + vpn + " -> PFN " + (translation ? translation.pfn : pg.pfn);
      cachePath = "MMU -> L1D -> L2 -> RAM";
    }

    if (lastFault && lastFault.vpn === vpn) {
      roleText = lastFault.summary + " → " + op + " " + byteToHex_(value) + "h";
      opBadge = lastFault.opBadge + " → " + op;
    }

    vramUpdateLivePanel_(sheet, snapshot, {
      role: roleText,
      operation: opBadge,
      accessType: kind,
      virtualAddress: virtualAddress,
      value: value,
      cachePath: cachePath
    });
  } catch (error) {
    // UI refresh should never abort execution.
  }
}

/**
 * Updates VRAM cells when Keyboard FIFO (E8h-EFh & MMIO 1F8h-1FFh) or LCD (F8h-FFh) updates.
 */
function vramSyncPeripheralWindowSafely_(peripheral, arg1, arg2) {
  try {
    const sheet = vramSheetIfExists_();
    if (!sheet) return;

    const snapshot = vramBuildSnapshot_();
    const kind = String(peripheral || "").toUpperCase();

    if (kind === "KEYBOARD") {
      // VPN 7 holds physical Frame 7 (0E8h-0EFh) and VPN 15 exposes MMIO 1F8h-1FFh.
      vramSyncSinglePageRows_(sheet, 7, snapshot);
      vramSyncSinglePageRows_(sheet, 15, snapshot);
      const qLen = Array.isArray(arg1) ? arg1.length : 0;
      vramUpdateLivePanel_(sheet, snapshot, {
        role: "KEYBOARD FIFO UPDATE — Cola actualizada (" + qLen + "/8 bytes) en 0E8h-0EFh y alias MMIO 1F8h-1FFh",
        operation: "KBD FIFO",
        accessType: "I/O PERIPHERAL",
        virtualAddress: 0x1F8,
        value: snapshot.virtualBytes[0x1F8],
        cachePath: "Direct Peripheral RAM (Frame 7 Pinned + MMIO)"
      });
    } else if (kind === "LCD") {
      vramSyncSinglePageRows_(sheet, 7, snapshot);
      const physAddr = Number(arg1);
      const val = Number(arg2);
      const vAddr = isValidAddress(physAddr) ? physAddr : 0xF8;
      vramHighlightCell_(sheet, vAddr, "WRITE", snapshot.pageTable, snapshot.paging);
      vramUpdateLivePanel_(sheet, snapshot, {
        role: "LCD VIDEO OUTPUT — Carácter " + byteToHex_(val) + "h escrito en buffer de video " + vramHex3_(vAddr) + "h (Frame 7 Pinned)",
        operation: "OUT [LCD]",
        accessType: "I/O PERIPHERAL",
        virtualAddress: vAddr,
        value: val,
        cachePath: "CPU Internal Bus (Ld_LCD) -> Frame 7 RAM"
      });
    }
  } catch (error) {
    // Keep peripheral actions independent from optional VRAM UI.
  }
}

/**
 * Non-destructive inspector for any virtual address 000h-1FFh.
 */
function inspectVirtualMemory(virtualAddress) {
  validateVirtualAddress_(virtualAddress);
  const snapshot = vramBuildSnapshot_();
  const split = splitVirtualAddress(virtualAddress);
  const pg = snapshot.pages[split.vpn];
  const value = snapshot.virtualBytes[virtualAddress];

  const sheet = vramSheetIfExists_();
  if (sheet) {
    vramHighlightCell_(sheet, virtualAddress, "READ", snapshot.pageTable, snapshot.paging);
    vramUpdateLivePanel_(sheet, snapshot, {
      role: "VRAM INSPECTOR — Inspección no destructiva de " + split.virtualHex + "h (" + pg.locationText + ")",
      operation: "INSPECT",
      accessType: "DIAGNOSTIC",
      virtualAddress: virtualAddress,
      value: value,
      cachePath: "Snapshot Read (Sin disparo de Page Fault)"
    });
  }

  return {
    virtualAddress: virtualAddress,
    virtualHex: split.virtualHex + "h",
    vpn: split.vpn,
    offset: split.offset,
    location: pg.locationText,
    present: pg.isPresent ? 1 : 0,
    pfn: pg.pfn,
    dirty: pg.dirty,
    inSwap: pg.inSwap,
    value: value,
    hexadecimal: byteToHex_(value),
    binary: byteToBinary_(value),
    mnemonic: vramMnemonic_(virtualAddress, value)
  };
}

// ============================================================
// VERIFICATION SUITE
// ============================================================

/**
 * Verifies the 512-byte VRAM matrix visualization, live read/write updates,
 * Page Fault / Swap synchronization, MMIO display, and live activity readout.
 * Restores initial simulator state in finally.
 */
function testVRAMVisualizationModule() {
  Logger.log("=== STARTING VRAM VISUALIZATION MODULE TESTS ===");

  const props = PropertiesService.getDocumentProperties();
  const keys = [
    PAGE_TABLE_KEY,
    PAGING_STATE_KEY,
    typeof CACHE_STATE_KEY !== "undefined" ? CACHE_STATE_KEY : "EDB_CACHE_STATE",
    VRAM_HIGHLIGHT_KEY,
    VRAM_LAST_FAULT_KEY,
    VRAM_ACTIVITY_KEY
  ];
  const saved = {};
  keys.forEach(function(k) { saved[k] = props.getProperty(k); });

  const ramSnapshot = [];
  for (let f = 0; f < VM_PHYSICAL_FRAME_COUNT; f++) {
    ramSnapshot.push(getPhysicalFrame(f).bytes.slice());
  }

  const assertVram = function(cond, msg) {
    if (!cond) throw new Error("VRAM TEST FAILED: " + msg);
  };

  try {
    // 1. Setup / verify sheet structure (32x16 = 512 bytes)
    setupVRAMSheet();
    const sheet = vramSheet_();
    const matrix = sheet.getRange(6, 2, 32, 16).getDisplayValues();
    assertVram(matrix.length === 32 && matrix[0].length === 16, "VRAM matrix must be 32x16 (512 cells).");
    assertVram(sheet.getRange(6, 1).getDisplayValue() === "000", "First VRAM row label must be 000.");
    assertVram(sheet.getRange(37, 1).getDisplayValue() === "1F0", "Last VRAM row label must be 1F0.");
    Logger.log("PASS: VRAM sheet renders 32x16 matrix (000h-1FFh) and page mapping sidebar.");

    resetPagingSystem();

    // 2. Test live virtual write + dirty update on resident page
    writeVirtualMemory(0x85, 0xAB);
    const pos85 = vramAddressToCell_(0x85);
    assertVram(sheet.getRange(pos85.row, pos85.column).getDisplayValue() === "AB", "VRAM cell 085h must update live to AB.");
    assertVram(sheet.getRange("V8").getDisplayValue().indexOf("WRITE") !== -1, "Live operation monitor must show WRITE.");
    assertVram(sheet.getRange(VRAM_LAYOUT.startRow + 4 * 2 + 1, 19).getDisplayValue().indexOf("D=1") !== -1, "VPN 4 status must show D=1.");
    Logger.log("PASS: Live WRITE updates VRAM byte, dirty flag, and active functionality monitor.");

    // 3. Test Page Fault + FIFO + Swap Out preservation in VRAM table
    // Evict VPN 0..7 by accessing VPN 8..15 (VPN 4 was dirtied with ABh at 085h)
    writeVirtualMemory(0x105, 0xC1); // VPN 8 -> PFN 0
    writeVirtualMemory(0x125, 0xC2); // VPN 9 -> PFN 1
    writeVirtualMemory(0x145, 0xC3); // VPN 10 -> PFN 2
    writeVirtualMemory(0x165, 0xC4); // VPN 11 -> PFN 3
    writeVirtualMemory(0x185, 0xC5); // VPN 12 -> PFN 4 (evicts dirty VPN 4 -> SWAP!)

    const statusVpn4 = sheet.getRange(VRAM_LAYOUT.startRow + 4 * 2, 19).getDisplayValue();
    assertVram(statusVpn4 === "SWAP (DISK)", "Evicted dirty VPN 4 must display SWAP (DISK) in VRAM sidebar. Actual: " + statusVpn4);
    assertVram(sheet.getRange(pos85.row, pos85.column).getDisplayValue() === "AB", "Swapped-out byte ABh at 085h must remain visible in VRAM table.");
    Logger.log("PASS: Page Fault & Swap Out reflected live; swapped-out data stays visible in VRAM.");

    // 4. Test Swap In restoration
    const restored = readVirtualMemory(0x85, "DATA");
    assertVram(restored === 0xAB, "Swapped-in read from 085h must return ABh.");
    assertVram(sheet.getRange("V6").getDisplayValue().indexOf("SWAP IN") !== -1, "Live role monitor must report SWAP IN on restoration.");
    Logger.log("PASS: Swap In updates VRAM residency and live functionality monitor.");

    // 5. Test Keyboard MMIO live visibility at 1F8h
    if (typeof keyboardReset_ === "function" && typeof keyboardEnqueueCharacter_ === "function") {
      keyboardReset_();
      keyboardEnqueueCharacter_("Z"); // 90 = 5Ah
      const posMmio = vramAddressToCell_(0x1F8);
      assertVram(sheet.getRange(posMmio.row, posMmio.column).getDisplayValue() === "5A", "MMIO cell 1F8h must show 5A ('Z') live.");
      const mmioVal = readVirtualMemory(0x1F8, "DATA");
      assertVram(mmioVal === 90, "MMIO virtual read must return 90 ('Z').");
      assertVram(sheet.getRange("V8").getDisplayValue().indexOf("MMIO") !== -1, "Live panel must show MMIO READ.");
      Logger.log("PASS: Live Keyboard MMIO 1F8h-1FFh synchronized in VRAM matrix.");
    }

    // 6. Test non-destructive inspectVirtualMemory
    const info = inspectVirtualMemory(0x105);
    assertVram(info.value === 0xC1 && info.virtualHex === "105h", "inspectVirtualMemory must return accurate metadata.");
    Logger.log("PASS: inspectVirtualMemory diagnostic check passed.");

    Logger.log("=== ALL VRAM VISUALIZATION MODULE TESTS PASSED ===");
    return {
      passed: true,
      matrixSize: "32x16 (512 bytes)",
      swappedValuePreserved: "ABh",
      mmioVerified: true
    };
  } finally {
    if (typeof resetCacheModule === "function") {
      resetCacheModule();
    }
    for (let f = 0; f < VM_PHYSICAL_FRAME_COUNT; f++) {
      writePageToPhysicalFrame_(f, ramSnapshot[f]);
    }
    keys.forEach(function(k) {
      if (saved[k] === null) props.deleteProperty(k);
      else props.setProperty(k, saved[k]);
    });
    if (typeof keyboardReset_ === "function") {
      keyboardReset_();
    }
    try {
      syncPageTableDisplay();
      syncVRAMDisplay();
    } catch (e) {
      Logger.log("Cleanup sync note: " + e.message);
    }
  }
}
