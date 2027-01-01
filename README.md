# Bot de Comunidade para Discord

Bot em português com comandos slash, moderação, verificação por cargo, tickets privados, sorteios persistentes, boas-vindas, autorole, logs e filtros anti-spam. Painéis e respostas interativas usam **Discord Components V2** (`IsComponentsV2` + `ContainerBuilder`), não embeds legados.

## Requisitos

- Node.js 22.12 ou superior.
- Aplicação/bot criado no [Discord Developer Portal](https://discord.com/developers/applications).
- SQLite local (o pacote `better-sqlite3` mantém os dados em `data/community.sqlite`).

## Instalação rápida

```bash
npm install
cp .env.example .env
```

Abra `.env` e defina `DISCORD_TOKEN` e `DISCORD_CLIENT_ID`. Opcionalmente, adicione `DISCORD_GUILD_ID` durante o desenvolvimento: comandos de servidor são publicados quase imediatamente. Sem esse valor, os comandos são publicados globalmente e o Discord pode levar um tempo para propagá-los.

No Developer Portal:

1. Em **Bot**, copie o token e habilite os intents privilegiados **Server Members Intent** e **Message Content Intent**. Eles são usados para boas-vindas/autorole e anti-spam/logs de mensagens.
2. Em **OAuth2 > URL Generator**, selecione `bot` e `applications.commands`.
3. Conceda, conforme os recursos que pretende usar: View Channels, Send Messages, Read Message History, Manage Roles, Manage Channels, Manage Messages, Moderate Members, Kick Members, Ban Members e Attach Files. Conceda só o necessário e mantenha o cargo do bot acima dos cargos que ele precisa atribuir/moderar.
4. Convide o bot ao servidor e execute `npm start`.

O processo publica os comandos slash ao conectar. Durante o desenvolvimento, use `npm run dev`. `npm run deploy` também publica os comandos manualmente.

## Configuração no Discord

Como administrador, use `/configurar` com as opções desejadas. Opções omitidas preservam o valor atual:

- `verificado`: cargo atribuído pelo botão do painel de verificação.
- `autorole`: cargo opcional para novos membros.
- `moderador`: cargo reconhecido pelo bot para comandos de moderação e tickets.
- `categoria_tickets`: categoria em que os canais privados serão criados.
- `logs`: canal para logs, automod e transcrições dos tickets.
- `boas_vindas`: canal de boas-vindas.
- `automod`: liga/desliga a proteção anti-spam básica.

Depois, publique painéis com `/painel_verificacao` e `/painel_tickets`. Ambos podem receber `canal`; sem essa opção, usam o canal atual.

## Recursos e comandos

- **Moderação:** `/banir`, `/expulsar`, `/timeout`, `/aviso`, `/avisos`, `/limpar`, `/travar`, `/destravar`. O bot verifica permissões do usuário, permissões próprias e hierarquia de cargos. `/timeout minutos:0` remove o timeout.
- **Verificação:** painel com botão persistente; atribui o cargo configurado e verifica a hierarquia do bot.
- **Tickets:** painel cria canais privados, limita a um ticket aberto por autor, permite encerramento pelo autor/equipe e envia transcrição `.txt` ao canal de logs. A transcrição captura até as 100 mensagens mais recentes; anexos entram como links.
- **Sorteios:** `/sorteio premio duracao_segundos vencedores canal` e `/sortear_encerrar mensagem_id`. Botão de entrada permite entrar/sair. Participantes e prazos sobrevivem a reinícios; ao finalizar, são considerados somente membros que ainda estão no servidor.
- **Comunidade:** `/perfil`, `/servidor`, `/avatar`, boas-vindas, autorole e logs de mensagens apagadas/editadas e entradas/saídas.
- **Diversão:** `/bola8`, `/moeda`, `/dado`, `/ship`.
- **Ajuda e diagnóstico:** `/ajuda`, `/ping`.
- **Automod:** detecta rajadas de mensagens, menções em massa e links de convite. Apaga a mensagem, registra aviso; rajadas também geram timeout de 1 minuto quando possível.

## Rodar com Docker

```bash
cp .env.example .env
# preencha .env
mkdir -p data
docker build -t discord-community-bot .
docker run -d --name community-bot --restart unless-stopped \
  --env-file .env -v "$PWD/data:/app/data" discord-community-bot
```

Use volume persistente para preservar o banco. Nunca coloque o token no código, no Git ou em imagens públicas. Se o token vazar, redefina-o no Developer Portal.

## Personalização e limites

- SQLite é adequado para um bot de pequeno/médio porte em uma única instância; não execute múltiplas réplicas escrevendo no mesmo arquivo.
- O automod é intencionalmente básico e não substitui AutoMod nativo do Discord, revisão humana ou configuração anti-abuso mais elaborada.
- Logs de edição/apagamento dependem dos intents e só conseguem registrar o conteúdo que o Discord disponibiliza ao bot.
- Configure logs e testes em um servidor de desenvolvimento antes de instalar em uma comunidade grande.
