const translations = {
  es: {
    skip:"Saltar al contenido",navHome:"Inicio",navSimulator:"Simulador",navArchitecture:"Arquitectura",navVideos:"Videos",navResources:"Recursos",navTeam:"Equipo",
    heroEyebrow:"UCB SANTA CRUZ · SIS-131 · ARQUITECTURA DE COMPUTADORAS",heroTitle:'Un computador de 8 bits.<br><em>Abierto para explorar.</em>',heroLead:"Aprende cómo trabajan la CPU, los buses, la caché, la memoria virtual y los periféricos observando cada paso dentro de un simulador interactivo construido con Google Sheets y Apps Script.",openSimulator:'Abrir el simulador <span aria-hidden="true">↗</span>',exploreVideos:'Explorar videos <span aria-hidden="true">↓</span>',architectureMap:"MAPA DEL SISTEMA",educationalModel:"MODELO EDUCATIVO",controlUnit:"UNIDAD DE CONTROL",memory:"MEMORIA",visualCaption:"Componentes conectados en un único sistema",
    metricCpu:"CPU mononúcleo",metricRam:"RAM física",metricVirtual:"Memoria virtual",metricPages:"Páginas virtuales",metricVideos:"Cápsulas planificadas",
    simEyebrow:"EL SIMULADOR",simTitle:'Explora cada módulo.<br><em>Entiende el conjunto.</em>',simIntro:"La hoja principal reúne el estado del sistema. Las demás pestañas permiten profundizar en cada componente y seguir la ejecución.",moduleCpu:"Procesador y ALU",moduleCpuText:"Registros de 8 bits, flags y ciclo de instrucción FETCH, DECODE, EXECUTE y STORE.",moduleBuses:"Buses y control",moduleBusesText:"Transferencias internas y externas, buffers Tri-State, High-Z y palabra de control.",moduleCache:"Jerarquía de caché",moduleCacheText:"Cachés separadas de instrucciones y datos, además de una caché L2 unificada.",moduleMemory:"Memoria y paginación",moduleMemoryText:"RAM física, memoria virtual, tabla de páginas, fallos de página y almacenamiento Swap.",moduleIo:"Periféricos de E/S",moduleIoText:"Teclado con cola FIFO de 8 bytes y pantalla LCD de 8×1 caracteres.",moduleAsm:"Ensamblador y programas",moduleAsmText:"Editor ASM, catálogo de ejemplos, traducción a código máquina y ejecución controlada.",dashboardLabel:"PUNTO DE PARTIDA",dashboardTitle:"El dashboard INICIO te da una vista general.",dashboardText:"Consulta registros, buses, memoria, caché, páginas y periféricos sin perder de vista el estado de ejecución.",openSheet:"Ir a Google Sheets ↗",
    cycleEyebrow:"CICLO DE INSTRUCCIÓN",cycleTitle:'Una instrucción.<br><em>Cuatro fases visibles.</em>',cycleIntro:"El procesador avanza por las etapas del ciclo y la traza permite observar los micro-pasos que producen cada cambio.",fetchText:"Busca los bytes de la siguiente instrucción en memoria.",decodeText:"Interpreta el opcode, reconoce los operandos y prepara las señales.",executeText:"Realiza la operación con la ALU, registros, memoria o periféricos.",storeText:"Guarda el resultado y actualiza los registros o flags necesarios.",stepNote:"STEP avanza un micro-paso; RUN ejecuta continuamente.",
    videoEyebrow:"BIBLIOTECA AUDIOVISUAL",videoTitle:'Aprende la teoría.<br><em>Compruébala en vivo.</em>',videoIntro:"Ocho pares complementarios: un video teórico y otro práctico por tema. Cada cápsula debe durar menos de cinco minutos y contar con subtítulos CC en español e inglés.",pairLabel:"pares temáticos",capsuleLabel:"cápsulas en total",durationLabel:"por video",captionsLabel:"subtítulos CC",speakerLabel:"expositor visible",videoFootnote:"Los espacios marcados como pendientes son marcadores de posición: todavía no representan videos publicados.",
    resourcesEyebrow:"RECURSOS ABIERTOS",resourcesTitle:'Todo el proyecto,<br><em>en un solo lugar.</em>',resourcesIntro:"Accede al código, al simulador, al tablero de trabajo y a los documentos de apoyo.",resourceCode:"Código fuente y versiones",resourceSheet:"Abrir el simulador",resourceBoard:"Tablero Kanban del equipo",resourceDocs:"Documentación técnica ES / EN",resourceDefense:"Defensa interactiva",resourceDefenseText:"Presentación técnica por diapositivas",resourceSlides:"Diapositivas",resourceSlidesText:"Presentación descargable del equipo",
    teamEyebrow:"EL EQUIPO",teamTitle:"EitoDiceBanana",teamIntro:"Proyecto integrador de Arquitectura de Computadoras, SIS-131, Universidad Católica Boliviana — Sede Santa Cruz.",profilePending:"Rol, fotografía y biografía profesional por completar.",teamNote:"Antes de la entrega final, reemplaza estos espacios por fotografías formales, roles reales y una breve biografía de cada integrante.",footerText:"Un recurso educativo abierto para explorar la arquitectura de computadoras.",backTop:"Volver arriba ↑",footerCourse:"Arquitectura de Computadoras · UCB Santa Cruz",theory:"TEORÍA",practical:"PRÁCTICA",pending:"PENDIENTE DE GRABACIÓN",pairPrefix:"PAR",captionCheck:"VIDEO PUBLICADO · VERIFICAR CC ES/EN",theoryDesc:"Explicar los conceptos y mostrar un esquema claro.",practiceDesc:"Demostrar el fenómeno dentro del simulador o en el código.",
    pairs:[
      ["Von Neumann, registros y ciclo de instrucción","Explicar el modelo Von Neumann, AX–DX, PC, IR, MAR, MDR, flags y las cuatro fases del ciclo.","Ejecutar una instrucción aritmética paso a paso y mostrar PC, IR, ALU y registros."],
      ["Buses, Tri-State y palabra de control","Explicar bus de datos, direcciones y control; estados 0, 1 y High-Z; señales Enable y Load.","Avanzar micro-pasos y señalar el único emisor activo, los buffers High-Z y la palabra de control."],
      ["Jerarquía de caché L1I, L1D y L2","Explicar localidad temporal y espacial, capacidad de cada nivel, Hit y Miss.","Ejecutar un bucle, mostrar el primer Miss, la carga de líneas, los Hits y el Hit Rate."],
      ["RAM física, memoria virtual y Page Fault","Explicar 16 páginas virtuales, 8 marcos físicos, tabla de páginas, Dirty Bit, FIFO y Swap.","Provocar un Page Fault, observar la selección de víctima, el guardado en Swap y la carga en RAM."],
      ["Entrada y salida: teclado y LCD","Explicar E/S mapeada en memoria, FIFO de 8 bytes, buffer de video e instrucciones IN/OUT.","Ingresar EITO2026, leer los caracteres con IN y mostrar el resultado en el LCD 8×1."],
      ["Catálogo ASM y editor de programas","Explicar ISA, mnemónicos, opcodes, ensamblador, carga y gestión CRUD del catálogo.","Crear, editar, guardar, borrar y ejecutar un programa. Grabar esta práctica cuando el CRUD esté implementado y probado."],
      ["Metodologías ágiles: Kanban y Gitflow","Explicar tablero, límites WIP, flujo de tareas, ramas feature, commits y Pull Requests.","Mostrar el tablero real, crear o revisar una rama feature, hacer un commit y abrir/revisar un Pull Request."],
      ["Computación cuántica: qubits, hardware y Qiskit","Explicar qubit, superposición, entrelazamiento, puertas H/CNOT, medición, transmones y criogenia.","Ejecutar en Python el estado de Bell con H y CNOT, medir 1024 shots en AerSimulator y analizar el histograma."]
    ]
  },
  en: {
    skip:"Skip to content",navHome:"Home",navSimulator:"Simulator",navArchitecture:"Architecture",navVideos:"Videos",navResources:"Resources",navTeam:"Team",
    heroEyebrow:"UCB SANTA CRUZ · SIS-131 · COMPUTER ARCHITECTURE",heroTitle:'An 8-bit computer.<br><em>Open to exploration.</em>',heroLead:"Learn how the CPU, buses, cache, virtual memory and peripherals work by following each step inside an interactive simulator built with Google Sheets and Apps Script.",openSimulator:'Open simulator <span aria-hidden="true">↗</span>',exploreVideos:'Explore videos <span aria-hidden="true">↓</span>',architectureMap:"SYSTEM MAP",educationalModel:"EDUCATIONAL MODEL",controlUnit:"CONTROL UNIT",memory:"MEMORY",visualCaption:"Components connected as one system",
    metricCpu:"Single-core CPU",metricRam:"Physical RAM",metricVirtual:"Virtual memory",metricPages:"Virtual pages",metricVideos:"Planned capsules",
    simEyebrow:"THE SIMULATOR",simTitle:'Explore each module.<br><em>Understand the whole.</em>',simIntro:"The main sheet brings the system status together. The other tabs let you inspect each component and follow execution.",moduleCpu:"Processor and ALU",moduleCpuText:"8-bit registers, flags and the FETCH, DECODE, EXECUTE and STORE instruction cycle.",moduleBuses:"Buses and control",moduleBusesText:"Internal and external transfers, Tri-State buffers, High-Z and the control word.",moduleCache:"Cache hierarchy",moduleCacheText:"Separate instruction and data caches, plus a unified L2 cache.",moduleMemory:"Memory and paging",moduleMemoryText:"Physical RAM, virtual memory, page table, page faults and Swap storage.",moduleIo:"I/O peripherals",moduleIoText:"An 8-byte FIFO keyboard queue and an 8×1 character LCD.",moduleAsm:"Assembler and programs",moduleAsmText:"ASM editor, example catalog, machine-code translation and controlled execution.",dashboardLabel:"START HERE",dashboardTitle:"The HOME dashboard gives you the big picture.",dashboardText:"Inspect registers, buses, memory, cache, pages and peripherals while keeping track of execution status.",openSheet:"Open Google Sheets ↗",
    cycleEyebrow:"INSTRUCTION CYCLE",cycleTitle:'One instruction.<br><em>Four visible phases.</em>',cycleIntro:"The processor moves through the cycle stages, while the trace lets you inspect the micro-steps behind each change.",fetchText:"Fetches the bytes of the next instruction from memory.",decodeText:"Interprets the opcode, identifies operands and prepares control signals.",executeText:"Performs the operation using the ALU, registers, memory or peripherals.",storeText:"Stores the result and updates the required registers or flags.",stepNote:"STEP advances one micro-step; RUN executes continuously.",
    videoEyebrow:"VIDEO LIBRARY",videoTitle:'Learn the theory.<br><em>See it happen live.</em>',videoIntro:"Eight complementary pairs: one theory video and one practical video for each topic. Every capsule must be under five minutes and include Spanish and English closed captions.",pairLabel:"topic pairs",capsuleLabel:"videos in total",durationLabel:"per video",captionsLabel:"CC subtitles",speakerLabel:"presenter visible",videoFootnote:"Items marked as pending are placeholders. They do not represent published videos yet.",
    resourcesEyebrow:"OPEN RESOURCES",resourcesTitle:'The whole project,<br><em>in one place.</em>',resourcesIntro:"Access the source code, simulator, team board and supporting documents.",resourceCode:"Source code and versions",resourceSheet:"Open the simulator",resourceBoard:"Team Kanban board",resourceDocs:"Technical documentation ES / EN",resourceDefense:"Interactive defense",resourceDefenseText:"Technical slide presentation",resourceSlides:"Slides",resourceSlidesText:"Downloadable team presentation",
    teamEyebrow:"THE TEAM",teamTitle:"EitoDiceBanana",teamIntro:"Computer Architecture integrative project, SIS-131, Universidad Católica Boliviana — Santa Cruz Campus.",profilePending:"Role, photograph and professional bio to be completed.",teamNote:"Before final submission, replace these placeholders with formal photos, actual roles and a short bio for each team member.",footerText:"An open educational resource for exploring computer architecture.",backTop:"Back to top ↑",footerCourse:"Computer Architecture · UCB Santa Cruz",theory:"THEORY",practical:"PRACTICE",pending:"RECORDING PENDING",pairPrefix:"PAIR",captionCheck:"VIDEO PUBLISHED · VERIFY ES/EN CC",theoryDesc:"Explain the concepts and show a clear diagram.",practiceDesc:"Demonstrate the phenomenon in the simulator or code.",
    pairs:[
      ["Von Neumann, registers and instruction cycle","Explain the Von Neumann model, AX–DX, PC, IR, MAR, MDR, flags and the four cycle phases.","Execute an arithmetic instruction step by step and show PC, IR, ALU and registers."],
      ["Buses, Tri-State and control word","Explain data, address and control buses; 0, 1 and High-Z states; Enable and Load signals.","Step through micro-operations and identify the only active driver, High-Z buffers and control word."],
      ["L1I, L1D and L2 cache hierarchy","Explain temporal and spatial locality, each level's capacity, Hit and Miss.","Run a loop, show the first Miss, line loads, subsequent Hits and Hit Rate."],
      ["Physical RAM, virtual memory and Page Fault","Explain 16 virtual pages, 8 physical frames, page table, Dirty Bit, FIFO and Swap.","Trigger a Page Fault, observe victim selection, Swap write and page loading into RAM."],
      ["Input/output: keyboard and LCD","Explain memory-mapped I/O, the 8-byte FIFO, video buffer and IN/OUT instructions.","Enter EITO2026, read each character with IN and display it on the 8×1 LCD."],
      ["ASM catalog and program editor","Explain the ISA, mnemonics, opcodes, assembler, loading and CRUD program management.","Create, edit, save, delete and run a program. Record this practical only after CRUD is implemented and tested."],
      ["Agile methods: Kanban and Gitflow","Explain the board, WIP limits, task flow, feature branches, commits and Pull Requests.","Show the real board, create or review a feature branch, make a commit and open/review a Pull Request."],
      ["Quantum computing: qubits, hardware and Qiskit","Explain qubits, superposition, entanglement, H/CNOT gates, measurement, transmons and cryogenics.","Run a Bell state in Python with H and CNOT, measure 1024 shots in AerSimulator and analyze the histogram."]
    ]
  }
};

