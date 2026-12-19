let ativo = false;
let traducaoVisivel = true;
let monitoramentoIniciado = false;
let mutationObserver = null;

let ultimoSrc = "";
let imagemAtual = null;
let blocosAtuais = [];
let overlayContainer = null;
let indicadorStatus = null;

// Cache em memória (url -> array de balões traduzidos)
const cachePaginas = new Map();
const MAX_CACHE = 40;

// Controle de prefetch em segundo plano
const prefetchesEmAndamento = new Set();
let prefetchTimer = null;
let geracaoSessao = 0;

// Carrega o estado inicial
chrome.storage.local.get(["enabled"], (data) => {
  ativo = Boolean(data.enabled);
  if (ativo) {
    iniciarMonitoramento();
  }
});

// Escuta mudanças em tempo real (Liga/Desliga e troca de idioma)
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "local") return;

  if (changes.targetLang) {
    geracaoSessao++;
    cachePaginas.clear();
    prefetchesEmAndamento.clear();
    clearTimeout(prefetchTimer);
    if (ativo) {
      ultimoSrc = "";
      verificarPaginaAtual();
    }
  }

  if (changes.enabled) {
    ativo = Boolean(changes.enabled.newValue);
    if (ativo) {
      traducaoVisivel = true;
      iniciarMonitoramento();
      ultimoSrc = "";
      verificarPaginaAtual();
    } else {
      geracaoSessao++;
      prefetchesEmAndamento.clear();
      clearTimeout(prefetchTimer);
      pararMonitoramento();
      limparTraducao();
      esconderIndicador(0);
      ultimoSrc = "";
    }
  }
});

// Atalho na tecla T para mostrar/ocultar traduções rapidamente
document.addEventListener("keydown", (e) => {
  if (!ativo) return;

  const tag = e.target?.tagName?.toLowerCase();
  if (tag === "input" || tag === "textarea" || e.target?.isContentEditable) return;
  if (e.ctrlKey || e.altKey || e.metaKey) return;

  if (e.key.toLowerCase() === "t") {
    traducaoVisivel = !traducaoVisivel;
    if (overlayContainer) {
      overlayContainer.style.display = traducaoVisivel ? "block" : "none";
    }
    mostrarIndicador(
      traducaoVisivel ? "Tradução visível" : "Tradução oculta",
      traducaoVisivel ? "#38bdf8" : "#94a3b8"
    );
    esconderIndicador(1200);
  }
});

function iniciarMonitoramento() {
  if (monitoramentoIniciado) return;
  monitoramentoIniciado = true;

  verificarPaginaAtual();

  mutationObserver = new MutationObserver(() => {
    if (!ativo) return;
    verificarPaginaAtual();
  });

  mutationObserver.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["src", "srcset"]
  });

  window.addEventListener("resize", agendarReposicionamento);
  window.addEventListener("scroll", agendarReposicionamento, { passive: true });
}

function pararMonitoramento() {
  if (!monitoramentoIniciado) return;
  monitoramentoIniciado = false;

  if (mutationObserver) {
    mutationObserver.disconnect();
    mutationObserver = null;
  }

  window.removeEventListener("resize", agendarReposicionamento);
  window.removeEventListener("scroll", agendarReposicionamento);
}

let resizeScrollTimer = null;
function agendarReposicionamento() {
  clearTimeout(resizeScrollTimer);
  resizeScrollTimer = setTimeout(() => {
    if (ativo && traducaoVisivel) reposicionarTudo();
  }, 60);
}

function obterOuCriarOverlay() {
  if (!overlayContainer || !document.body.contains(overlayContainer)) {
    overlayContainer = document.createElement("div");
    overlayContainer.id = "manga-tradutor-overlay";
    Object.assign(overlayContainer.style, {
      position: "fixed",
      top: "0",
      left: "0",
      width: "100vw",
      height: "100vh",
      pointerEvents: "none",
      zIndex: "2147483647",
      overflow: "hidden",
      display: traducaoVisivel ? "block" : "none"
    });
    document.body.appendChild(overlayContainer);
  }
  return overlayContainer;
}

