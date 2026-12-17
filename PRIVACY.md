# Política de Privacidade — Manga Live Translator

**Última atualização:** Dezembro de 2026

O **Manga Live Translator** foi desenvolvido com foco em privacidade e funcionamento local. Esta política explica quais dados são acessados pela extensão e como eles são utilizados.

## 1. Coleta e Armazenamento de Dados
- **Chave da API e Preferências:** A sua chave da API do Google Gemini, o idioma selecionado e o estado da extensão (Ligado/Desligado) são armazenados **exclusivamente no seu navegador**, usando a API local `chrome.storage.local`.
- **Sem servidores próprios:** A extensão não possui servidores intermediários, não cria contas de usuário e não envia seus dados para o desenvolvedor ou para terceiros além da API configurada por você.
- **Histórico e Cookies:** A extensão não coleta histórico de navegação, cookies, senhas ou informações pessoais.

## 2. Processamento das Imagens
- Quando a extensão está **Ligada**, a imagem da página de mangá atualmente visível é convertida em memória (Base64) e enviada diretamente do seu navegador para a **API do Google Gemini** (`generativelanguage.googleapis.com`), utilizando a sua própria chave de API, apenas para detectar os balões de fala e retornar a tradução.
- O cache das páginas já traduzidas fica armazenado apenas **em memória temporária** durante a sessão atual e é descartado automaticamente ao fechar ou recarregar a aba.
- O uso da API do Google Gemini está sujeito à [Política de Privacidade do Google](https://policies.google.com/privacy) e aos [Termos da API do Gemini](https://ai.google.dev/gemini-api/terms).

## 3. Permissões Utilizadas
- **`storage`**: Necessária para salvar localmente a sua chave da API, o idioma escolhido e o botão Liga/Desliga.
- **`host_permissions` (`<all_urls>`)**: Necessária para que o usuário possa utilizar a tradução em qualquer site de leitura de mangá de sua preferência. A extensão inicia **desligada por padrão** e só processa imagens quando ativada manualmente pelo usuário.

## 4. Contato
Em caso de dúvidas sobre esta política de privacidade, entre em contato através da página de *Issues* do repositório oficial deste projeto no GitHub.