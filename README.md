# EitoDiceBanana CPU Simulator

**Simulador educativo de arquitectura de computadores de 8 bits**  
Universidad Católica Boliviana (UCB) · SIS-131 · Sede Santa Cruz

[![Architecture](https://img.shields.io/badge/Architecture-8--bit-ffcc4d?style=flat-square)](#arquitectura-del-procesador)
[![Platform](https://img.shields.io/badge/Platform-Google%20Sheets%20%2B%20Apps%20Script-34a853?style=flat-square)](#tecnolog%C3%ADas-y-entorno)
[![Physical RAM](https://img.shields.io/badge/Physical%20RAM-256%20B-60a5fa?style=flat-square)](#memoria-f%C3%ADsica-y-virtual)
[![Virtual memory](https://img.shields.io/badge/Virtual%20Memory-512%20B-f59e0b?style=flat-square)](#memoria-f%C3%ADsica-y-virtual)
[![Version](https://img.shields.io/badge/Version-2.0.0-a78bfa?style=flat-square)](#informaci%C3%B3n-del-proyecto)

> **English documentation:** [README_EN.md](README_EN.md)

EitoDiceBanana es un simulador de un computador didáctico de 8 bits desarrollado con **Google Sheets** y **Google Apps Script**. Su objetivo es hacer observables los mecanismos internos de un sistema de cómputo: ciclo de instrucción, registros, ALU, microoperaciones, señales de control, buses Tri-State, caché multinivel, traducción de direcciones virtuales, paginación, Swap y comunicación con periféricos.

La hoja de cálculo funciona como interfaz de supervisión y control. La lógica del simulador está organizada en módulos JavaScript (`.gs`) que mantienen el estado, ejecutan instrucciones y actualizan las vistas de cada componente. No se trata de una implementación física ni de un procesador comercial: es un modelo académico simplificado cuyo comportamiento puede inspeccionarse paso a paso.

---

## Contenido

- [Acceso rápido](#acceso-rápido)
- [Especificaciones del modelo](#especificaciones-del-modelo)
- [Arquitectura general](#arquitectura-general)
- [Arquitectura del procesador](#arquitectura-del-procesador)
- [Unidad de control y microoperaciones](#unidad-de-control-y-microoperaciones)
- [Sistema de buses](#sistema-de-buses)
- [Memoria física y virtual](#memoria-física-y-virtual)
- [Jerarquía de caché](#jerarquía-de-caché)
- [Periféricos de entrada y salida](#periféricos-de-entrada-y-salida)
- [ISA y ensamblador](#isa-y-ensamblador)
- [Catálogo de programas](#catálogo-de-programas)
- [Interfaz y hojas de cálculo](#interfaz-y-hojas-de-cálculo)
- [Instalación y configuración](#instalación-y-configuración)
- [Flujo de ejecución](#flujo-de-ejecución)
- [Pruebas y validación](#pruebas-y-validación)
- [Portal web y videos](#portal-web-y-videos)
- [Estructura del repositorio](#estructura-del-repositorio)
- [Alcance y limitaciones conocidas](#alcance-y-limitaciones-conocidas)
- [Desarrollo y contribuciones](#desarrollo-y-contribuciones)

## Acceso rápido

| Recurso | Enlace |
|---|---|
| Repositorio | [GitHub — EitoDiceBanana CPU Simulator](https://github.com/anaaacg/eitodicebanana_cpu_simulator_EC2) |
| Simulador en Google Sheets | [Abrir la hoja del simulador](https://docs.google.com/spreadsheets/d/1Q1Z3-gEOLg5WiQmmOn5n4sjX1HhEtP-ETrtq5bWOZEY/edit) |
| Tablero de trabajo | [GitHub Projects — Kanban](https://github.com/users/anaaacg/projects/3) |
| Portal web (fuente) | [`docs/index.html`](docs/index.html) |
| Diagramas Mermaid (ES) | [`Diagramas_EitoDiceBanana_Mermaid.md`](Diagramas_EitoDiceBanana_Mermaid.md) |
| Mermaid diagrams (EN) | [`EitoDiceBanana_Mermaid_Diagrams_EN.md`](EitoDiceBanana_Mermaid_Diagrams_EN.md) |
| Presentación interactiva | [`Presentacion html.html`](Presentacion%20html.html) |

El acceso a la hoja de cálculo depende de los permisos de Google configurados para el documento. Si no puedes abrirla, solicita acceso al propietario del archivo.

## Especificaciones del modelo

| Subsistema | Especificación documentada en el código |
|---|---|
| Procesador | CPU mononúcleo de 8 bits |
| Registros generales | AX, BX, CX y DX; 8 bits cada uno |
| Registros de control | PC, IR, MAR y MDR; definidos como registros de 8 bits |
| Banderas | ZF (Zero), CF (Carry/Borrow) y SF (Sign) |
| Ciclo | FETCH → DECODE → EXECUTE → STORE |
| Palabra de control | 26 señales binarias + 4 bits `ALU_OP` = 30 bits |
| RAM física | 256 bytes, 8 marcos de 32 bytes |
| Espacio virtual | 512 bytes, 16 páginas de 32 bytes; direcciones virtuales de 9 bits |
| Paginación | Tabla de páginas, bit Present, PFN, Dirty y Reference; reemplazo FIFO |
| Swap | Almacenamiento secundario emulado para páginas desalojadas modificadas |
| Caché | L1I: 8 B; L1D: 8 B; L2 unificada: 32 B; línea de 8 B |
| E/S | Teclado FIFO de 8 bytes y LCD de 8 posiciones |
| Ensamblador | Dos pasadas, resolución de etiquetas y generación de bytes de máquina |

Los valores anteriores describen el modelo y las constantes visibles en `Config.gs`, `CPU.gs`, `ControlUnit.gs`, `Memory.gs`, `VirtualMemory.gs`, `Paging.gs`, `Cache.gs`, `Keyboard.gs`, `LCD.gs` y `Assembler.gs`. Las cifras no representan las capacidades de un equipo físico.

## Arquitectura general

El usuario trabaja desde Google Sheets. El editor ASM y el catálogo proporcionan el código fuente; el ensamblador lo convierte en bytes y el cargador los coloca en el espacio de memoria virtual. El motor de ejecución avanza por las fases del procesador y coordina la unidad de control, los buses, la ALU, la memoria, la caché y los periféricos.

```mermaid
flowchart TD
    USER[Usuario] --> SHEETS[Google Sheets / interfaz]
    SHEETS --> ASM[Editor ASM / catálogo]
    ASM --> ASSEMBLER[Ensamblador de dos pasadas]
    ASSEMBLER --> LOADER[Cargador de programas]
    LOADER --> VM[Memoria virtual / MMU]
    VM --> CPU[CPU de 8 bits]
    CPU --> EXEC[Motor FETCH / DECODE / EXECUTE / STORE]
    EXEC --> CU[Unidad de control]
    CU --> CW[Palabra de control de 30 bits]
    CW --> BUS[Buses y buffers Tri-State]
    BUS --> ALU[ALU]
    BUS --> REG[Registros]
    BUS --> CACHE[Caché L1I / L1D / L2]
    BUS --> MMU[MMU / tabla de páginas]
    MMU --> RAM[RAM física: 256 B]
    MMU <--> SWAP[Swap emulado]
    BUS --> IO[Teclado FIFO / LCD 8×1]
    EXEC --> TRACE[TRAZA / registros de actividad]
```

El diagrama representa dependencias funcionales del simulador. No debe interpretarse como un esquema eléctrico ni como una afirmación de que cada flecha corresponde a una conexión física independiente.

## Arquitectura del procesador

### Registros y estado

El procesador utiliza cuatro registros generales de propósito general:

| Registro | Anchura | Uso |
|---|---:|---|
| `AX` | 8 bits | Registro general y operando de instrucciones |
| `BX` | 8 bits | Registro general y operando de instrucciones |
| `CX` | 8 bits | Registro general; suele emplearse como contador en los ejemplos |
| `DX` | 8 bits | Registro general y almacenamiento temporal |

También expone registros de control: `PC` (Program Counter), `IR` (Instruction Register), `MAR` (Memory Address Register) y `MDR` (Memory Data Register). El estado de las banderas se representa con `ZF`, `CF` y `SF`.

Los registros permiten observar los cambios producidos durante la ejecución. La implementación del módulo CPU conserva su estado en `DocumentProperties` de Apps Script y actualiza las celdas correspondientes de la hoja `CPU`.

### Ciclo de instrucción

El motor implementa cuatro fases de alto nivel. Cada fase puede contener más de una microoperación:

1. **FETCH:** obtiene los bytes de la siguiente instrucción desde memoria.
2. **DECODE:** interpreta el opcode y prepara la información de la instrucción y sus operandos.
3. **EXECUTE:** realiza la operación mediante la ALU, registros, memoria o periféricos.
4. **STORE:** registra el resultado y actualiza los registros o banderas afectados.

Un acceso que requiera una traducción de página puede generar micro-pasos adicionales. Por ello, el número de microoperaciones no tiene por qué coincidir con el número de instrucciones fuente.

### ALU y banderas

La ALU opera sobre valores de 8 bits y proporciona operaciones aritméticas y lógicas. El resultado se normaliza al rango de un byte. Las banderas reflejan condiciones del resultado:

- `ZF`: se activa cuando el resultado de 8 bits es cero.
- `SF`: representa el bit de signo del resultado de 8 bits.
- `CF`: registra el acarreo o préstamo de las operaciones aritméticas, según la operación.

`CMP` calcula una resta para actualizar las banderas sin sobrescribir los operandos de origen. Las operaciones lógicas actualizan las banderas lógicas y limpian `CF`, según la implementación de `ALU.gs`.

## Unidad de control y microoperaciones

La unidad de control genera la palabra de control consumida por el motor de microoperaciones. El formato definido en `ControlUnit.gs` contiene **30 bits**:

- **26 señales binarias** que habilitan fuentes, cargas y operaciones de memoria o E/S.
- **4 bits `ALU_OP`** que seleccionan una operación de la ALU.

### Señales de control

| Grupo | Señales |
|---|---|
| Program Counter | `En_PC`, `Ld_PC`, `Inc_PC` |
| MAR | `En_MAR`, `Ld_MAR` |
| Memoria / MDR | `Mem_R`, `Mem_W`, `Ld_MDR`, `En_MDR` |
| IR | `En_IR`, `Ld_IR` |
| AX | `En_AX`, `Ld_AX` |
| BX | `En_BX`, `Ld_BX` |
| CX | `En_CX`, `Ld_CX` |
| DX | `En_DX`, `Ld_DX` |
| ALU | `En_ALU`, `Ld_ALU_A`, `Ld_ALU_B`, `Ld_FLAGS` |
| Entrada / salida | `En_KBD`, `Ld_LCD` |
| Inmediatos | `En_IMM` |

### Codificación `ALU_OP`

| Código de 4 bits | Operación |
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

Antes de ejecutar una microoperación, el controlador valida la palabra de control. En el bus interno compartido, la validación limita a un solo transmisor activo por micro-paso; los transmisores no seleccionados permanecen en `HIGH_Z`. El valor binario y las señales activas pueden inspeccionarse en los paneles de control y de buses.

## Sistema de buses

La representación funcional diferencia:

| Bus / grupo | Dirección | Responsabilidad |
|---|---|---|
| Bus interno | Compartido | Transfiere bytes entre registros, ALU y fuentes internas |
| Bus de direcciones | CPU → memoria | Transporta la dirección seleccionada por el procesador |
| Bus de datos | Bidireccional | Transporta datos entre memoria y registros/buffers |
| Señales de control | Según señal | Coordinan lectura, escritura, cargas, habilitaciones y reloj |

`Buses.gs` mantiene el estado de los buses y el mapa de buffers Tri-State. El panel `BUSES` permite observar fuente activa, valor, dirección, sentido de transferencia y estado `ACTIVE` / `HIGH_Z`. La regla de arbitraje evita que dos fuentes internas conduzcan simultáneamente el mismo bus.

## Memoria física y virtual

### RAM física

La RAM tiene 256 bytes y se organiza en ocho marcos de 32 bytes:

| Parámetro | Valor |
|---|---:|
| Rango físico | `00h–FFh` |
| Capacidad | 256 bytes |
| Tamaño de marco | 32 bytes |
| Cantidad de marcos | 8 |
| Organización visual | 16 × 16 bytes |

La interfaz de memoria distingue un segmento de código (`00h–7Fh`) y un segmento de datos (`80h–FFh`). Parte del espacio físico superior está reservado para los periféricos descritos más adelante; no debe tratarse como memoria de datos ordinaria.

### Espacio virtual y formato de dirección

La memoria virtual tiene 512 bytes, direccionados con 9 bits, divididos en 16 páginas de 32 bytes. Una dirección virtual se descompone en:

```text
| VPN: 4 bits | OFFSET: 5 bits |
|-------------|----------------|
| 0..15       | 0..31          |
```

La traducción usa:

\[
VPN = \lfloor VA / 32 \rfloor, \qquad OFFSET = VA \bmod 32
\]

Si la entrada de la tabla indica que la página está presente, el marco físico se obtiene del campo `PFN` y la dirección física se calcula como:

\[
PA = PFN \times 32 + OFFSET
\]

La hoja `PAGINAS` expone la tabla de páginas y un monitor de traducción. Entre los campos observables están `Present`, `PFN`, `Dirty`, `Reference` y el estado de la página.

### Gestión de Page Fault y reemplazo FIFO

Cuando la página solicitada no está presente, `translateVirtualAddress()` detecta el fallo y el módulo de paginación resuelve la carga. El procedimiento implementado es:

1. Comprobar si la página ya fue cargada por otra operación.
2. Buscar un marco físico libre entre los marcos reemplazables.
3. Si no existe un marco libre, elegir la página residente más antigua según su secuencia de carga (`loadedAt`). Las lecturas y escrituras no cambian su antigüedad FIFO.
4. Si la víctima tiene `Dirty = 1`, conservar sus 32 bytes en el almacenamiento Swap emulado.
5. Cargar los 32 bytes de la página solicitada en el marco elegido.
6. Actualizar la tabla de páginas y las métricas de paginación.
7. Permitir que la operación de memoria continúe después de resolver el fallo.

**El marco físico 7 está fijado para E/S y no participa en el reemplazo FIFO.** El modelo conserva la asociación de la página virtual 7 con el marco físico 7. Los marcos que puede reemplazar FIFO son, por tanto, los marcos 0 a 6.

### Regiones reservadas para E/S

| Dirección física | Función |
|---|---|
| `E0h–E7h` | Región reservada |
| `E8h–EFh` | Almacenamiento físico de la FIFO del teclado |
| `F0h–F7h` | Región reservada |
| `F8h–FFh` | Buffer de video del LCD |

El teclado también expone una ventana MMIO virtual de solo lectura en `1F8h–1FFh`, que se traduce a las ocho posiciones físicas `E8h–EFh`. El acceso a esa ventana tiene una ruta especial en `VirtualMemory.gs`; no debe confundirse el alias virtual con el almacenamiento físico real de la cola.

## Jerarquía de caché

`Cache.gs` implementa una jerarquía simplificada de tres niveles. Cada línea almacena 8 bytes:

| Nivel | Tipo | Capacidad | Organización |
|---|---|---:|---|
| L1I | Instrucciones | 8 bytes | Una línea |
| L1D | Datos | 8 bytes | Una línea |
| L2 | Unificada | 32 bytes | Cuatro líneas de 8 bytes |

Parámetros de funcionamiento documentados en el módulo:

- Tamaño de línea: **8 bytes**.
- Reemplazo L1I/L1D: una única línea por caché.
- Reemplazo L2: **FIFO**.
- Política de escritura: **Write-through**.
- Asignación en escritura: **Write-allocate**.

El simulador registra hits, misses, cargas de líneas, reemplazos y eventos de acceso. La hoja `CACHE` presenta el contenido y las métricas de rendimiento. La caché es una abstracción didáctica; sus tamaños y reglas no representan la jerarquía de una CPU comercial.

## Periféricos de entrada y salida

### Teclado

El teclado implementa una FIFO limitada a **8 bytes**. La entrada se realiza desde la hoja `E-S`; cada carácter se convierte a su valor numérico de byte. El contenido canónico de la cola se guarda en RAM física en `E8h–EFh`; `DocumentProperties` conserva el contador de elementos y no el contenido ordinario de cada carácter.

La ventana MMIO virtual `1F8h–1FFh` permite leer las posiciones de la cola. El acceso a esta ventana es de solo lectura. La instrucción `IN` consume un byte de la FIFO a través de la señal `En_KBD`; el orden FIFO se conserva.

### LCD

El LCD es una pantalla de texto de **8 × 1 caracteres**. Su buffer ocupa `F8h–FFh`, con un byte por posición. La señal `Ld_LCD` controla la escritura y el cursor avanza circularmente sobre las ocho posiciones. La rutina de configuración `setupLCDPanel()` prepara su panel sin reconstruir la interfaz del teclado.

### Ejemplo integrado

El programa de eco utiliza ocho instrucciones `IN` y ocho instrucciones `OUT` para trasladar ocho caracteres desde la FIFO hacia el LCD. La demostración de integración documentada usa la cadena `EITO2026`.

```mermaid
flowchart LR
    INPUT[Entrada de carácter] --> FIFO[FIFO de 8 bytes / E8h–EFh]
    FIFO --> KBD[En_KBD]
    KBD --> REG[Registro de CPU]
    REG --> OUT[Out / Ld_LCD]
    OUT --> LCD[Buffer F8h–FFh / LCD 8×1]
```

## ISA y ensamblador

### Formato de instrucciones

El conjunto de instrucciones usa opcodes y longitudes definidos en `Assembler.gs`. Las instrucciones pueden tener longitud variable; el ensamblador calcula los desplazamientos antes de codificar el programa.

| Instrucción | Opcode | Bytes | Función |
|---|---:|---:|---|
| `MOV_IMM` | `01h` | 4 | Carga un inmediato en un registro |
| `MOV_REG` | `02h` | 3 | Copia un registro a otro |
| `LOAD` | `03h` | 4 | Lee desde memoria virtual a un registro |
| `STORE` | `04h` | 4 | Escribe un registro en memoria virtual |
| `IN` | `05h` | 2 | Lee un byte del teclado |
| `OUT` | `06h` | 2 | Envía un byte al LCD |
| `ADD` | `10h` | 4 | Suma operandos |
| `SUB` | `11h` | 4 | Resta operandos |
| `INC` | `12h` | 2 | Incrementa un registro |
| `DEC` | `13h` | 2 | Decrementa un registro |
| `CMP` | `14h` | 4 | Compara operandos mediante una resta para actualizar flags |
| `AND` | `15h` | 4 | AND bit a bit |
| `OR` | `16h` | 4 | OR bit a bit |
| `XOR` | `17h` | 4 | XOR bit a bit |
| `NOT` | `18h` | 2 | NOT bit a bit |
| `JMP` | `20h` | 2 | Salto incondicional |
| `JZ` | `21h` | 2 | Salto si `ZF = 1` |
| `JNZ` | `22h` | 2 | Salto si `ZF = 0` |
| `HLT` | `FFh` | 1 | Detiene el procesador |

Los códigos de registro son `AX = 00h`, `BX = 01h`, `CX = 02h` y `DX = 03h`. La implementación también define los modos `REGISTER = 00h` e `IMMEDIATE = 01h`.

### Ensamblador de dos pasadas

El ensamblador realiza dos recorridos sobre el código fuente:

- **Pasada 1:** elimina comentarios, identifica etiquetas, valida definiciones duplicadas y calcula la dirección asociada a cada etiqueta según la longitud de las instrucciones.
- **Pasada 2:** codifica opcodes y operandos, resuelve referencias hacia delante y hacia atrás y produce la secuencia de bytes de máquina.

Se admiten etiquetas simbólicas como `LOOP:` y saltos `JMP`, `JZ` y `JNZ`. Las direcciones de memoria virtual se expresan en hexadecimal dentro del rango `000h–1FFh`. El segmento de código documentado para el cargador es `000h–07Fh`.

Ejemplo:

```asm
; Suma 2 cinco veces usando un ciclo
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

El cargador (`loadProgram()` y `loadProgramFromInterface()`) coloca el código ensamblado en memoria virtual y prepara el estado inicial de ejecución. No se debe confundir el editor de texto ASM con el código máquina ya cargado.

## Catálogo de programas

El módulo `ProgramCatalog.gs` mantiene un catálogo persistente en la hoja `CATALOGO_ASM`. La instalación añade los programas semilla cuyos identificadores aún no existen, sin sobrescribir registros existentes. Al seleccionar un programa, su código fuente se copia al rango `ASM!D8:D37` como una copia de trabajo independiente.

| Programa | Contenido y objetivo |
|---|---|
| **Program 1 — Arithmetic and Loops** | Usa AX, BX, CX y DX en un ciclo; calcula una suma repetida y guarda el resultado en `120h`. |
| **Program 2 — Keyboard to LCD Echo** | Lee ocho caracteres de la FIFO y los envía al LCD; la demostración utiliza `EITO2026`. |
| **Program 3 — Scattered Memory Access** | Escribe en páginas virtuales 8, 10, 12 y 14 y vuelve a leer una de ellas para observar Page Faults y misses de caché. |
| **Program 4 — Scattered Memory Stress Test** | Accede a ocho páginas no consecutivas (VPN 8, 10, 12, 14, 9, 11, 13 y 15), incluye escrituras y lecturas y permite observar FIFO, Swap y caché. |

**Alcance del catálogo:** el código actual implementa la creación/verificación de la hoja, la siembra de registros iniciales, la lectura, el selector y la copia al editor ASM. No se encontró una interfaz o API de catálogo que implemente un flujo CRUD completo para crear, editar, guardar y eliminar programas desde el simulador. La fuente del catálogo puede mantenerse editando directamente sus filas en la hoja `CATALOGO_ASM`; la copia cargada en ASM no actualiza automáticamente el registro original.

## Interfaz y hojas de cálculo

Las hojas configuradas en `Config.gs` son:

| Hoja | Responsabilidad |
|---|---|
| `INICIO` | Dashboard de estado y controles principales |
| `CPU` | Registros, banderas, fase y controles de ejecución |
| `BUSES` | Buses, buffers Tri-State y palabra de control |
| `MEMORIA` | Vista de RAM física de 256 bytes |
| `PAGINAS` | Tabla de páginas, traducción, Page Fault, FIFO y Swap |
| `VRAM` | Vista de actividad asociada a memoria virtual, cuando se instala el módulo correspondiente |
| `CACHE` | Líneas y métricas de caché |
| `E-S` | Panel de teclado y LCD |
| `ASM` | Editor de código fuente y resultado de ensamblado |
| `TRAZA` | Historial de pasos y microoperaciones |
| `EQUIPO` | Identidad del equipo |
| `CATALOGO_ASM` | Catálogo persistente; se crea mediante `setupProgramCatalog()` |

`HomeDashboard.gs` define `setupTask18Home()`, que reconstruye el dashboard `INICIO` y trabaja sobre esa hoja. El diseño usa la paleta oscura y amarilla configurada en `Config.gs`. Los paneles especializados se dibujan desde sus respectivos módulos.

## Instalación y configuración

### Requisitos

- Cuenta de Google con permiso para crear o editar una hoja de cálculo.
- Google Sheets y Google Apps Script.
- Navegador compatible con Google Sheets.
- Una copia de trabajo de la hoja, especialmente para instalación y pruebas.

### Incorporación del código

La rama `main` contiene los módulos `.gs` en la raíz del repositorio. No se encontró un `appsscript.json` en la raíz durante esta revisión; por ello, el procedimiento documentado es incorporar los archivos al proyecto de Apps Script vinculado a la hoja, no ejecutar un despliegue automatizado con `clasp` desde este repositorio.

1. Crea una copia de la hoja de cálculo o prepara una hoja nueva para pruebas.
2. Abre **Extensiones → Apps Script**.
3. Crea en el editor los archivos `.gs` correspondientes y copia el contenido de los módulos del repositorio. Conserva los nombres y evita duplicar declaraciones globales al integrar versiones.
4. Guarda el proyecto y revisa que todos los módulos dependientes estén presentes antes de ejecutar funciones.
5. Ejecuta `setupSimulator()` **una sola vez en la instalación inicial** y autoriza los permisos solicitados.
6. Ejecuta `setupProgramCatalog()` para crear o verificar `CATALOGO_ASM` y sembrar los cuatro programas iniciales.
7. Configura los paneles especializados según los módulos incorporados:
   - `setupKeyboardPanel()` y `installKeyboardInputTrigger()` para la entrada del teclado.
   - `setupLCDPanel()` para la pantalla LCD.
   - `setupControlUnitPanel()` para el panel de la unidad de control.
   - `renderBusesDashboard()`, `renderVirtualMemoryDashboard()` y `renderCacheDashboard()` para sus vistas.
   - `setupCPUControls()` e `installCPUControlTrigger()` para crear los controles e instalar su disparador en la hoja CPU.
8. Ejecuta `setupTask18Home()` para construir el dashboard principal de la versión actual.
9. Recarga la hoja de cálculo. El menú personalizado `EitoDiceBanana` aparece mediante `onOpen()`.

> **Advertencia crítica — `setupSimulator()` es destructivo.** `prepareSheet_()` limpia las hojas listadas en `CONFIG.SHEETS` antes de reconstruir su interfaz. No lo ejecutes para “actualizar” una instalación que ya contiene datos, programas o resultados que quieras conservar. Haz una copia de seguridad y utiliza las rutinas específicas de cada panel para actualizar la interfaz. `setupProgramCatalog()` está diseñado para comprobar y sembrar entradas faltantes sin borrar los registros existentes; `setupTask18Home()` modifica la hoja `INICIO`.

La lista anterior describe las rutinas de instalación visibles en `main`. La configuración concreta puede requerir adaptar permisos y activar los disparadores instalables de Apps Script según la cuenta y la copia utilizada.

## Flujo de ejecución

1. Abre `CATALOGO_ASM` y selecciona uno de los cuatro programas disponibles, o escribe un programa en `ASM`.
2. Confirma el código fuente en `ASM!D8:D37` si proviene del catálogo.
3. Usa la acción **LOAD PROGRAM** del menú `EitoDiceBanana` o la función `uiLoadProgram()` para ensamblar y cargar el código.
4. Ejecuta `STEP` para avanzar paso a paso o `RUN` para ejecutar continuamente.
5. Usa `PAUSE` para solicitar una pausa, `RESUME` para continuar y `RESET` para reiniciar el estado de ejecución.
6. Inspecciona simultáneamente `CPU`, `BUSES`, `MEMORIA`, `PAGINAS`, `CACHE`, `E-S` y `TRAZA` para correlacionar instrucciones, registros, señales, traducciones y actividad de memoria.

`Main.gs` protege las operaciones de control de CPU mediante un bloqueo de documento. La señal de pausa se almacena de forma independiente para que el proceso RUN pueda atenderla después de completar la fase en curso. `Config.gs` define un retraso de ejecución predeterminado de 500 ms, con límites configurados de 100 a 2000 ms; el motor limita una ejecución continua a 240 000 ms (4 minutos) por ciclo RUN.

## Pruebas y validación

Los archivos contienen funciones de prueba ejecutables desde el entorno de Apps Script. Algunas pruebas son unitarias y otras integran varios subsistemas:

| Área | Funciones de prueba disponibles en `main` |
|---|---|
| ALU | `testALUModule()` / pruebas auxiliares definidas en `ALU.gs` |
| Ejecución | `testExecutionModule()`, `testPhase2ExecutionModule()`, `testFlagsDiagnostics()` |
| Control de memoria virtual | `testVirtualMemoryModule()`, `testTask08CPUPageFaultProgram()` |
| Paginación | `testTask08PagingModule()`, `testTask12LCDFrameProtection()` |
| Caché | `testCacheModule()`, `testCacheHitMissMonitoring()` |
| Integración memoria/caché | `testTask09VirtualCacheIntegration()` |
| Ensamblador | `testAssemblerModule()`, `testExtendedAssemblerModule()` |
| Catálogo | `testTask14CatalogModule()`, `testTask14ProgramsExecution()` |
| Teclado | `testKeyboardModule()`, `testTask11KeyboardCPUIntegration()` |
| Teclado y LCD | `testTask16KeyboardLCDEcho()` |
| Accesos dispersos | `testTask17ScatteredMemoryProgram()` |

**Importante:** la presencia de una función de prueba en el repositorio no demuestra que haya sido ejecutada ni que haya pasado en la versión desplegada de Google Sheets. Este documento no afirma que la suite completa se haya ejecutado. Ejecuta las pruebas en una copia aislada: algunas inicializan, reinician o modifican el estado del simulador para validar sus resultados.

## Portal web y biblioteca audiovisual

El proyecto incluye un portal web estático bilingüe (español e inglés) publicado mediante GitHub Pages. El portal reúne la descripción del simulador, sus módulos, el ciclo de instrucción, los recursos del proyecto, la información del equipo y una biblioteca audiovisual integrada.

La biblioteca está organizada como **16 cápsulas audiovisuales publicadas en YouTube**, distribuidas en ocho pares temáticos. Cada par contiene una cápsula de fundamentos teóricos y otra de demostración práctica. Los videos se reproducen dentro del portal mediante el reproductor incrustado de YouTube en modo de privacidad mejorada (`youtube-nocookie.com`); por ello, los archivos multimedia se alojan en YouTube y no se guardan en el repositorio.

### Catálogo de videos

| N.º | Tema | Cápsula teórica | Cápsula práctica |
|---:|---|---|---|
| 1 | Arquitectura Von Neumann, registros y ciclo de instrucción | Modelo Von Neumann, organización de memoria, registros AX–DX, PC, IR, MAR, MDR, flags y etapas FETCH, DECODE, EXECUTE y STORE. | Ejecución paso a paso de una instrucción aritmética, observando cambios en PC, IR, ALU, registros y traza. |
| 2 | Buses, Tri-State y palabra de control | Buses interno, de direcciones y de datos; señales Enable/Load; estados `ACTIVE` y `HIGH_Z`; prevención de contención. | Recorrido de microoperaciones para identificar el transmisor habilitado, los buffers en `HIGH_Z` y la palabra de control. |
| 3 | Jerarquía de caché L1I, L1D y L2 | Separación de cachés de instrucciones y datos, caché unificada L2, líneas, localidad, hits, misses y reemplazo. | Ejecución de un programa con accesos repetidos para observar cargas de líneas, hits, misses y métricas de rendimiento. |
| 4 | RAM física, memoria virtual y Page Fault | Direcciones virtuales, VPN y offset, tabla de páginas, marcos, bits Present/Dirty, FIFO y almacenamiento Swap. | Acceso a páginas no residentes, generación de Page Fault, selección de víctima, transferencia a Swap y carga de página. |
| 5 | Entrada/salida: teclado y LCD | E/S mapeada en memoria, cola FIFO de 8 bytes, direcciones MMIO, buffer de video e instrucciones `IN`/`OUT`. | Ingreso de `EITO2026`, lectura secuencial desde el teclado y escritura de los caracteres en el LCD 8×1. |
| 6 | Catálogo ASM y editor de programas | ISA, mnemónicos, opcodes, ensamblador de dos pasadas, resolución de etiquetas y carga de programas. | Selección de un programa del catálogo, transferencia al editor ASM, ensamblado, carga y ejecución. La demostración CRUD solo aplica si esas operaciones están implementadas en la versión presentada. |
| 7 | Metodologías ágiles: Kanban y Gitflow | Organización del trabajo, tablero Kanban, estados de tareas, límites WIP, ramas, commits y Pull Requests. | Recorrido del tablero real del equipo y demostración del flujo de trabajo Git usado para desarrollar e integrar cambios. |
| 8 | Computación cuántica: qubits, hardware y Qiskit | Qubits, superposición, entrelazamiento, puertas H y CNOT, medición, transmones y criogenia. | Construcción y ejecución de un estado de Bell con Qiskit/AerSimulator, mediciones y análisis del histograma de resultados. |

### Criterios de producción y publicación

- **Cantidad:** ocho pares temáticos, 16 videos en total.
- **Duración:** cada cápsula debe mantenerse por debajo de cinco minutos.
- **Subtítulos:** cada video cuenta con pistas CC en español e inglés, configuradas en YouTube Studio.
- **Presentación:** el expositor aparece en cámara durante una parte de la grabación, de acuerdo con los requisitos de la presentación del proyecto.
- **Organización:** la explicación conceptual y la demostración práctica se mantienen separadas para facilitar la consulta y evaluación.
- **Alojamiento:** YouTube entrega los videos; GitHub Pages publica únicamente la interfaz web y sus recursos estáticos.

### Integración técnica con YouTube

El archivo `docs/assets/site.js` mantiene un arreglo `videoIds` con dos identificadores por tema (`theory` y `practical`). El portal utiliza esos IDs para generar las direcciones de inserción. La estructura de configuración es:

```js
const videoIds = [
  { theory: "ID_TEORIA_1", practical: "ID_PRACTICA_1" },
  { theory: "ID_TEORIA_2", practical: "ID_PRACTICA_2" },
  { theory: "ID_TEORIA_3", practical: "ID_PRACTICA_3" },
  { theory: "ID_TEORIA_4", practical: "ID_PRACTICA_4" },
  { theory: "ID_TEORIA_5", practical: "ID_PRACTICA_5" },
  { theory: "ID_TEORIA_6", practical: "ID_PRACTICA_6" },
  { theory: "ID_TEORIA_7", practical: "ID_PRACTICA_7" },
  { theory: "ID_TEORIA_8", practical: "ID_PRACTICA_8" }
];
```

Los textos `ID_TEORIA_n` e `ID_PRACTICA_n` representan el lugar donde se configuran los identificadores reales; no son URLs ni IDs publicados. Se utiliza el identificador del video, no la URL completa. Por ejemplo, el ID de `https://www.youtube.com/watch?v=AbC123xyz` es `AbC123xyz`.

El reproductor se construye con una URL de la forma `https://www.youtube-nocookie.com/embed/VIDEO_ID`. El parámetro `cc_load_policy=1` solicita mostrar subtítulos, pero no valida que las pistas estén disponibles ni selecciona automáticamente una traducción correcta. La disponibilidad y sincronización de CC en español e inglés debe comprobarse en cada video desde YouTube.

Para que la inserción funcione, los videos deben estar configurados como **Públicos** o **No listados** y permitir la reproducción insertada. Los videos privados no son adecuados para una página pública de GitHub Pages.

### Publicación con GitHub Pages

El portal está preparado para publicarse desde la carpeta `docs/`. En GitHub, abre **Settings → Pages**, selecciona **Deploy from a branch**, elige la rama `main` y la carpeta `/docs`, y guarda la configuración. El archivo `docs/index.html` actúa como página de entrada; `docs/assets/site.css` y `docs/assets/site.js` aportan los estilos, la navegación bilingüe y la integración de los reproductores.

La publicación web y el alojamiento audiovisual son servicios separados: GitHub Pages sirve el portal estático y YouTube transmite los videos incrustados.

## Estructura del repositorio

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

La tabla resume responsabilidades principales, no un orden de carga de archivos. Apps Script evalúa las declaraciones globales del proyecto; por ello, los nombres de constantes y funciones deben mantenerse únicos.

| Archivo | Responsabilidad principal |
|---|---|
| `Config.gs` | Parámetros globales, configuración de CPU, memoria, hojas y colores |
| `UI.gs` | Creación inicial y formato de las hojas de cálculo; controles CPU y panel de unidad de control |
| `Main.gs` | Menú, STEP/RUN/PAUSE/RESUME/RESET/LOAD y coordinación de ejecución |
| `HomeDashboard.gs` | Dashboard principal `INICIO` y selector de programas |
| `CPU.gs` | Estado, registros, banderas y visualización del procesador |
| `ALU.gs` | Operaciones aritméticas, lógicas y actualización de flags |
| `ControlUnit.gs` | Palabra de control, validación de señales y ejecución de microoperaciones |
| `Buses.gs` | Estado de buses, buffers Tri-State y panel `BUSES` |
| `Memory.gs` | RAM física, validación de bytes y conversión dirección/marco/desplazamiento |
| `VirtualMemory.gs` | Espacio virtual, tabla de páginas, MMU y accesos virtuales |
| `Paging.gs` | Page Fault, asignación de marcos, FIFO, Swap y protección del marco fijado |
| `Cache.gs` | L1I/L1D/L2, políticas, estadísticas y dashboard |
| `Keyboard.gs` | FIFO de teclado, MMIO, almacenamiento en RAM y disparador de entrada |
| `LCD.gs` | Buffer físico, cursor circular y panel LCD 8×1 |
| `Assembler.gs` | ISA, ensamblador de dos pasadas y cargador de programas |
| `Execution.gs` | Estado del procesador, decodificación y motor FETCH/DECODE/EXECUTE/STORE |
| `ProgramCatalog.gs` | Catálogo persistente, programas semilla, selector y copia al editor ASM |
| `ScatteredMemory.gs` | Programa y prueba integrada de acceso a páginas no consecutivas |

## Alcance y limitaciones conocidas

- Es una **simulación educativa** y no emula temporización eléctrica, hardware real, interrupciones de un sistema operativo ni concurrencia de un procesador físico.
- La CPU es un modelo mononúcleo de 8 bits con el conjunto de instrucciones enumerado en este documento; no debe asumirse compatibilidad con x86, ARM u otra ISA comercial.
- La RAM física, la memoria virtual y la caché tienen tamaños y políticas definidos para hacer observables conceptos académicos, no para modelar un rendimiento realista.
- El catálogo tiene cuatro entradas iniciales y un selector funcional. El flujo CRUD completo indicado como tema de un video no está implementado como una interfaz específica en `ProgramCatalog.gs`.
- La disponibilidad de los videos incrustados depende de que los IDs configurados en `docs/assets/site.js` correspondan a videos accesibles y con reproducción insertada habilitada. El repositorio no ejecuta una verificación automática de disponibilidad de YouTube ni de las pistas CC.
- Las funciones de prueba deben ejecutarse en Apps Script; el repositorio no proporciona evidencia automática de resultados en todas las cuentas o despliegues.
- La integración actual de los archivos `.gs` con Google Sheets se realiza en un proyecto vinculado. No se encontró un manifiesto `appsscript.json` en la raíz de `main` durante esta revisión.

## Desarrollo y contribuciones

El repositorio utiliza GitHub para versionar los módulos y coordinar el trabajo. El tablero del equipo se encuentra en [GitHub Projects](https://github.com/users/anaaacg/projects/3).

Flujo recomendado para cambios:

1. Crear una rama desde `main` con un nombre descriptivo (`feature/...`, `fix/...` o `docs/...`).
2. Mantener cada cambio acotado al módulo responsable y revisar las dependencias antes de modificar interfaces compartidas.
3. Probar la funcionalidad en una copia de Google Sheets.
4. Registrar cambios con commits descriptivos y abrir un Pull Request hacia la rama de integración definida por el equipo.
5. Actualizar ambos README cuando cambien arquitectura, instrucciones de instalación, ISA o comportamiento observable.

Antes de integrar cambios en módulos compartidos (`ControlUnit.gs`, `Buses.gs`, `Execution.gs`, `VirtualMemory.gs` y `Paging.gs`), comprueba especialmente que los nombres globales sigan siendo únicos, que las señales de control no provoquen contención y que los datos sobrevivan a Page Fault y reemplazo.

## Información del proyecto

- **Proyecto:** EitoDiceBanana CPU Simulator
- **Curso:** Arquitectura de Computadoras — SIS-131
- **Universidad:** Universidad Católica Boliviana, Sede Santa Cruz
- **Versión declarada:** `2.0.0` (`Config.gs`)
- **Equipo:** Ana Cabrera, Eito Ygei y Eduardo Miranda
- **Repositorio:** [anaaacg/eitodicebanana_cpu_simulator_EC2](https://github.com/anaaacg/eitodicebanana_cpu_simulator_EC2)

---

*EitoDiceBanana — comprender la arquitectura de computadores observando su ejecución.*
