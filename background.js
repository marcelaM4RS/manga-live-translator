chrome.runtime.onMessage.addListener((req, sender, sendResponse) => {
  if (req.action === "processarImagem") {
    processar(req.url)
      .then((res) => sendResponse(res))
      .catch((err) => {
        console.error("[MangaTradutor BG] Erro inesperado:", err);
        sendResponse({ ok: false, erro: "Erro ao processar a página." });
      });
    return true;
  }
});

async function processar(imageUrl) {
  const { apiKey, targetLang } = await chrome.storage.local.get(["apiKey", "targetLang"]);

  if (!apiKey || !apiKey.trim()) {
    return { ok: false, erro: "Chave da API não configurada." };
  }

  const idioma = targetLang || "português do Brasil";

  const imgResp = await fetch(imageUrl);
  if (!imgResp.ok) {
    return { ok: false, erro: "Não foi possível carregar a imagem." };
  }

  const blob = await imgResp.blob();
  const base64 = await blobParaBase64(blob);
  const mimeType = blob.type || "image/jpeg";

  const prompt = `Você é um tradutor de mangás. Encontre todos os balões de fala e caixas de texto nesta página.
Traduza cada um para ${idioma} de forma natural.
Não use aspas duplas (") dentro do texto traduzido (se precisar, use aspas simples ').
Retorne APENAS um array JSON válido neste formato exato:
[
  { "box_2d": [ymin, xmin, ymax, xmax], "texto": "tradução aqui" }
]
As coordenadas de box_2d devem estar na escala de 0 a 1000.`;

  const payload = JSON.stringify({
    contents: [{
      parts: [
        { text: prompt },
        { inlineData: { mimeType, data: base64 } }
      ]
    }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            box_2d: {
              type: "ARRAY",
              items: { type: "INTEGER" }
            },
            texto: {
              type: "STRING"
            }
          },
          required: ["box_2d", "texto"]
        }
      }
    }
  });

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey.trim()}`;

  for (let tentativa = 1; tentativa <= 3; tentativa++) {
    const apiResp = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload
    });

    let json = null;
    try {
      json = await apiResp.json();
    } catch (e) {
      json = null;
    }

    if (apiResp.ok) {
      const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) return { ok: true, blocos: [] };

      const blocos = extrairJsonSeguro(text);
      if (Array.isArray(blocos)) {
        return { ok: true, blocos };
      }

      if (tentativa < 3) {
        await esperar(1000);
        continue;
      }
      return { ok: false, erro: "Resposta inválida da IA." };
    }

    // Erros de chave inválida ou sem permissão
    if (apiResp.status === 400 || apiResp.status === 401 || apiResp.status === 403) {
      console.error("[MangaTradutor BG] Erro de chave/permissão:", apiResp.status, json);
      return { ok: false, erro: "Chave da API inválida ou sem permissão." };
    }

    // Limite de requisições (rate limit)
    if (apiResp.status === 429) {
      console.error("[MangaTradutor BG] Limite atingido (429):", json);
      if (tentativa < 2) {
        await esperar(3000);
        continue;
      }
      return { ok: false, erro: "Limite da API atingido. Aguarde." };
    }

    // Servidor ocupado
    if (apiResp.status === 503 && tentativa < 3) {
      await esperar(2000);
      continue;
    }

    console.error("[MangaTradutor BG] Erro na API do Gemini:", apiResp.status, json);
    return { ok: false, erro: `Erro na API (${apiResp.status}).` };
  }

  return { ok: false, erro: "Não foi possível traduzir agora." };
}

function esperar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extrairJsonSeguro(textoBruto) {
  try {
    return JSON.parse(textoBruto);
  } catch (e1) {
    try {
      let limpo = textoBruto
        .replace(/```json/gi, "")
        .replace(/```/g, "")
        .trim();

      const inicio = limpo.indexOf("[");
      const fim = limpo.lastIndexOf("]");
      if (inicio !== -1 && fim !== -1) {
        limpo = limpo.slice(inicio, fim + 1);
      }

      limpo = limpo.replace(/},\s*"box_2d"/g, '}, { "box_2d"');
      limpo = limpo.replace(/,\s*([}\]])/g, "$1");

      return JSON.parse(limpo);
    } catch (e2) {
      try {
        const regex = /"box_2d"\s*:\s*\[\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\]\s*,\s*"texto"\s*:\s*"((?:\\.|[^"\\])*)"/g;
        const recuperados = [];
        let match;
        while ((match = regex.exec(textoBruto)) !== null) {
          recuperados.push({
            box_2d: [
              parseInt(match[1], 10),
              parseInt(match[2], 10),
              parseInt(match[3], 10),
              parseInt(match[4], 10)
            ],
            texto: match[5].replace(/\\"/g, '"')
          });
        }
        if (recuperados.length > 0) return recuperados;
      } catch (e3) {
        // Ignora
      }

      console.error("[MangaTradutor BG] Falha ao limpar JSON:", e2);
      return null;
    }
  }
}

async function blobParaBase64(blob) {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}