function mostrarIndicador(texto = "Traduzindo...", corBolinha = "#38bdf8") {
  if (!ativo) return;

  if (!indicadorStatus || !document.body.contains(indicadorStatus)) {
    if (!document.getElementById("manga-tradutor-estilos")) {
      const style = document.createElement("style");
      style.id = "manga-tradutor-estilos";
      style.textContent = `
        @keyframes mt-pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.4; transform: scale(0.8); }
        }
      `;
      document.head.appendChild(style);
    }

    indicadorStatus = document.createElement("div");
    indicadorStatus.id = "manga-tradutor-indicador";
    Object.assign(indicadorStatus.style, {
      position: "fixed",
      bottom: "20px",
      right: "20px",
      backgroundColor: "rgba(15, 23, 42, 0.92)",
      color: "#f8fafc",
      fontFamily: "system-ui, -apple-system, sans-serif",
      fontSize: "13px",
      fontWeight: "600",
      padding: "8px 14px",
      borderRadius: "999px",
      boxShadow: "0 4px 12px rgba(0, 0, 0, 0.35)",
      display: "flex",
      alignItems: "center",
      gap: "8px",
      zIndex: "2147483647",
      pointerEvents: "none",
      transition: "opacity 0.25s ease"
    });

    const bolinha = document.createElement("span");
    bolinha.className = "mt-bolinha";
    Object.assign(bolinha.style, {
      width: "8px",
      height: "8px",
      borderRadius: "50%",
      display: "inline-block",
      animation: "mt-pulse 1.2s infinite ease-in-out"
    });

    const label = document.createElement("span");
    label.className = "mt-label";

    indicadorStatus.appendChild(bolinha);
    indicadorStatus.appendChild(label);
    document.body.appendChild(indicadorStatus);
  }

  indicadorStatus.querySelector(".mt-bolinha").style.backgroundColor = corBolinha;
  indicadorStatus.querySelector(".mt-label").textContent = texto;
  indicadorStatus.style.opacity = "1";
  indicadorStatus.style.display = "flex";
}

let indicadorTimer = null;
function esconderIndicador(delay = 0) {
  if (!indicadorStatus) return;
  clearTimeout(indicadorTimer);

  if (delay > 0) {
    indicadorTimer = setTimeout(() => {
      if (indicadorStatus) indicadorStatus.style.opacity = "0";
      setTimeout(() => {
        if (indicadorStatus && indicadorStatus.style.opacity === "0") {
          indicadorStatus.style.display = "none";
        }
      }, 250);
    }, delay);
  } else {
    indicadorStatus.style.display = "none";
    indicadorStatus.style.opacity = "0";
  }
}

function limparTraducao() {
  blocosAtuais = [];
  if (overlayContainer) {
    overlayContainer.innerHTML = "";
  }
}

function salvarNoCache(url, blocos) {
  if (cachePaginas.size >= MAX_CACHE) {
    const primeiraChave = cachePaginas.keys().next().value;
    cachePaginas.delete(primeiraChave);
  }
  cachePaginas.set(url, blocos);
}

function listarPaginasCandidatas() {
  const imagens = Array.from(document.querySelectorAll("img"));

  const candidatas = imagens.filter((img) => {
    if (img.naturalWidth < 400 || img.naturalHeight < 500) return false;
    const rect = img.getBoundingClientRect();
    return rect.width >= 200 && rect.height >= 200;
  });

  return candidatas.sort((a, b) => {
    const ra = a.getBoundingClientRect();
    const rb = b.getBoundingClientRect();
    return rb.width * rb.height - ra.width * ra.height;
  });
}

function encontrarPaginaVisivel() {
  const candidatas = listarPaginasCandidatas();
  return candidatas.length ? candidatas[0] : null;
}

