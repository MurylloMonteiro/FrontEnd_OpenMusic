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