const videoIds = [
  { theory: "QJ6HI-T7VDQ", practical: "-3yNhCjfCyk" }, // Tema 1: Von Neumann
  { theory: "uuVor2hrQQo", practical: "oXcYo6KwqAM" }, // Tema 2: Buses y Tri-State
  { theory: "nedHSpANRq8", practical: "8baHtwcqfqQ" }, // Tema 3: Caché
  { theory: "Gs10z8cZGrs", practical: "BEtoIgbmJp4" }, // Tema 4: Memoria RAM
  { theory: "lujq3QIZrl4", practical: "hy8e-tN83Vk" }, // Tema 5: Entrada y Salida
  { theory: "LTCWMVRywpQ", practical: "u4REEyuw3j8" }, // Tema 6: Catalogo ASM
  { theory: "zI6J3n99yJo", practical: "l7AGPiU0z9A" }, // Tema 7: Metologia
  { theory: "gi-ueOeUkcc", practical: "25sMAvd9lyM" }  // Tema 8: Programación Cuantica  // Tema 8: Programación Cuantica
  
const videoGrid = document.getElementById("video-grid");
function makeVideoSlot(kind, title, description, lang){
  const label = translations[lang][kind];
  const pending = translations[lang].pending;
  const frame = '<div class="video-frame" aria-label="'+pending+'"><span class="play-mark" aria-hidden="true">▶</span></div>';
  return '<div class="video-slot">'+frame+'<div class="video-meta"><span class="slot-label">'+label+'</span><h4>'+title+'</h4><p>'+description+'</p><span class="status-pending">'+pending+'</span></div></div>';
}
function renderVideos(lang){
  const data = translations[lang];
  videoGrid.innerHTML = data.pairs.map((pair,index)=>{
    const ids = videoIds[index];
    const theory = ids.theory ? '<div class="video-frame"><iframe loading="lazy" title="'+pair[0]+' - '+data.theory+'" src="https://www.youtube-nocookie.com/embed/'+ids.theory+'?cc_load_policy=1&hl='+lang+'" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div><div class="video-meta"><span class="slot-label">'+data.theory+'</span><h4>'+pair[1]+'</h4><span class="status-pending">'+data.captionCheck+'</span></div>' : makeVideoSlot("theory",pair[1],data.theoryDesc,lang);
    const practical = ids.practical ? '<div class="video-frame"><iframe loading="lazy" title="'+pair[0]+' - '+data.practical+'" src="https://www.youtube-nocookie.com/embed/'+ids.practical+'?cc_load_policy=1&hl='+lang+'" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div><div class="video-meta"><span class="slot-label">'+data.practical+'</span><h4>'+pair[2]+'</h4><span class="status-pending">'+data.captionCheck+'</span></div>' : makeVideoSlot("practical",pair[2],data.practiceDesc,lang);
    return '<article class="pair-card reveal visible"><div class="pair-head"><span class="pair-number">PAIR '+String(index+1).padStart(2,'0')+'</span><h3>'+pair[0]+'</h3></div><div class="pair-slots">'+theory+practical+'</div></article>';
  }).join("");
}
function setLanguage(lang){
  if(!translations[lang]) return;
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach(el=>{
    const key = el.dataset.i18n;
    if(translations[lang][key] !== undefined) el.innerHTML = translations[lang][key];
  });
  document.querySelectorAll(".lang-btn").forEach(btn=>{
    const active = btn.dataset.language === lang;
    btn.classList.toggle("active",active);
    btn.setAttribute("aria-pressed",String(active));
  });
  renderVideos(lang);
  try{localStorage.setItem("edb-language",lang);}catch(_error){}
}

document.querySelectorAll(".lang-btn").forEach(btn=>btn.addEventListener("click",()=>setLanguage(btn.dataset.language)));
const menuToggle = document.getElementById("menu-toggle");
const siteNav = document.getElementById("site-nav");
menuToggle.addEventListener("click",()=>{
  const expanded = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded",String(!expanded));
  siteNav.classList.toggle("open",!expanded);
});
siteNav.querySelectorAll("a").forEach(link=>link.addEventListener("click",()=>{
  siteNav.classList.remove("open");
  menuToggle.setAttribute("aria-expanded","false");
}));
document.getElementById("current-year").textContent = String(new Date().getFullYear());
if("IntersectionObserver" in window){
  const observer = new IntersectionObserver(entries=>entries.forEach(entry=>{
    if(entry.isIntersecting){entry.target.classList.add("visible");observer.unobserve(entry.target);}
  }),{threshold:.08});
  document.querySelectorAll(".reveal").forEach(el=>observer.observe(el));
}else{
  document.querySelectorAll(".reveal").forEach(el=>el.classList.add("visible"));
}
let initialLanguage = "es";
try{const saved = localStorage.getItem("edb-language");if(saved === "en" || saved === "es") initialLanguage = saved;}catch(_error){}
setLanguage(initialLanguage);
