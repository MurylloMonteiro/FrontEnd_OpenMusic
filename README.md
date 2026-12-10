# OpenMusic

Aplicação web de descoberta e reprodução de músicas e rádios. O OpenMusic reúne busca de faixas, playlists, biblioteca pessoal, reprodução contínua, estações de rádio ao vivo e um assistente musical com suporte a texto e voz.

## Funcionalidades

- Descobrir faixas populares e podcasts e pesquisar músicas, artistas e álbuns.
- Reproduzir faixas com fila e controles de player; guardar favoritos e histórico recente neste navegador.
- Explorar rádios populares e estações brasileiras, pesquisar estações e ouvir transmissões ao vivo.
- Criar conta e entrar para acessar biblioteca, playlists sincronizadas com a API, perfil e gerenciamento.
- Conversar com o assistente musical por texto ou voz na página inicial.
- Alternar entre tema escuro e claro.

## Tecnologias

- React 19, TypeScript 6 e Vite 8.
- Tailwind CSS 4 e Lucide React.
- React Router com `HashRouter`.
- API OpenMusic para autenticação, catálogo, reprodução, playlists e rádios.
- Ollama compatível com a API para o assistente musical.

## Requisitos

- Node.js 22 ou mais recente e npm.
- Acesso à API OpenMusic (`https://api.openmusic.online` por padrão) para os recursos remotos.
- Para o assistente, acesso a um endpoint Ollama que aceite `https://llm.openmusic.online/v1/chat/completions`.

## Executar localmente

O frontend fica na pasta `OpenMusicAPP/`:

```bash
cd OpenMusicAPP
npm ci
npm run dev
```

O Vite informa no terminal o endereço local. O servidor de desenvolvimento escuta em `0.0.0.0`, permitindo acesso por outros dispositivos na rede local.

Para gerar e servir uma compilação local:

```bash
npm run build
npm run preview
```

Também estão disponíveis `npm run lint` (Oxlint) e `npm run build` (verificação TypeScript e compilação Vite).

## Configuração

Crie `OpenMusicAPP/.env.local` se precisar substituir os serviços padrão. As variáveis `VITE_*` são incorporadas ao frontend durante a compilação e não devem conter segredos.

| Variável | Padrão | Descrição |
| --- | --- | --- |
| `VITE_OPENMUSIC_API_URL` | `https://api.openmusic.online` | URL base da API OpenMusic. |
| `VITE_OLLAMA_URL` | `https://llm.openmusic.online` | URL base do Ollama; o app acrescenta `/v1/chat/completions`. |
| `VITE_OLLAMA_TEXT_MODEL` | `qwen3:1.7b` | Modelo usado para mensagens de texto. |
| `VITE_OLLAMA_AUDIO_MODEL` | `lfm3-audio:latest` | Modelo usado quando a mensagem inclui áudio. |

Exemplo:

```dotenv
VITE_OPENMUSIC_API_URL=https://api.openmusic.online
VITE_OLLAMA_URL=https://llm.openmusic.online
VITE_OLLAMA_TEXT_MODEL=qwen3:1.7b
VITE_OLLAMA_AUDIO_MODEL=lfm3-audio:latest
```

Para servir o assistente com Ollama local, inicie o serviço e baixe os modelos configurados:

```bash
ollama serve
ollama pull qwen3:1.7b
ollama pull lfm3-audio:latest
```

O host do Ollama precisa aceitar chamadas do domínio do frontend via CORS. A configuração de produção descrita pelo projeto usa a origem `https://openmusic.online`; permita essa origem e os métodos `OPTIONS` e `POST`, além do cabeçalho `Content-Type`, no Ollama e em qualquer proxy intermediário. Para desenvolvimento, ajuste a origem permitida de acordo com o endereço local utilizado. Não exponha o serviço a origens irrestritas.

## Páginas

| Caminho | Conteúdo |
| --- | --- |
| `/home` | Descoberta, histórico e assistente musical. |
| `/search` | Busca de músicas e adição a playlists. |
| `/radio` | Busca e exploração de estações de rádio. |
| `/player` e `/radio/player` | Players de música e rádio. |
| `/login` e `/register` | Entrada e criação de conta. |
| `/library`, `/playlist/:id`, `/profile`, `/account`, `/manage` | Áreas que exigem sessão. |
| `/settings` | Preferências de tema. |

O roteamento usa `HashRouter`; URLs públicas incluem `/#/home`, `/#/search` e assim por diante. A sessão é mantida pelo token da API no armazenamento local do navegador. Favoritos, playlists em cache, histórico e tema também usam armazenamento do navegador; a fila e o estado atual de reprodução são mantidos na sessão da aba.

## Estrutura do projeto

```text
OpenMusicAPP/
├── public/                  # Ícones e arquivos públicos
├── src/
│   ├── features/components/ # Navegação, layouts, cards e players
│   ├── features/music/      # Reprodução, armazenamento e assistente
│   ├── lib/                 # Cliente da API e autenticação
│   ├── pages/               # Telas da aplicação
│   ├── App.tsx              # Rotas e tema
│   └── main.tsx             # Inicialização do React
├── package.json
└── vite.config.ts
```

## Deploy

O APK Android disponível na página **Baixar** é servido em `OpenMusicAPP/public/downloads/openmusic.apk` e publicado junto com o frontend em `/downloads/openmusic.apk`. Para atualizar o download, gere uma versão Android e substitua esse arquivo. O APK atual é de depuração; para distribuição pública, gere e assine uma versão de release.

O workflow `.github/workflows/deploy.yml` compila a aplicação quando há push na branch `main` ou quando iniciado manualmente em **Actions**. Ele usa um runner self-hosted `Linux`/`X64`, Node.js 22 e publica `OpenMusicAPP/dist/` via SSH e `rsync`.

O usuário remoto precisa criar e gravar em `SERVER_DIR`. O comando `rsync --delete` remove arquivos que já existam no diretório de destino e não façam parte da nova compilação. Sirva o conteúdo desse diretório como site estático e configure o domínio/proxy para encaminhar as chamadas de API e do Ollama corretamente.

