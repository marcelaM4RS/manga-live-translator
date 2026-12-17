const toggleEnabled = document.getElementById("toggleEnabled");
const statusText = document.getElementById("statusText");
const targetLangSelect = document.getElementById("targetLang");
const apiKeyInput = document.getElementById("apiKey");
const saveBtn = document.getElementById("saveBtn");
const msg = document.getElementById("msg");

// Carrega as configurações salvas ao abrir o popup
chrome.storage.local.get(["enabled", "apiKey", "targetLang"], (data) => {
  const isEnabled = Boolean(data.enabled);
  toggleEnabled.checked = isEnabled;
  atualizarTextoStatus(isEnabled);

  if (data.targetLang) {
    targetLangSelect.value = data.targetLang;
  }

  if (data.apiKey) {
    apiKeyInput.value = data.apiKey;
  }
});

// Liga ou desliga a extensão em tempo real
toggleEnabled.addEventListener("change", () => {
  const isEnabled = toggleEnabled.checked;
  atualizarTextoStatus(isEnabled);
  chrome.storage.local.set({ enabled: isEnabled });
});

// Salva o idioma escolhido imediatamente
targetLangSelect.addEventListener("change", () => {
  chrome.storage.local.set({ targetLang: targetLangSelect.value }, () => {
    mostrarMensagem("Idioma atualizado!", "#38bdf8");
  });
});

// Salva a chave da API
saveBtn.addEventListener("click", () => {
  const key = apiKeyInput.value.trim();
  chrome.storage.local.set({ apiKey: key }, () => {
    mostrarMensagem("Chave salva!", "#4ade80");
  });
});

function atualizarTextoStatus(isEnabled) {
  if (isEnabled) {
    statusText.textContent = "Ligado";
    statusText.className = "status-text status-on";
  } else {
    statusText.textContent = "Desligado";
    statusText.className = "status-text status-off";
  }
}

let msgTimer = null;
function mostrarMensagem(texto, cor) {
  clearTimeout(msgTimer);
  msg.textContent = texto;
  msg.style.color = cor;
  msgTimer = setTimeout(() => {
    msg.textContent = "";
  }, 2000);
}