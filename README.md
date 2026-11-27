# 🎵 openMusic

---

## 🚀 Como executar o projeto

```bash
# 1. Clone o repositório
git clone https://github.com/SEU-USUARIO/openMusic.git

# 2. Acesse a pasta do projeto
cd OpenMusicAPP

# 3. Instale as dependências
npm install

# 4. Execute o projeto
npm start
```

> Ajuste os comandos de acordo com as tecnologias que você usou.

## Deploy automático

O workflow `.github/workflows/deploy.yml` compila a aplicação em `OpenMusicAPP/`
e envia o conteúdo de `OpenMusicAPP/dist/` por SSH usando um runner self-hosted
Linux x64 (necessário para acessar IPs privados, como `192.168.x.x`) quando há push na branch
`main` (também pode ser iniciado manualmente pela aba **Actions**). Configure
estes secrets no repositório em **Settings → Secrets and variables → Actions**:

| Secret | Valor |
| --- | --- |
| `SERVER_HOST` | Host ou IP do servidor |
| `SERVER_USER` | Usuário SSH |
| `SERVER_PORT` | Porta SSH (opcional; padrão `22`) |
| `SERVER_SSH_KEY` | Chave privada SSH de deploy |
| `SERVER_KNOWN_HOSTS` | Linha de host key do servidor, obtida e conferida por um canal confiável |
| `SERVER_DIR` | Diretório servido pelo `runtime-git` |

O usuário remoto precisa poder gravar em `SERVER_DIR` e executar
`mkdir -p`. O deploy sincroniza os arquivos compilados com `rsync --delete`,
portanto arquivos extras nesse diretório serão removidos. A configuração assume
que o `runtime-git` serve diretamente esse diretório. Se ele espera um comando,
formato de pacote ou caminho diferente, adapte o passo **Deploy build over SSH**
ao contrato da instalação do servidor.

## Assistente musical local

O chat da home usa `qwen3:1.7b` para mensagens de texto e `lfm3-audio:latest`
para mensagens de voz. Instale os dois modelos no Ollama:

```bash
ollama serve
ollama pull qwen3:1.7b
ollama pull lfm3-audio:latest
```

O app usa `https://llm.openmusic.online` por padrão. Para alterar o endereço ou os
modelos, configure `VITE_OLLAMA_URL`, `VITE_OLLAMA_TEXT_MODEL` e
`VITE_OLLAMA_AUDIO_MODEL` no ambiente do Vite. A mensagem de voz é convertida
para WAV mono a 16 kHz e enviada ao endpoint de chat do
Ollama quando a gravação termina. O serviço precisa aceitar a API compatível com
OpenAI em `/v1/chat/completions`.

Configure o Ollama para permitir a origem `https://openmusic.online` em
`OLLAMA_ORIGINS` e reinicie o serviço. O proxy/Cloudflare também precisa permitir
o método `OPTIONS` em `/v1/chat/completions` e devolver
`Access-Control-Allow-Origin: https://openmusic.online` (além de permitir `POST`
e o cabeçalho `Content-Type`). Não abra o serviço para qualquer origem.

---

## 📁 Estrutura de pastas

```
openMusic/
├── src/            # Código-fonte
├── public/         # Arquivos públicos e imagens
├── docs/           # Documentação e screenshots
├── README.md
└── LICENSE
```
