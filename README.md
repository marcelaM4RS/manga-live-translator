# Manga Live Translator

Extensão de navegador (Manifest V3) para **Microsoft Edge** e **Google Chrome** que traduz páginas de mangá automaticamente ao vivo usando a API do **Google Gemini**, sobrepondo os textos traduzidos diretamente sobre os balões de fala — sem precisar baixar imagens nem quebrar o layout do site.

---

## ✨ Funcionalidades

- **Tradução ao vivo:** Detecta a página atual do mangá e traduz automaticamente conforme você avança (modo página por página), mesmo em sites que trocam de imagem sem recarregar a aba (`MutationObserver`).
- **Múltiplos idiomas:** Escolha o idioma de destino diretamente no popup (Português do Brasil, Inglês, Espanhol, Francês e Italiano).
- **Overlay transparente:** Desenha os balões traduzidos em uma camada fixa sobre a imagem, preservando o layout original do site.
- **Ajuste automático de fonte:** Redimensiona o texto dinamicamente para que as falas caibam dentro de cada balão sem cortes.
- **Acompanha zoom e redimensionamento:** Reposiciona e recalcula a fonte automaticamente ao dar zoom, rolar ou redimensionar a janela.
- **Cache em memória:** Páginas já traduzidas na sessão não gastam cota da API novamente se você voltar para a página anterior.
- **Controle em tempo real:** Botão **Ligado / Desligado** no popup que ativa ou oculta as traduções na hora, sem precisar apertar F5.
- **Atalho rápido:** Pressione a tecla **`T`** na página do mangá para ocultar ou mostrar rapidamente os balões traduzidos.
- **Indicador visual:** Exibe avisos discretos no canto inferior direito enquanto traduz ou caso ocorra algum erro (ex.: chave inválida ou limite atingido).

---

## 📁 Estrutura de Arquivos

```text
manga-translator/
├── manifest.json   # Configuração da extensão (Manifest V3)
├── background.js   # Service Worker que baixa a imagem e consulta a API do Gemini
├── content.js      # Script que detecta a página, gerencia o cache e desenha os balões
├── popup.html      # Interface do popup (Liga/Desliga, idioma e chave da API)
├── popup.js        # Lógica do popup e salvamento das configurações locais
├── icon.png        # Ícone da extensão
├── PRIVACY.md      # Política de privacidade
└── README.md       # Este arquivo