function agendarPrefetchProximaPagina(paginaAtualSrc) {
  clearTimeout(prefetchTimer);
  if (!ativo) return;

  const sessaoAtual = geracaoSessao;
  prefetchTimer = setTimeout(() => {
    if (!ativo || sessaoAtual !== geracaoSessao) return;

    const candidatas = listarPaginasCandidatas();
    const proximaImg = candidatas.find((img) => {
      const src = img.currentSrc || img.src;
      if (!src || src === paginaAtualSrc) return false;
      if (cachePaginas.has(src) || prefetchesEmAndamento.has(src)) return false;
      return img.complete && img.naturalWidth > 0;
    });

    if (!proximaImg) return;

    const proximaSrc = proximaImg.currentSrc || proximaImg.src;
    prefetchesEmAndamento.add(proximaSrc);

    chrome.runtime.sendMessage(
      { action: "processarImagem", url: proximaSrc },
      (resposta) => {
        prefetchesEmAndamento.delete(proximaSrc);
        if (!ativo || sessaoAtual !== geracaoSessao) return;
        if (chrome.runtime.lastError || !resposta || resposta.ok === false) return;

        const blocos = Array.isArray(resposta.blocos) ? resposta.blocos : [];
        salvarNoCache(proximaSrc, blocos);
      }
    );
  }, 800);
}

function verificarPaginaAtual() {
  if (!ativo) return;

  const paginaAtual = encontrarPaginaVisivel();
  if (!paginaAtual) return;

  if (!paginaAtual.complete || paginaAtual.naturalWidth === 0) {
    if (paginaAtual.dataset.mtAguardandoLoad) return;
    paginaAtual.dataset.mtAguardandoLoad = "true";
    paginaAtual.addEventListener(
      "load",
      () => {
        paginaAtual.dataset.mtAguardandoLoad = "";
        verificarPaginaAtual();
      },
      { once: true }
    );
    return;
  }

  const currentSrc = paginaAtual.currentSrc || paginaAtual.src;
  if (!currentSrc || currentSrc === ultimoSrc) return;

  ultimoSrc = currentSrc;
  imagemAtual = paginaAtual;
  traduzirPagina(paginaAtual, currentSrc);
}

function traduzirPagina(img, currentSrc) {
  if (!ativo) return;
  limparTraducao();

  if (cachePaginas.has(currentSrc)) {
    const blocosCache = cachePaginas.get(currentSrc);
    if (blocosCache.length > 0) {
      imagemAtual = img;
      blocosAtuais = blocosCache;
      desenharTraducao();
    }
    agendarPrefetchProximaPagina(currentSrc);
    return;
  }

  mostrarIndicador("Traduzindo...", "#38bdf8");
  const sessaoAtual = geracaoSessao;

  chrome.runtime.sendMessage(
    { action: "processarImagem", url: currentSrc },
    (resposta) => {
      if (!ativo || sessaoAtual !== geracaoSessao) {
        esconderIndicador(0);
        return;
      }

      if (chrome.runtime.lastError) {
        console.error("[MangaTradutor] Erro de comunicação:", chrome.runtime.lastError.message);
        ultimoSrc = "";
        mostrarIndicador("Erro de comunicação", "#f87171");
        esconderIndicador(3000);
        return;
      }

      if (!resposta || resposta.ok === false) {
        ultimoSrc = "";
        mostrarIndicador(resposta?.erro || "Erro ao traduzir", "#f87171");
        esconderIndicador(3500);
        return;
      }

      const blocos = Array.isArray(resposta.blocos) ? resposta.blocos : [];
      salvarNoCache(currentSrc, blocos);

      if (!blocos.length) {
        esconderIndicador(0);
        agendarPrefetchProximaPagina(currentSrc);
        return;
      }

      const alvo = document.body.contains(img) ? img : encontrarPaginaVisivel();
      if (!alvo) {
        esconderIndicador(0);
        return;
      }

      if (currentSrc === ultimoSrc) {
        imagemAtual = alvo;
        blocosAtuais = blocos;
        desenharTraducao();
        esconderIndicador(0);
        agendarPrefetchProximaPagina(currentSrc);
      }
    }
  );
}

