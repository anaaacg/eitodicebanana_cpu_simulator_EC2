# EitoDiceBanana CPU Simulator

**Educational 8-bit computer architecture simulator**  
Universidad Católica Boliviana (UCB) · SIS-131 · Santa Cruz Campus

[![Architecture](https://img.shields.io/badge/Architecture-8--bit-ffcc4d?style=flat-square)](#processor-architecture)
[![Platform](https://img.shields.io/badge/Platform-Google%20Sheets%20%2B%20Apps%20Script-34a853?style=flat-square)](#technology-and-runtime)
[![Physical RAM](https://img.shields.io/badge/Physical%20RAM-256%20B-60a5fa?style=flat-square)](#physical-and-virtual-memory)
[![Virtual memory](https://img.shields.io/badge/Virtual%20Memory-512%20B-f59e0b?style=flat-square)](#physical-and-virtual-memory)
[![Version](https://img.shields.io/badge/Version-2.0.0-a78bfa?style=flat-square)](#project-information)

> **Documentación en español:** [README.md](README.md)

EitoDiceBanana is an educational simulator of a simplified 8-bit computer, developed with **Google Sheets** and **Google Apps Script**. It makes internal computer-system mechanisms observable: the instruction cycle, registers, ALU, micro-operations, control signals, Tri-State buses, multilevel cache, virtual-address translation, paging, Swap, and peripheral communication.

Google Sheets provides the monitoring and control interface. The simulator logic is divided into JavaScript (`.gs`) modules that maintain state, execute instructions, and update the views for each component. This is an academic model, not a physical implementation or a commercial processor; its purpose is to expose a simplified computer's behavior step by step.

---

## Contents

- [Quick links](#quick-links)
- [Model specifications](#model-specifications)
- [System architecture](#system-architecture)
- [Processor architecture](#processor-architecture)
- [Control unit and micro-operations](#control-unit-and-micro-operations)
- [Bus system](#bus-system)
- [Physical and virtual memory](#physical-and-virtual-memory)
- [Cache hierarchy](#cache-hierarchy)
- [Input/output peripherals](#inputoutput-peripherals)
- [ISA and assembler](#isa-and-assembler)
- [Program catalog](#program-catalog)
- [Spreadsheet interface](#spreadsheet-interface)
- [Installation and setup](#installation-and-setup)
- [Execution workflow](#execution-workflow)
- [Testing and validation](#testing-and-validation)
- [Web portal and videos](#web-portal-and-videos)
- [Repository structure](#repository-structure)
- [Known scope and limitations](#known-scope-and-limitations)
- [Development and contributions](#development-and-contributions)

## Quick links

| Resource | Link |
|---|---|
| Repository | [GitHub — EitoDiceBanana CPU Simulator](https://github.com/anaaacg/eitodicebanana_cpu_simulator_EC2) |
| Google Sheets simulator | [Open the simulator spreadsheet](https://docs.google.com/spreadsheets/d/1Q1Z3-gEOLg5WiQmmOn5n4sjX1HhEtP-ETrtq5bWOZEY/edit) |
| Team board | [GitHub Projects — Kanban](https://github.com/users/anaaacg/projects/3) |
| Web portal source | [`docs/index.html`](docs/index.html) |
| Mermaid diagrams (ES) | [`Diagramas_EitoDiceBanana_Mermaid.md`](Diagramas_EitoDiceBanana_Mermaid.md) |
| Mermaid diagrams (EN) | [`EitoDiceBanana_Mermaid_Diagrams_EN.md`](EitoDiceBanana_Mermaid_Diagrams_EN.md) |
| Interactive presentation | [`Presentacion html.html`](Presentacion%20html.html) |

Access to the spreadsheet depends on the Google document's sharing settings. Request access from its owner if the link is not available to your account.

## Model specifications

| Subsystem | Specification documented in source |
|---|---|
| Processor | Single-core, 8-bit CPU model |
| General-purpose registers | AX, BX, CX and DX; 8 bits each |
| Control registers | PC, IR, MAR and MDR; defined as 8-bit registers |
| Flags | ZF (Zero), CF (Carry/Borrow) and SF (Sign) |
| Instruction cycle | FETCH → DECODE → EXECUTE → STORE |
| Control word | 26 binary signals + 4 `ALU_OP` bits = 30 bits |
| Physical RAM | 256 bytes, eight 32-byte frames |
| Virtual address space | 512 bytes, sixteen 32-byte pages; 9-bit virtual addresses |
| Paging | Page table, Present, PFN, Dirty and Reference fields; FIFO replacement |
| Swap | Emulated secondary storage for evicted modified pages |
| Cache | L1I: 8 B; L1D: 8 B; unified L2: 32 B; 8-byte line size |
| I/O | 8-byte keyboard FIFO and an 8-position LCD |
| Assembler | Two-pass label resolution and machine-code byte generation |

These values describe the model and constants visible in `Config.gs`, `CPU.gs`, `ControlUnit.gs`, `Memory.gs`, `VirtualMemory.gs`, `Paging.gs`, `Cache.gs`, `Keyboard.gs`, `LCD.gs`, and `Assembler.gs`. They are not specifications of physical hardware.

## System architecture

Users interact through Google Sheets. The ASM editor and program catalog provide source code; the assembler converts it into bytes, and the loader places the code in virtual memory. The execution engine advances through the processor's phases and coordinates the control unit, buses, ALU, memory, cache, and peripherals.

```mermaid
flowchart TD
    USER[User] --> SHEETS[Google Sheets interface]
    SHEETS --> ASM[ASM editor / catalog]
    ASM --> ASSEMBLER[Two-pass assembler]
    ASSEMBLER --> LOADER[Program loader]
    LOADER --> VM[Virtual memory / MMU]
    VM --> CPU[8-bit CPU]
    CPU --> EXEC[FETCH / DECODE / EXECUTE / STORE engine]
    EXEC --> CU[Control unit]
    CU --> CW[30-bit control word]
    CW --> BUS[Tri-State bus system]
    BUS --> ALU[ALU]
    BUS --> REG[Registers]
    BUS --> CACHE[L1I / L1D / L2 cache]
    BUS --> MMU[MMU / page table]
    MMU --> RAM[Physical RAM: 256 B]
    MMU <--> SWAP[Emulated Swap]
    BUS --> IO[Keyboard FIFO / LCD 8×1]
    EXEC --> TRACE[Execution trace / activity logs]
```

This diagram describes logical simulator dependencies. It is not an electrical schematic, nor does each arrow imply a separate physical connection.

## Processor architecture

### Registers and state

The processor exposes four 8-bit general-purpose registers:

| Register | Width | Purpose |
|---|---:|---|
| `AX` | 8 bits | General-purpose register and instruction operand |
| `BX` | 8 bits | General-purpose register and instruction operand |
| `CX` | 8 bits | General-purpose register, commonly used as a loop counter in examples |
| `DX` | 8 bits | General-purpose register and temporary storage |

Control registers are `PC` (Program Counter), `IR` (Instruction Register), `MAR` (Memory Address Register), and `MDR` (Memory Data Register). Processor status is represented by `ZF`, `CF`, and `SF` flags.

These registers make execution state changes visible. The CPU module persists its state in Apps Script `DocumentProperties` and updates the corresponding cells in the `CPU` sheet.

### Instruction cycle

The execution engine implements four high-level phases. Each phase may contain multiple micro-operations:

1. **FETCH:** obtains the bytes of the next instruction from memory.
2. **DECODE:** interprets the opcode and prepares instruction and operand information.
3. **EXECUTE:** performs the operation through the ALU, registers, memory, or peripherals.
4. **STORE:** commits the result and updates affected registers or flags.

A memory access that requires page translation may introduce additional micro-steps. Therefore, the number of micro-operations does not necessarily equal the number of source instructions.

### ALU and status flags

The ALU operates on 8-bit values and provides arithmetic and logical operations. Results are normalized to one byte. The flags describe result conditions:

- `ZF`: set when the 8-bit result is zero.
- `SF`: represents the sign bit of the 8-bit result.
- `CF`: records carry or borrow information for arithmetic operations, depending on the operation.

`CMP` performs a subtraction for flag computation without overwriting the source operands. Logical operations update logical flags and clear `CF`, as implemented in `ALU.gs`.

## Control unit and micro-operations

The control unit generates the control word consumed by the micro-operation engine. The format defined in `ControlUnit.gs` contains **30 bits**:

- **26 binary control signals** that enable sources, loads, memory operations, and I/O operations.
- **4 `ALU_OP` bits** that select an ALU operation.

### Control signals

| Group | Signals |
|---|---|
| Program Counter | `En_PC`, `Ld_PC`, `Inc_PC` |
| MAR | `En_MAR`, `Ld_MAR` |
| Memory / MDR | `Mem_R`, `Mem_W`, `Ld_MDR`, `En_MDR` |
| IR | `En_IR`, `Ld_IR` |
| AX | `En_AX`, `Ld_AX` |
| BX | `En_BX`, `Ld_BX` |
| CX | `En_CX`, `Ld_CX` |
| DX | `En_DX`, `Ld_DX` |
| ALU | `En_ALU`, `Ld_ALU_A`, `Ld_ALU_B`, `Ld_FLAGS` |
| Input / output | `En_KBD`, `Ld_LCD` |
| Immediate values | `En_IMM` |

### `ALU_OP` encoding

| 4-bit code | Operation |
|---|---|
| `0000` | NONE |
| `0001` | ADD |
| `0010` | SUB |
| `0011` | INC |
| `0100` | DEC |
| `0101` | CMP |
| `0110` | AND |
| `0111` | OR |
| `1000` | XOR |
| `1001` | NOT |

Before executing a micro-operation, the controller validates the control word. On the shared internal bus, validation allows only one active transmitter per micro-step; unselected transmitters remain in `HIGH_Z`. The binary word and active signals can be inspected in the control and bus panels.

## Bus system

The functional model distinguishes the following buses and signal group:

| Bus / group | Direction | Responsibility |
|---|---|---|
| Internal bus | Shared | Transfers bytes among registers, the ALU, and internal sources |
| Address bus | CPU → memory | Carries the address selected by the processor |
| Data bus | Bidirectional | Transfers data between memory and registers/buffers |
| Control signals | Per signal | Coordinate reads, writes, loads, enables, and clocking |

`Buses.gs` maintains bus state and the Tri-State buffer map. The `BUSES` panel displays the active source, value, address, transfer direction, and `ACTIVE` / `HIGH_Z` states. The arbitration rule prevents two internal sources from driving the shared bus simultaneously.

## Physical and virtual memory

### Physical RAM

Physical RAM contains 256 bytes and is divided into eight 32-byte frames:

| Parameter | Value |
|---|---:|
| Physical address range | `00h–FFh` |
| Capacity | 256 bytes |
| Frame size | 32 bytes |
| Number of frames | 8 |
| Spreadsheet layout | 16 × 16 bytes |

The memory interface distinguishes a code segment (`00h–7Fh`) and a data segment (`80h–FFh`). Part of the upper physical address range is reserved for peripherals and must not be treated as ordinary data memory.

### Virtual address space and format

Virtual memory contains 512 bytes, addressed by 9-bit virtual addresses and divided into sixteen 32-byte pages. A virtual address is split into:

```text
| VPN: 4 bits | OFFSET: 5 bits |
|-------------|----------------|
| 0..15       | 0..31          |
```

The translation fields are calculated as follows:

\[
VPN = \lfloor VA / 32 \rfloor, \qquad OFFSET = VA \bmod 32
\]

When a page-table entry indicates that the page is present, its physical frame comes from `PFN`, and the physical address is:

\[
PA = PFN \times 32 + OFFSET
\]

The `PAGINAS` sheet exposes the page table and a translation monitor. Observable fields include `Present`, `PFN`, `Dirty`, `Reference`, and page status.

### Page-fault handling and FIFO replacement

When the requested page is not resident, `translateVirtualAddress()` detects the fault and the paging module resolves the load. The implemented sequence is:

1. Check whether another operation has already loaded the requested page.
2. Search for a free physical frame among replaceable frames.
3. If no free frame is available, choose the oldest resident page using its load sequence (`loadedAt`). Reads and writes do not change its FIFO age.
4. If the victim has `Dirty = 1`, preserve its 32 bytes in the emulated Swap store.
5. Load the requested page's 32 bytes into the selected frame.
6. Update the page table and paging statistics.
7. Allow the memory operation to continue after the fault has been resolved.

**Physical frame 7 is pinned for I/O and is excluded from FIFO replacement.** The model keeps virtual page 7 associated with physical frame 7. FIFO can therefore replace frames 0 through 6 only.

### I/O-reserved physical regions

| Physical address | Purpose |
|---|---|
| `E0h–E7h` | Reserved region |
| `E8h–EFh` | Physical storage for the keyboard FIFO |
| `F0h–F7h` | Reserved region |
| `F8h–FFh` | LCD video buffer |

The keyboard also exposes a read-only virtual MMIO window at `1F8h–1FFh`, mapped to the eight physical positions `E8h–EFh`. `VirtualMemory.gs` provides a special path for this window; the virtual alias must not be confused with the queue's actual physical storage.

## Cache hierarchy

`Cache.gs` implements a simplified three-level cache hierarchy. Each cache line stores 8 bytes:

| Level | Type | Capacity | Organization |
|---|---|---:|---|
| L1I | Instruction | 8 bytes | One line |
| L1D | Data | 8 bytes | One line |
| L2 | Unified | 32 bytes | Four 8-byte lines |

Module parameters:

- Line size: **8 bytes**.
- L1I/L1D replacement: one line per cache.
- L2 replacement: **FIFO**.
- Write policy: **Write-through**.
- Write allocation: **Write-allocate**.

The simulator records hits, misses, line loads, replacements, and access events. The `CACHE` sheet presents cache contents and performance metrics. This cache hierarchy is an educational abstraction; its sizes and policies do not model a commercial CPU's real cache subsystem.

## Input/output peripherals

### Keyboard

The keyboard implements a bounded **8-byte FIFO**. Characters are entered through the `E-S` sheet and converted to numeric byte values. The canonical queue contents are stored in physical RAM at `E8h–EFh`; Apps Script `DocumentProperties` stores the element count rather than the ordinary character payload.

The virtual MMIO window `1F8h–1FFh` exposes read-only access to the queue positions. The `IN` instruction consumes one byte from the FIFO through the `En_KBD` signal, preserving FIFO order.

### LCD

The LCD is an **8 × 1 character display**. Its buffer occupies `F8h–FFh`, with one byte per position. The `Ld_LCD` signal controls writes, and the cursor advances circularly across the eight slots. `setupLCDPanel()` prepares the display panel without rebuilding the keyboard interface.

### Integrated example

The echo program uses eight `IN` instructions and eight `OUT` instructions to transfer eight characters from the FIFO to the LCD. The documented integration demonstration uses the string `EITO2026`.

```mermaid
flowchart LR
    INPUT[Character input] --> FIFO[8-byte FIFO / E8h–EFh]
    FIFO --> KBD[En_KBD]
    KBD --> REG[CPU register]
    REG --> OUT[OUT / Ld_LCD]
    OUT --> LCD[Buffer F8h–FFh / LCD 8×1]
```

## ISA and assembler

### Instruction format

The instruction set uses opcodes and instruction lengths defined in `Assembler.gs`. Instructions have variable length; the assembler calculates offsets before encoding the program.

| Instruction | Opcode | Bytes | Function |
|---|---:|---:|---|
| `MOV_IMM` | `01h` | 4 | Loads an immediate value into a register |
| `MOV_REG` | `02h` | 3 | Copies one register into another |
| `LOAD` | `03h` | 4 | Reads virtual memory into a register |
| `STORE` | `04h` | 4 | Writes a register to virtual memory |
| `IN` | `05h` | 2 | Reads one keyboard byte |
| `OUT` | `06h` | 2 | Sends one byte to the LCD |
| `ADD` | `10h` | 4 | Adds operands |
| `SUB` | `11h` | 4 | Subtracts operands |
| `INC` | `12h` | 2 | Increments a register |
| `DEC` | `13h` | 2 | Decrements a register |
| `CMP` | `14h` | 4 | Compares operands through subtraction for flag updates |
| `AND` | `15h` | 4 | Bitwise AND |
| `OR` | `16h` | 4 | Bitwise OR |
| `XOR` | `17h` | 4 | Bitwise XOR |
| `NOT` | `18h` | 2 | Bitwise NOT |
| `JMP` | `20h` | 2 | Unconditional jump |
| `JZ` | `21h` | 2 | Jump when `ZF = 1` |
| `JNZ` | `22h` | 2 | Jump when `ZF = 0` |
| `HLT` | `FFh` | 1 | Halts the processor |

Register codes are `AX = 00h`, `BX = 01h`, `CX = 02h`, and `DX = 03h`. The implementation also defines `REGISTER = 00h` and `IMMEDIATE = 01h` operand modes.

### Two-pass assembler

The assembler scans the source twice:

- **Pass 1:** strips comments, identifies labels, rejects duplicate definitions, and calculates each label's address using instruction lengths.
- **Pass 2:** encodes opcodes and operands, resolves forward and backward label references, and emits the machine-code byte sequence.

Symbolic labels such as `LOOP:` are supported with `JMP`, `JZ`, and `JNZ`. Virtual memory addresses are expressed in hexadecimal within `000h–1FFh`. The loader's documented code segment is `000h–07Fh`.

Example:

```asm
; Add 2 five times using a loop
MOV AX, 00h
MOV BX, 02h
MOV CX, 05h
LOOP:
ADD AX, BX
DEC CX
JNZ LOOP
STORE [120h], AX
HLT
```

The loader (`loadProgram()` and `loadProgramFromInterface()`) places assembled bytes in virtual memory and prepares the initial execution state. The ASM text editor should not be confused with machine code that has already been loaded.

## Program catalog

`ProgramCatalog.gs` maintains a persistent catalog in the `CATALOGO_ASM` sheet. Setup adds seed programs whose IDs do not already exist, without overwriting existing records. Selecting a program copies its source into `ASM!D8:D37` as an independent working copy.

| Program | Content and purpose |
|---|---|
| **Program 1 — Arithmetic and Loops** | Uses AX, BX, CX, and DX in a loop; performs repeated addition and stores the result at `120h`. |
| **Program 2 — Keyboard to LCD Echo** | Reads eight characters from the FIFO and sends them to the LCD; the demonstration uses `EITO2026`. |
| **Program 3 — Scattered Memory Access** | Writes to virtual pages 8, 10, 12, and 14, then reads one of them to expose page faults and cache misses. |
| **Program 4 — Scattered Memory Stress Test** | Accesses eight nonconsecutive pages (VPN 8, 10, 12, 14, 9, 11, 13, and 15), with reads and writes to demonstrate FIFO, Swap, and cache activity. |

**Catalog scope:** the current code implements sheet setup, seeding of missing initial records, reading, selection, and copying to the ASM editor. No complete catalog CRUD interface or API for creating, editing, saving, and deleting programs from the simulator was found. Catalog source rows can be maintained directly in `CATALOGO_ASM`; the copy placed in ASM does not automatically update the original catalog record.

## Spreadsheet interface

Sheets configured in `Config.gs` are:

| Sheet | Responsibility |
|---|---|
| `INICIO` | Main dashboard and execution controls |
| `CPU` | Registers, flags, phase, and processor controls |
| `BUSES` | Buses, Tri-State buffers, and control word |
| `MEMORIA` | 256-byte physical RAM view |
| `PAGINAS` | Page table, translation, page faults, FIFO, and Swap |
| `VRAM` | Virtual-memory activity view, when the corresponding module is installed |
| `CACHE` | Cache lines and metrics |
| `E-S` | Keyboard and LCD panels |
| `ASM` | Source editor and assembly output |
| `TRAZA` | Execution and micro-operation trace |
| `EQUIPO` | Team identity |
| `CATALOGO_ASM` | Persistent program catalog, created by `setupProgramCatalog()` |

`HomeDashboard.gs` defines `setupTask18Home()`, which rebuilds the `INICIO` dashboard and operates on that sheet. The visual identity uses the dark and yellow palette in `Config.gs`. Specialized views are rendered by their respective modules.

## Installation and setup

### Requirements

- A Google account with permission to create or edit a spreadsheet.
- Google Sheets and Google Apps Script.
- A browser compatible with Google Sheets.
- A working copy of the spreadsheet, especially for installation and testing.

### Add the source code

The `main` branch contains the `.gs` modules at the repository root. An `appsscript.json` manifest was not found at the repository root during this review; therefore, the documented procedure is to add the files to a spreadsheet-bound Apps Script project, rather than to run an automated `clasp` deployment from this repository.

1. Create a copy of the spreadsheet or prepare a new spreadsheet for testing.
2. Open **Extensions → Apps Script**.
3. Create the corresponding `.gs` files in the editor and paste the source from the repository. Keep file names and avoid duplicate global declarations when integrating versions.
4. Save the project and verify that all dependent modules are present before running setup functions.
5. Run `setupSimulator()` **once during initial installation only** and authorize the requested permissions.
6. Run `setupProgramCatalog()` to create or verify `CATALOGO_ASM` and seed the four initial programs.
7. Configure specialized panels as required by the included modules:
   - `setupKeyboardPanel()` and `installKeyboardInputTrigger()` for keyboard input.
   - `setupLCDPanel()` for the LCD display.
   - `setupControlUnitPanel()` for the control-unit panel.
   - `renderBusesDashboard()`, `renderVirtualMemoryDashboard()`, and `renderCacheDashboard()` for their respective views.
   - `setupCPUControls()` and `installCPUControlTrigger()` to create the controls and install their trigger on the CPU sheet.
8. Run `setupTask18Home()` to build the current main dashboard.
9. Reload the spreadsheet. The custom `EitoDiceBanana` menu is added through `onOpen()`.

> **Critical warning — `setupSimulator()` is destructive.** `prepareSheet_()` clears the sheets listed in `CONFIG.SHEETS` before rebuilding their interfaces. Do not run it as a routine “update” on an installation containing data, programs, or results you want to preserve. Back up the spreadsheet first and use module-specific panel routines to refresh views. `setupProgramCatalog()` is designed to check and seed missing entries without deleting existing records; `setupTask18Home()` modifies the `INICIO` sheet.

The sequence above documents setup routines visible in `main`. The exact setup may require adapting permissions and enabling Apps Script installable triggers for the account and spreadsheet copy being used.

## Execution workflow

1. Open `CATALOGO_ASM` and select one of the four available programs, or enter a program in `ASM`.
2. Review the source in `ASM!D8:D37` if it was copied from the catalog.
3. Use **LOAD PROGRAM** in the `EitoDiceBanana` menu or call `uiLoadProgram()` to assemble and load the source.
4. Use `STEP` to advance one step at a time or `RUN` for continuous execution.
5. Use `PAUSE` to request a pause, `RESUME` to continue, and `RESET` to reset execution state.
6. Inspect `CPU`, `BUSES`, `MEMORIA`, `PAGINAS`, `CACHE`, `E-S`, and `TRAZA` together to correlate instructions, registers, signals, translations, and memory activity.

`Main.gs` protects CPU control operations with a document lock. The pause request is stored independently so the RUN process can respond after the current phase completes. `Config.gs` defines a default execution delay of 500 ms and configured limits of 100 to 2000 ms; the execution engine limits each continuous RUN cycle to 240,000 ms (4 minutes).

## Testing and validation

The source files contain test functions that can be run from the Apps Script environment. Some are module-level tests; others integrate several subsystems:

| Area | Test functions available in `main` |
|---|---|
| ALU | `testALUModule()` / helper tests defined in `ALU.gs` |
| Execution | `testExecutionModule()`, `testPhase2ExecutionModule()`, `testFlagsDiagnostics()` |
| Virtual memory | `testVirtualMemoryModule()`, `testTask08CPUPageFaultProgram()` |
| Paging | `testTask08PagingModule()`, `testTask12LCDFrameProtection()` |
| Cache | `testCacheModule()`, `testCacheHitMissMonitoring()` |
| Memory/cache integration | `testTask09VirtualCacheIntegration()` |
| Assembler | `testAssemblerModule()`, `testExtendedAssemblerModule()` |
| Catalog | `testTask14CatalogModule()`, `testTask14ProgramsExecution()` |
| Keyboard | `testKeyboardModule()`, `testTask11KeyboardCPUIntegration()` |
| Keyboard and LCD | `testTask16KeyboardLCDEcho()` |
| Scattered memory | `testTask17ScatteredMemoryProgram()` |

**Important:** the presence of a test function in the repository does not prove that it was executed or passed in the deployed Google Sheets version. This document does not claim that the full test suite has been run. Execute tests on an isolated spreadsheet copy: some tests initialize, reset, or modify simulator state to validate their results.

## Web portal and audiovisual library

The project includes a bilingual static website (Spanish and English) published through GitHub Pages. The portal brings together the simulator overview, its modules, the instruction cycle, project resources, team information, and an integrated audiovisual library.

The library contains **16 published audiovisual capsules hosted on YouTube**, arranged in eight topic pairs. Each pair consists of one theoretical capsule and one practical demonstration. Videos are played inside the portal through YouTube's privacy-enhanced embedded player (`youtube-nocookie.com`); therefore, the media files are hosted by YouTube and are not stored in this repository.

### Video catalog

| No. | Topic | Theory capsule | Practical capsule |
|---:|---|---|---|
| 1 | Von Neumann architecture, registers, and the instruction cycle | Von Neumann model, memory organization, AX–DX registers, PC, IR, MAR, MDR, flags, and FETCH, DECODE, EXECUTE, and STORE stages. | Step-by-step execution of an arithmetic instruction, observing changes to PC, IR, the ALU, registers, and execution trace. |
| 2 | Buses, Tri-State buffers, and the control word | Internal, address, and data buses; Enable/Load signals; `ACTIVE` and `HIGH_Z` states; and bus-contention prevention. | Walkthrough of micro-operations to identify the enabled transmitter, buffers in `HIGH_Z`, and the control word. |
| 3 | L1I, L1D, and L2 cache hierarchy | Separate instruction and data caches, unified L2 cache, cache lines, locality, hits, misses, and replacement. | Run a program with repeated accesses to observe line fills, hits, misses, and performance metrics. |
| 4 | Physical RAM, virtual memory, and Page Faults | Virtual addresses, VPN and offset, page table, frames, Present/Dirty bits, FIFO, and Swap storage. | Access non-resident pages, trigger a Page Fault, select a victim, transfer data to Swap, and load the requested page. |
| 5 | Input/output: keyboard and LCD | Memory-mapped I/O, 8-byte FIFO queue, MMIO addresses, video buffer, and `IN`/`OUT` instructions. | Enter `EITO2026`, read characters sequentially from the keyboard, and write them to the 8×1 LCD. |
| 6 | ASM catalog and program editor | ISA, mnemonics, opcodes, two-pass assembler, label resolution, and program loading. | Select a catalog program, copy it into the ASM editor, assemble, load, and execute it. A CRUD demonstration applies only if those operations are implemented in the presented version. |
| 7 | Agile methods: Kanban and Gitflow | Work organization, Kanban board, task states, WIP limits, branches, commits, and Pull Requests. | Walk through the team's actual board and demonstrate the Git workflow used to develop and integrate changes. |
| 8 | Quantum computing: qubits, hardware, and Qiskit | Qubits, superposition, entanglement, H and CNOT gates, measurement, transmons, and cryogenics. | Build and execute a Bell state with Qiskit/AerSimulator, collect measurements, and analyze the output histogram. |

### Production and publication requirements

- **Quantity:** eight topic pairs, 16 videos in total.
- **Duration:** each capsule is kept under five minutes.
- **Captions:** every video includes Spanish and English CC tracks configured through YouTube Studio.
- **Presenter:** the presenter appears on camera for part of each recording, in accordance with the project's presentation requirements.
- **Structure:** conceptual explanations and practical demonstrations are separate, making the library easier to browse and assess.
- **Hosting:** YouTube delivers the videos; GitHub Pages publishes only the website interface and its static assets.

### YouTube integration

The `docs/assets/site.js` file maintains a `videoIds` array with two identifiers per topic (`theory` and `practical`). The portal uses these IDs to generate the embed URLs. The configuration structure is:

```js
const videoIds = [
  { theory: "THEORY_ID_1", practical: "PRACTICAL_ID_1" },
  { theory: "THEORY_ID_2", practical: "PRACTICAL_ID_2" },
  { theory: "THEORY_ID_3", practical: "PRACTICAL_ID_3" },
  { theory: "THEORY_ID_4", practical: "PRACTICAL_ID_4" },
  { theory: "THEORY_ID_5", practical: "PRACTICAL_ID_5" },
  { theory: "THEORY_ID_6", practical: "PRACTICAL_ID_6" },
  { theory: "THEORY_ID_7", practical: "PRACTICAL_ID_7" },
  { theory: "THEORY_ID_8", practical: "PRACTICAL_ID_8" }
];
```

`THEORY_ID_n` and `PRACTICAL_ID_n` are configuration placeholders, not actual video URLs or published IDs. Use the video identifier rather than the full URL. For example, the ID in `https://www.youtube.com/watch?v=AbC123xyz` is `AbC123xyz`.

The player is generated with an address in the form `https://www.youtube-nocookie.com/embed/VIDEO_ID`. The `cc_load_policy=1` parameter requests captions, but it does not verify that caption tracks exist or automatically select a correct translation. Spanish and English CC availability and synchronization must be checked for each video in YouTube.

For embedding to work, videos must be set to **Public** or **Unlisted** and allow embedded playback. Private videos are not suitable for a public GitHub Pages website.

### GitHub Pages deployment

The portal is prepared for deployment from the `docs/` folder. In GitHub, open **Settings → Pages**, select **Deploy from a branch**, choose the `main` branch and the `/docs` folder, then save the configuration. The `docs/index.html` file acts as the entry page; `docs/assets/site.css` and `docs/assets/site.js` provide styling, bilingual navigation, and embedded-player integration.

Website deployment and audiovisual hosting are separate services: GitHub Pages serves the static portal, while YouTube streams the embedded videos.

## Repository structure

```text
.
├── Config.gs
├── UI.gs
├── Main.gs
├── HomeDashboard.gs
├── CPU.gs
├── ALU.gs
├── ControlUnit.gs
├── Buses.gs
├── Memory.gs
├── VirtualMemory.gs
├── Paging.gs
├── Cache.gs
├── Keyboard.gs
├── LCD.gs
├── Assembler.gs
├── Execution.gs
├── ProgramCatalog.gs
├── ScatteredMemory.gs
├── Diagramas_EitoDiceBanana_Mermaid.md
├── EitoDiceBanana_Mermaid_Diagrams_EN.md
├── Presentacion html.html
└── docs/
    ├── index.html
    └── assets/
        ├── site.css
        └── site.js
```

This list summarizes the main responsibilities; it is not a script load order. Apps Script evaluates project-level declarations, so global constant and function names must remain unique.

| File | Main responsibility |
|---|---|
| `Config.gs` | Global parameters, CPU and memory configuration, sheet names, and colors |
| `UI.gs` | Initial spreadsheet layout and formatting; CPU controls and control-unit panel |
| `Main.gs` | Custom menu, STEP/RUN/PAUSE/RESUME/RESET/LOAD, and execution coordination |
| `HomeDashboard.gs` | Main `INICIO` dashboard and program selector |
| `CPU.gs` | Processor state, registers, flags, and CPU display |
| `ALU.gs` | Arithmetic and logic operations and flag updates |
| `ControlUnit.gs` | Control word, signal validation, and micro-operation execution |
| `Buses.gs` | Bus state, Tri-State buffers, and `BUSES` panel |
| `Memory.gs` | Physical RAM, byte validation, and address/frame/offset conversion |
| `VirtualMemory.gs` | Virtual address space, page table, MMU, and virtual memory access |
| `Paging.gs` | Page faults, frame allocation, FIFO, Swap, and pinned-frame protection |
| `Cache.gs` | L1I/L1D/L2 cache, policies, statistics, and dashboard |
| `Keyboard.gs` | Keyboard FIFO, MMIO, RAM storage, and input trigger |
| `LCD.gs` | Physical display buffer, circular cursor, and 8×1 LCD panel |
| `Assembler.gs` | ISA, two-pass assembler, and program loader |
| `Execution.gs` | Processor state, instruction decoding, and FETCH/DECODE/EXECUTE/STORE engine |
| `ProgramCatalog.gs` | Persistent catalog, seed programs, selector, and copy into ASM editor |
| `ScatteredMemory.gs` | Program and integrated test for nonconsecutive virtual-page accesses |

## Known scope and limitations

- This is an **educational simulation**. It does not model electrical timing, real hardware, operating-system interrupts, or physical CPU concurrency.
- The CPU is a single-core 8-bit model with the instruction set listed in this document; it should not be assumed to be compatible with x86, ARM, or another commercial ISA.
- Physical RAM, virtual memory, and cache capacities and policies are intentionally simplified to make academic concepts observable, not to model real-world performance.
- The catalog has four initial entries and a working selector. The full CRUD workflow mentioned as a video topic is not implemented as a dedicated interface in `ProgramCatalog.gs`.
- Embedded video availability depends on the IDs configured in `docs/assets/site.js` pointing to accessible videos with embedding enabled. The repository does not automatically verify YouTube availability or CC caption tracks.
- Test functions must be executed in Apps Script; the repository does not provide automatic evidence of passing results for every account or deployment.
- The current integration of `.gs` files with Google Sheets uses a spreadsheet-bound Apps Script project. No root-level `appsscript.json` manifest was found in this review.

## Development and contributions

The repository uses GitHub for source control and team coordination. The team board is available at [GitHub Projects](https://github.com/users/anaaacg/projects/3).

Recommended change workflow:

1. Create a descriptive branch from `main` (`feature/...`, `fix/...`, or `docs/...`).
2. Keep changes focused on the responsible module and review dependencies before modifying shared interfaces.
3. Test functionality in a copy of the Google Sheets simulator.
4. Record changes in descriptive commits and open a Pull Request toward the integration branch selected by the team.
5. Update both README files when architecture, setup instructions, ISA, or observable behavior changes.

Before integrating changes to shared modules (`ControlUnit.gs`, `Buses.gs`, `Execution.gs`, `VirtualMemory.gs`, and `Paging.gs`), verify that global names remain unique, control signals do not cause bus contention, and data survives page faults and replacement.

## Project information

- **Project:** EitoDiceBanana CPU Simulator
- **Course:** Computer Architecture — SIS-131
- **University:** Universidad Católica Boliviana, Santa Cruz Campus
- **Declared version:** `2.0.0` (`Config.gs`)
- **Team:** Ana Cabrera, Eito Ygei, and Eduardo Miranda
- **Repository:** [anaaacg/eitodicebanana_cpu_simulator_EC2](https://github.com/anaaacg/eitodicebanana_cpu_simulator_EC2)

---

*EitoDiceBanana — understanding computer architecture by observing execution.*