function filtrarBlocos(blocos) {
  return blocos
    .filter((b) => {
      if (!b?.box_2d || !Array.isArray(b.box_2d) || b.box_2d.length !== 4) return false;
      const texto = String(b.texto || "").trim();
      if (!texto) return false;
      const [ymin, xmin, ymax, xmax] = b.box_2d;
      return (xmax - xmin) >= 35 && (ymax - ymin) >= 25;
    })
    .filter((b, i, arr) => {
      // Remove caixas quase idênticas/sobrepostas dentro do mesmo balão
      const [y1, x1, y2, x2] = b.box_2d;
      return !arr.some((outro, j) => {
        if (j === i) return false;
        const [oy1, ox1, oy2, ox2] = outro.box_2d;
        const contido = x1 >= ox1 - 15 && y1 >= oy1 - 15 && x2 <= ox2 + 15 && y2 <= oy2 + 15;
        if (!contido) return false;
        const areaA = (x2 - x1) * (y2 - y1);
        const areaB = (ox2 - ox1) * (oy2 - oy1);
        return areaA < areaB || (areaA === areaB && j < i);
      });
    });
}

function desenharTraducao() {
  if (!ativo) return;

  const container = obterOuCriarOverlay();
  container.innerHTML = "";
  container.style.display = traducaoVisivel ? "block" : "none";

  if (!imagemAtual || !blocosAtuais.length) return;

  const blocosLimpos = filtrarBlocos(blocosAtuais);

  blocosLimpos.forEach(({ box_2d, texto }) => {
    const balao = document.createElement("div");
    balao.className = "manga-tradutor-balao";
    balao.textContent = texto;
    balao.dataset.box = JSON.stringify(box_2d);

    Object.assign(balao.style, {
      position: "fixed",
      backgroundColor: "rgba(255, 255, 255, 0.99)",
      color: "#000",
      fontFamily: "'Comic Sans MS', 'Arial', sans-serif",
      fontWeight: "bold",
      lineHeight: "1.12",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      textAlign: "center",
      padding: "4px",
      boxSizing: "border-box",
      borderRadius: "8px",
      border: "1px solid rgba(15, 23, 42, 0.18)",
      boxShadow: "0 1px 4px rgba(0, 0, 0, 0.12)",
      overflow: "hidden",
      wordBreak: "break-word",
      pointerEvents: "none"
    });

    container.appendChild(balao);
    posicionarBalao(balao, imagemAtual, box_2d);
    ajustarFonteParaCaber(balao);
  });
}

function posicionarBalao(balao, img, box_2d) {
  const [ymin, xmin, ymax, xmax] = box_2d;
  const rect = img.getBoundingClientRect();

  if (rect.width === 0 || rect.height === 0) {
    balao.style.display = "none";
    return;
  }

  balao.style.display = "flex";
  const left = rect.left + (xmin / 1000) * rect.width;
  const top = rect.top + (ymin / 1000) * rect.height;
  const width = Math.max(20, ((xmax - xmin) / 1000) * rect.width);
  const height = Math.max(16, ((ymax - ymin) / 1000) * rect.height);

  balao.style.left = `${left}px`;
  balao.style.top = `${top}px`;
  balao.style.width = `${width}px`;
  balao.style.height = `${height}px`;
}

function reposicionarTudo() {
  if (!imagemAtual || !overlayContainer) return;
  overlayContainer.querySelectorAll(".manga-tradutor-balao").forEach((balao) => {
    const box = JSON.parse(balao.dataset.box || "[]");
    if (box.length === 4) {
      posicionarBalao(balao, imagemAtual, box);
      ajustarFonteParaCaber(balao);
    }
  });
}

function ajustarFonteParaCaber(elemento) {
  let fontSize = Math.min(24, Math.max(11, Math.floor(elemento.clientHeight * 0.28)));
  const minFontSize = 7;

  elemento.style.fontSize = `${fontSize}px`;

  while (
    (elemento.scrollHeight > elemento.clientHeight || elemento.scrollWidth > elemento.clientWidth) &&
    fontSize > minFontSize
  ) {
    fontSize -= 0.5;
    elemento.style.fontSize = `${fontSize}px`;
  }
}