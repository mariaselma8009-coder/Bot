import {
  ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle, ChannelType,
  MessageFlags, PermissionFlagsBits, UserFlags,
} from 'discord.js';
import { db, getSettings, updateSettings } from './db.js';
import { container, v2Message, v2Reply } from './ui.js';

const colors = { info: 0x5865F2, success: 0x57F287, warning: 0xFEE75C, danger: 0xED4245 };
const noMentions = { parse: [], users: [], roles: [], repliedUser: false };
const defaultReason = 'Não informado';
const safe = (text, limit = 300) => String(text ?? '').replace(/@/g, '@\u200b').slice(0, limit);
const verifyRow = () => new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('verify:accept').setLabel('Verificar').setStyle(ButtonStyle.Success));
const ticketRow = () => new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ticket:open').setLabel('Abrir ticket').setStyle(ButtonStyle.Primary).setEmoji('🎫'));
const giveawayRow = (messageId, disabled = false) => new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(`giveaway:join:${messageId}`).setLabel('Participar').setStyle(ButtonStyle.Success).setEmoji('🎉').setDisabled(disabled));
const closeRow = () => new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ticket:close').setLabel('Fechar ticket').setStyle(ButtonStyle.Danger));

export async function sendLog(guild, title, detail, accent = colors.info) {
  try {
    const id = getSettings(guild.id).log_channel_id;
    const channel = id && await guild.channels.fetch(id).catch(() => null);
    if (channel?.isTextBased()) await channel.send(v2Message([`## ${safe(title, 180)}`, safe(detail, 1800)], [], accent));
  } catch (error) { console.error('Falha ao enviar log:', error.message); }
}

function hasModAccess(interaction, permission) {
  const member = interaction.member;
  const roleId = getSettings(interaction.guildId).moderator_role_id;
  return interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)
    || interaction.memberPermissions?.has(permission)
    || Boolean(roleId && member?.roles?.cache?.has(roleId));
}
function requireGuild(interaction) {
  if (interaction.guild) return true;
  void v2Reply(interaction, ['## Só funciona em servidores', 'Este comando precisa ser usado dentro de um servidor do Discord.']);
  return false;
}
async function deny(interaction, detail = 'Você não tem permissão para usar este comando.') {
  await v2Reply(interaction, ['## Acesso negado', detail]);
}
function isAdmin(interaction) {
  return interaction.memberPermissions?.has(PermissionFlagsBits.Administrator) || interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild);
}
function isConfiguredMod(interaction) {
  const roleId = getSettings(interaction.guildId).moderator_role_id;
  return interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)
    || interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)
    || Boolean(roleId && interaction.member?.roles?.cache?.has(roleId));
}

export async function handleCommand(interaction, client) {
  if (!interaction.isChatInputCommand()) return;
  if (!requireGuild(interaction)) return;
  const { guild, user } = interaction;
  const settings = getSettings(guild.id);
  const name = interaction.commandName;
  try {
    switch (name) {
      case 'ajuda': {
        const rows = [
          '### Administração e comunidade', '`/configurar` `/painel_verificacao` `/painel_tickets` `/sorteio` `/sortear_encerrar`',
          '### Moderação', '`/banir` `/expulsar` `/timeout` `/aviso` `/avisos` `/limpar` `/travar` `/destravar`',
          '### Informações e diversão', '`/perfil` `/servidor` `/avatar` `/bola8` `/moeda` `/dado` `/ship` `/ping`',
          'Use `/configurar` para definir cargos, categoria de tickets e canais de log/boas-vindas. Comandos administrativos validam permissões no servidor.'
        ];
        return v2Reply(interaction, ['# Central do bot', ...rows]);
      }
      case 'ping': return v2Reply(interaction, [`## Pong!`, `Latência do gateway: **${client.ws.ping} ms** · API: **${Math.max(0, Date.now() - interaction.createdTimestamp)} ms**`]);
      case 'configurar': {
        if (!isAdmin(interaction)) return deny(interaction, 'É necessário ter **Gerenciar servidor**.');
        const fields = {
          verified_role_id: interaction.options.getRole('verificado')?.id,
          autorole_id: interaction.options.getRole('autorole')?.id,
          moderator_role_id: interaction.options.getRole('moderador')?.id,
          ticket_category_id: interaction.options.getChannel('categoria_tickets')?.id,
          log_channel_id: interaction.options.getChannel('logs')?.id,
          welcome_channel_id: interaction.options.getChannel('boas_vindas')?.id,
        };
        const automod = interaction.options.getBoolean('automod');
        if (automod !== null) fields.automod_enabled = automod ? 1 : 0;
        const updated = updateSettings(guild.id, fields);
        const show = (label, id) => `• ${label}: ${id ? `<#${id}>` : 'não definido'}`;
        return v2Reply(interaction, ['## Configuração salva',
          `• Cargo de verificado: ${updated.verified_role_id ? `<@&${updated.verified_role_id}>` : 'não definido'}`,
          `• Autorole: ${updated.autorole_id ? `<@&${updated.autorole_id}>` : 'não definido'}`,
          `• Cargo moderador: ${updated.moderator_role_id ? `<@&${updated.moderator_role_id}>` : 'não definido'}`,
          show('Categoria de tickets', updated.ticket_category_id), show('Canal de logs', updated.log_channel_id), show('Boas-vindas', updated.welcome_channel_id),
          `• Anti-spam: ${updated.automod_enabled ? 'ativado' : 'desativado'}`,
          'Dica: opções omitidas mantêm a configuração anterior.']);
      }
      case 'painel_verificacao': {
        if (!isAdmin(interaction)) return deny(interaction, 'É necessário ter **Gerenciar servidor**.');
        if (!settings.verified_role_id) return v2Reply(interaction, ['## Falta configurar o cargo', 'Use `/configurar verificado:@Cargo` antes de publicar este painel.']);
        const channel = interaction.options.getChannel('canal') || interaction.channel;
        await channel.send(v2Message(['# Verificação da comunidade', 'Clique no botão abaixo para confirmar que leu as regras e receber acesso ao servidor.'], [verifyRow()], colors.info));
        return v2Reply(interaction, [`Painel de verificação publicado em ${channel}.`]);
      }
      case 'painel_tickets': {
        if (!isAdmin(interaction)) return deny(interaction, 'É necessário ter **Gerenciar servidor**.');
        const channel = interaction.options.getChannel('canal') || interaction.channel;
        await channel.send(v2Message(['# Central de atendimento', 'Precisa de ajuda da equipe? Clique abaixo para abrir um canal privado. Evite enviar informações sensíveis que não sejam necessárias.'], [ticketRow()], colors.info));
        return v2Reply(interaction, [`Painel de tickets publicado em ${channel}.`]);
      }
      case 'sorteio': {
        if (!isAdmin(interaction)) return deny(interaction, 'É necessário ter **Gerenciar servidor**.');
        const prize = interaction.options.getString('premio', true).trim();
        const seconds = interaction.options.getInteger('duracao_segundos', true);
        const winners = interaction.options.getInteger('vencedores') || 1;
        const channel = interaction.options.getChannel('canal') || interaction.channel;
        if (!channel?.isTextBased()) return v2Reply(interaction, ['## Canal inválido', 'Escolha um canal de texto.']);
        const endsAt = Date.now() + seconds * 1000;
        const lines = ['# Sorteio', `## ${safe(prize, 150)}`, `Organizado por ${user} · ${winners} vencedor(es)`, `Encerra <t:${Math.floor(endsAt / 1000)}:R>`, 'Clique no botão para participar.'];
        const post = await channel.send(v2Message(lines, [giveawayRow('pending')], colors.warning));
        const component = giveawayRow(post.id);
        await post.edit(v2Message(lines, [component], colors.warning));
        db.prepare('INSERT INTO giveaways(message_id,guild_id,channel_id,host_id,prize,winners,ends_at) VALUES(?,?,?,?,?,?,?)').run(post.id, guild.id, channel.id, user.id, prize, winners, endsAt);
        return v2Reply(interaction, [`Sorteio criado em ${channel}: [abrir sorteio](${post.url})`]);
      }
      case 'sortear_encerrar': {
        if (!isAdmin(interaction)) return deny(interaction, 'É necessário ter **Gerenciar servidor**.');
        await interaction.deferReply({ flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
        const id = interaction.options.getString('mensagem_id', true);
        const result = await endGiveaway(client, id, guild.id);
        return v2Reply(interaction, [result || 'Sorteio encerrado.']);
      }
      case 'banir': {
        if (!hasModAccess(interaction, PermissionFlagsBits.BanMembers)) return deny(interaction, 'Precisa de **Banir membros** ou do cargo de moderador configurado.');
        const target = interaction.options.getUser('membro', true);
        const reason = safe(interaction.options.getString('motivo') || defaultReason, 500);
        if (target.id === user.id || target.id === client.user.id) return v2Reply(interaction, ['Não é possível banir esse usuário.']);
        const member = await guild.members.fetch(target.id).catch(() => null);
        if (member && !member.bannable) return v2Reply(interaction, ['## Ação bloqueada', 'O bot precisa de permissão de banimento e de um cargo acima do membro alvo.']);
        await guild.members.ban(target.id, { reason: `${reason} | Moderador: ${user.tag}` });
        await sendLog(guild, 'Membro banido', `Membro: ${target.tag} (${target.id})\nModerador: ${user.tag}\nMotivo: ${reason}`, colors.danger);
        return v2Reply(interaction, [`${target.tag} foi banido. Motivo: ${reason}`]);
      }
      case 'expulsar': {
        if (!hasModAccess(interaction, PermissionFlagsBits.KickMembers)) return deny(interaction, 'Precisa de **Expulsar membros** ou do cargo de moderador configurado.');
        const target = interaction.options.getUser('membro', true);
        const reason = safe(interaction.options.getString('motivo') || defaultReason, 500);
        const member = await guild.members.fetch(target.id).catch(() => null);
        if (!member || !member.kickable) return v2Reply(interaction, ['## Ação bloqueada', 'O membro não está no servidor ou o bot não tem hierarquia/permissão suficiente.']);
        await member.kick(`${reason} | Moderador: ${user.tag}`);
        await sendLog(guild, 'Membro expulso', `Membro: ${target.tag} (${target.id})\nModerador: ${user.tag}\nMotivo: ${reason}`, colors.danger);
        return v2Reply(interaction, `${target.tag} foi expulso. Motivo: ${reason}`);
      }
      case 'timeout': {
        if (!hasModAccess(interaction, PermissionFlagsBits.ModerateMembers)) return deny(interaction, 'Precisa de **Moderar membros** ou do cargo de moderador configurado.');
        const target = interaction.options.getUser('membro', true);
        const minutes = interaction.options.getInteger('minutos', true);
        const reason = safe(interaction.options.getString('motivo') || defaultReason, 500);
        const member = await guild.members.fetch(target.id).catch(() => null);
        if (!member || !member.moderatable) return v2Reply(interaction, ['## Ação bloqueada', 'O bot não consegue moderar esse membro. Confira permissões e hierarquia de cargos.']);
        await member.timeout(minutes === 0 ? null : minutes * 60_000, `${reason} | Moderador: ${user.tag}`);
        await sendLog(guild, minutes === 0 ? 'Timeout removido' : 'Timeout aplicado', `Membro: ${target.tag}\nModerador: ${user.tag}\nDuração: ${minutes ? `${minutes} min` : 'removido'}\nMotivo: ${reason}`, colors.warning);
        return v2Reply(interaction, [minutes ? `Timeout de **${minutes} minutos** aplicado a ${target}.` : `Timeout removido de ${target}.`]);
      }
      case 'aviso': {
        if (!hasModAccess(interaction, PermissionFlagsBits.ModerateMembers)) return deny(interaction, 'Precisa de **Moderar membros** ou do cargo de moderador configurado.');
        const target = interaction.options.getUser('membro', true);
        const reason = safe(interaction.options.getString('motivo', true), 500);
        db.prepare('INSERT INTO warnings(guild_id,user_id,moderator_id,reason,created_at) VALUES(?,?,?,?,?)').run(guild.id, target.id, user.id, reason, Date.now());
        await target.send(v2Message([`## Aviso em ${safe(guild.name, 100)}`, `Motivo: ${reason}`], [], colors.warning)).catch(() => {});
        await sendLog(guild, 'Aviso registrado', `Membro: ${target.tag}\nModerador: ${user.tag}\nMotivo: ${reason}`, colors.warning);
        return v2Reply(interaction, [`Aviso registrado para ${target}.`]);
      }
      case 'avisos': {
        if (!hasModAccess(interaction, PermissionFlagsBits.ModerateMembers)) return deny(interaction, 'Precisa de **Moderar membros** ou do cargo de moderador configurado.');
        const target = interaction.options.getUser('membro') || user;
        const records = db.prepare('SELECT * FROM warnings WHERE guild_id=? AND user_id=? ORDER BY created_at DESC LIMIT 10').all(guild.id, target.id);
        if (!records.length) return v2Reply(interaction, [`${target.tag} não tem avisos registrados.`]);
        return v2Reply(interaction, [`## Avisos de ${safe(target.tag, 100)}`, ...records.map((w, i) => `**${i + 1}.** ${safe(w.reason, 250)} · <t:${Math.floor(w.created_at / 1000)}:R> · mod <@${w.moderator_id}>`)]);
      }
      case 'limpar': {
        if (!hasModAccess(interaction, PermissionFlagsBits.ManageMessages)) return deny(interaction, 'Precisa de **Gerenciar mensagens** ou do cargo de moderador configurado.');
        const count = interaction.options.getInteger('quantidade', true);
        const deleted = await interaction.channel.bulkDelete(count, true);
        await sendLog(guild, 'Mensagens apagadas', `${user.tag} removeu ${deleted.size} mensagem(ns) em ${interaction.channel}.`, colors.warning);
        return v2Reply(interaction, [`${deleted.size} mensagem(ns) removida(s). Mensagens com mais de 14 dias são ignoradas pelo Discord.`]);
      }
      case 'travar': case 'destravar': {
        if (!hasModAccess(interaction, PermissionFlagsBits.ManageChannels)) return deny(interaction, 'Precisa de **Gerenciar canais** ou do cargo de moderador configurado.');
        const locked = name === 'travar';
        await interaction.channel.permissionOverwrites.edit(guild.roles.everyone, { SendMessages: locked ? false : null }, { reason: `${locked ? 'Canal travado' : 'Canal destravado'} por ${user.tag}` });
        await sendLog(guild, locked ? 'Canal travado' : 'Canal destravado', `${interaction.channel} · por ${user.tag}`, colors.warning);
        return v2Reply(interaction, [`${interaction.channel} ${locked ? 'foi travado' : 'foi destravado'}.`]);
      }
      case 'perfil': {
        const target = interaction.options.getUser('membro') || user;
        const member = await guild.members.fetch(target.id).catch(() => null);
        const flags = target.flags?.toArray?.().filter(x => x !== 'LegacyUsername') || [];
        const lines = [`# Perfil: ${safe(target.globalName || target.username, 100)}`, `Usuário: ${target} · ID ${target.id}`, `Conta criada: <t:${Math.floor(target.createdTimestamp / 1000)}:F>`, member ? `Entrou no servidor: <t:${Math.floor(member.joinedTimestamp / 1000)}:F>` : 'Não está mais no servidor.', member ? `Cargos: ${member.roles.cache.filter(r => r.id !== guild.id).map(r => `<@&${r.id}>`).slice(0, 15).join(', ') || 'nenhum'}` : '', flags.length ? `Badges: ${flags.join(', ')}` : ''];
        return v2Reply(interaction, lines.filter(Boolean));
      }
      case 'servidor': {
        await guild.fetch();
        return v2Reply(interaction, [`# ${safe(guild.name, 100)}`, `ID: ${guild.id}`, `Membros: ${guild.memberCount}`, `Criado: <t:${Math.floor(guild.createdTimestamp / 1000)}:F>`, `Dono: <@${guild.ownerId}>`, `Canais: ${guild.channels.cache.size}`, `Nível de verificação: ${guild.verificationLevel}`]);
      }
      case 'avatar': {
        const target = interaction.options.getUser('membro') || user;
        const link = target.displayAvatarURL({ size: 1024, extension: 'png' });
        return v2Reply(interaction, [`# Avatar de ${safe(target.globalName || target.username, 100)}`, `[Abrir imagem](${link})`, link]);
      }
      case 'bola8': {
        const answers = ['Com certeza.', 'É provável.', 'Sem dúvida.', 'Pode contar com isso.', 'Os sinais apontam que sim.', 'Melhor não contar com isso.', 'Minha resposta é não.', 'Pergunte novamente mais tarde.', 'Não posso prever agora.', 'As chances não parecem boas.'];
        return v2Reply(interaction, [`## Bola 8`, answers[Math.floor(Math.random() * answers.length)]]);
      }
      case 'moeda': return v2Reply(interaction, [`## Cara ou coroa`, Math.random() < 0.5 ? 'Deu **cara**.' : 'Deu **coroa**.']);
      case 'dado': {
        const sides = interaction.options.getInteger('lados') || 6;
        return v2Reply(interaction, [`## Dado de ${sides} lados`, `Resultado: **${Math.floor(Math.random() * sides) + 1}**`]);
      }
      case 'ship': {
        const a = interaction.options.getUser('membro1', true), b = interaction.options.getUser('membro2', true);
        let hash = 0; for (const ch of [a.id, b.id].sort().join(':')) hash = ((hash << 5) - hash + ch.charCodeAt(0)) | 0;
        const score = Math.abs(hash) % 101;
        const bar = '█'.repeat(Math.round(score / 10)) + '░'.repeat(10 - Math.round(score / 10));
        return v2Reply(interaction, [`## Compatibilidade`, `${a} + ${b}`, `\`${bar}\` **${score}%**`, score > 80 ? 'Dupla lendária!' : score > 50 ? 'Pode dar certo!' : 'Melhor como amigos.']);
      }
      default: return v2Reply(interaction, ['Comando não encontrado. Use `/ajuda`.']);
    }
  } catch (error) {
    console.error(`Erro no comando /${name}:`, error);
    await sendLog(guild, 'Erro de comando', `/${name} · ${safe(error.message, 1000)}`, colors.danger);
    if (interaction.deferred || interaction.replied) await v2Reply(interaction, ['## Não foi possível concluir', 'Ocorreu um erro ao executar esse comando. Confira permissões, configuração e logs.']).catch(() => {});
    else await v2Reply(interaction, ['## Não foi possível concluir', 'Ocorreu um erro ao executar esse comando. Confira permissões, configuração e logs.']).catch(() => {});
  }
}

export async function endGiveaway(client, messageId, expectedGuildId = null) {
  const giveaway = db.prepare('SELECT * FROM giveaways WHERE message_id=? AND ended=0').get(messageId);
  if (!giveaway) return 'Sorteio não encontrado ou já encerrado.';
  if (expectedGuildId && giveaway.guild_id !== expectedGuildId) return 'Esse sorteio não pertence a este servidor.';
  db.prepare('UPDATE giveaways SET ended=1 WHERE message_id=?').run(messageId);
  const ids = db.prepare('SELECT user_id FROM giveaway_entries WHERE message_id=?').all(messageId).map(x => x.user_id);
  const guild = await client.guilds.fetch(giveaway.guild_id).catch(() => null);
  const eligible = [];
  if (guild) {
    for (const id of ids) {
      const member = await guild.members.fetch(id).catch(() => null);
      if (member && !member.user.bot) eligible.push(member.user);
    }
  }
  for (let i = eligible.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [eligible[i], eligible[j]] = [eligible[j], eligible[i]]; }
  const winners = eligible.slice(0, giveaway.winners);
  const channel = guild && await guild.channels.fetch(giveaway.channel_id).catch(() => null);
  if (channel?.isTextBased()) {
    const post = await channel.messages.fetch(messageId).catch(() => null);
    if (post) await post.edit(v2Message(['# Sorteio encerrado', `## ${safe(giveaway.prize, 150)}`, winners.length ? `Vencedor(es): ${winners.map(x => `<@${x.id}>`).join(', ')}` : 'Não houve participantes elegíveis.', `Participantes: ${eligible.length}`], [], winners.length ? colors.success : colors.warning)).catch(console.error);
    if (winners.length) await channel.send({ content: `Parabéns ${winners.map(x => `<@${x.id}>`).join(', ')}! Vocês ganharam **${safe(giveaway.prize, 150)}**.`, allowedMentions: { users: winners.map(x => x.id) } });
  }
  return winners.length ? `Sorteio encerrado: ${winners.map(x => x.tag).join(', ')} venceu/ venceram.` : 'Sorteio encerrado sem participantes elegíveis.';
}

async function openTicket(interaction) {
  const { guild, user } = interaction;
  const settings = getSettings(guild.id);
  const open = db.prepare("SELECT channel_id FROM tickets WHERE guild_id=? AND opener_id=? AND status='open'").get(guild.id, user.id);
  if (open) {
    const existing = await guild.channels.fetch(open.channel_id).catch(() => null);
    if (existing) return v2Reply(interaction, [`Você já tem um ticket aberto: ${existing}.`]);
    db.prepare("UPDATE tickets SET status='closed' WHERE channel_id=?").run(open.channel_id);
  }
  if (settings.ticket_category_id) {
    const category = await guild.channels.fetch(settings.ticket_category_id).catch(() => null);
    if (!category || category.type !== ChannelType.GuildCategory) return v2Reply(interaction, ['A categoria configurada para tickets não existe mais. Peça a um administrador para revisar `/configurar`.']);
  }
  const overwrites = [
    { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    { id: user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles] },
    { id: interaction.client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.AttachFiles] },
  ];
  if (settings.moderator_role_id) overwrites.push({ id: settings.moderator_role_id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] });
  const channel = await guild.channels.create({
    name: `ticket-${user.username.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 16)}`,
    type: ChannelType.GuildText, parent: settings.ticket_category_id || undefined,
    permissionOverwrites: overwrites, reason: `Ticket aberto por ${user.tag}`,
  });
  db.prepare('INSERT INTO tickets(channel_id,guild_id,opener_id,created_at) VALUES(?,?,?,?)').run(channel.id, guild.id, user.id, Date.now());
  await channel.send(v2Message([`# Ticket de ${safe(user.globalName || user.username, 100)}`, `${user}, explique como a equipe pode ajudar. Só você e a equipe conseguem ver este canal.`, 'Não envie senhas ou dados de pagamento.'], [closeRow()]));
  await sendLog(guild, 'Ticket aberto', `${channel} · por ${user.tag}`);
  return v2Reply(interaction, [`Seu ticket foi criado: ${channel}`]);
}

async function closeTicket(interaction) {
  const record = db.prepare("SELECT * FROM tickets WHERE channel_id=? AND status='open'").get(interaction.channelId);
  if (!record) return v2Reply(interaction, ['Este canal não é um ticket aberto.']);
  const member = interaction.member;
  const canClose = record.opener_id === interaction.user.id || isConfiguredMod(interaction);
  if (!canClose) return deny(interaction, 'Só quem abriu o ticket ou a equipe de moderação pode fechá-lo.');
  await interaction.deferReply({ flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
  db.prepare("UPDATE tickets SET status='closed' WHERE channel_id=?").run(interaction.channelId);
  const messages = await interaction.channel.messages.fetch({ limit: 100 }).catch(() => null);
  const transcript = messages ? [...messages.values()].sort((a, b) => a.createdTimestamp - b.createdTimestamp).map(m => `[${new Date(m.createdTimestamp).toISOString()}] ${m.author.tag}: ${(m.content || '[sem texto]').replace(/\n/g, ' ')}${m.attachments.size ? ` | anexos: ${[...m.attachments.values()].map(a => a.url).join(', ')}` : ''}`).join('\n') : 'Não foi possível recuperar mensagens.';
  const settings = getSettings(interaction.guildId);
  const logs = settings.log_channel_id && await interaction.guild.channels.fetch(settings.log_channel_id).catch(() => null);
  if (logs?.isTextBased()) {
    const file = new AttachmentBuilder(Buffer.from(transcript.slice(0, 1_500_000), 'utf8'), { name: `ticket-${interaction.channelId}.txt` });
    await logs.send({ content: `Transcrição do ticket **${interaction.channel.name}**, aberto por <@${record.opener_id}>.`, files: [file], allowedMentions: noMentions }).catch(console.error);
  }
  await sendLog(interaction.guild, 'Ticket fechado', `${interaction.channel.name} · fechado por ${interaction.user.tag}`, colors.warning);
  await v2Reply(interaction, ['Ticket fechado. O canal será removido em alguns segundos.']);
  setTimeout(() => interaction.channel.delete('Ticket fechado').catch(() => {}), 5000).unref?.();
}

export async function handleButton(interaction, client) {
  if (!interaction.isButton()) return;
  try {
    if (interaction.customId === 'verify:accept') {
      if (!interaction.guild) return v2Reply(interaction, ['Use este botão no servidor.']);
      const roleId = getSettings(interaction.guildId).verified_role_id;
      if (!roleId) return v2Reply(interaction, ['A verificação ainda não foi configurada neste servidor.']);
      const role = await interaction.guild.roles.fetch(roleId).catch(() => null);
      if (!role) return v2Reply(interaction, ['O cargo de verificação não existe mais. Avise a equipe.']);
      if (interaction.member.roles.cache.has(roleId)) return v2Reply(interaction, ['Você já está verificado.']);
      const me = interaction.guild.members.me;
      if (!me?.permissions.has(PermissionFlagsBits.ManageRoles) || me.roles.highest.position <= role.position) return v2Reply(interaction, ['A equipe precisa ajustar a permissão e a hierarquia do cargo do bot.']);
      await interaction.member.roles.add(role, 'Verificação pelo painel');
      await sendLog(interaction.guild, 'Membro verificado', `${interaction.user.tag} recebeu ${role.name}`, colors.success);
      return v2Reply(interaction, ['## Verificação concluída', `Você recebeu o cargo **${safe(role.name, 100)}**. Bem-vindo(a)!`]);
    }
    if (interaction.customId === 'ticket:open') return openTicket(interaction);
    if (interaction.customId === 'ticket:close') return closeTicket(interaction);
    if (interaction.customId.startsWith('giveaway:join:')) {
      const messageId = interaction.customId.split(':').at(-1);
      const giveaway = db.prepare('SELECT * FROM giveaways WHERE message_id=?').get(messageId);
      if (!giveaway || giveaway.guild_id !== interaction.guildId || interaction.message.id !== messageId || giveaway.ended || giveaway.ends_at <= Date.now()) return v2Reply(interaction, ['Este sorteio não existe aqui ou já terminou.']);
      if (interaction.user.bot) return v2Reply(interaction, ['Bots não podem participar.']);
      const exists = db.prepare('SELECT 1 FROM giveaway_entries WHERE message_id=? AND user_id=?').get(messageId, interaction.user.id);
      if (exists) {
        db.prepare('DELETE FROM giveaway_entries WHERE message_id=? AND user_id=?').run(messageId, interaction.user.id);
        return v2Reply(interaction, ['Sua participação foi removida.']);
      }
      db.prepare('INSERT OR IGNORE INTO giveaway_entries(message_id,user_id) VALUES(?,?)').run(messageId, interaction.user.id);
      return v2Reply(interaction, ['Você está participando! Clique novamente para sair.']);
    }
  } catch (error) {
    console.error('Erro em botão:', error);
    if (!interaction.replied && !interaction.deferred) await v2Reply(interaction, ['Não foi possível concluir essa ação. Confira as permissões do bot.']).catch(() => {});
  }
}

const rate = new Map();
export async function handleMessage(message) {
  if (!message.guild || message.author.bot) return;
  const settings = getSettings(message.guild.id);
  if (!settings.automod_enabled) return;
  const member = message.member;
  if (!member || member.permissions.has(PermissionFlagsBits.ManageMessages) || member.permissions.has(PermissionFlagsBits.Administrator)) return;
  const key = `${message.guild.id}:${message.author.id}`;
  const now = Date.now();
  const recent = (rate.get(key) || []).filter(t => now - t < 6000);
  recent.push(now); rate.set(key, recent);
  const spam = recent.length >= 7;
  const massMention = message.mentions.users.size + message.mentions.roles.size >= 6;
  const invite = /discord\.gg\/[\w-]+|discord(?:app)?\.com\/invite\/[\w-]+/i.test(message.content);
  if (!(spam || massMention || invite)) return;
  await message.delete().catch(() => {});
  const reason = spam ? 'spam de mensagens' : massMention ? 'menções em massa' : 'link de convite';
  db.prepare('INSERT INTO warnings(guild_id,user_id,moderator_id,reason,created_at) VALUES(?,?,?,?,?)').run(message.guild.id, message.author.id, message.client.user.id, `Automod: ${reason}`, now);
  if (message.member.moderatable && spam) await message.member.timeout(60_000, 'Automod: excesso de mensagens').catch(() => {});
  const notice = await message.channel.send(v2Message([`⚠️ ${message.author}, sua mensagem foi removida pelo filtro (${reason}).`], [], colors.warning)).catch(() => null);
  if (notice) setTimeout(() => notice.delete().catch(() => {}), 6000).unref?.();
  await sendLog(message.guild, 'Automod acionado', `Membro: ${message.author.tag}\nCanal: ${message.channel}\nDetecção: ${reason}`, colors.warning);
}

export async function handleMemberJoin(member) {
  const settings = getSettings(member.guild.id);
  if (settings.autorole_id) {
    const role = await member.guild.roles.fetch(settings.autorole_id).catch(() => null);
    if (role && member.guild.members.me?.permissions.has(PermissionFlagsBits.ManageRoles) && member.guild.members.me.roles.highest.position > role.position) await member.roles.add(role, 'Autorole configurado').catch(console.error);
  }
  const channel = settings.welcome_channel_id && await member.guild.channels.fetch(settings.welcome_channel_id).catch(() => null);
  if (channel?.isTextBased()) await channel.send(v2Message([`# Boas-vindas, ${safe(member.user.globalName || member.user.username, 100)}!`, `Você é o membro **#${member.guild.memberCount}**. Leia as regras e confira os canais da comunidade.`], [], colors.success)).catch(console.error);
  await sendLog(member.guild, 'Membro entrou', `${member.user.tag} (${member.user.id})`);
}

export async function handleMemberLeave(member) {
  await sendLog(member.guild, 'Membro saiu', `${member.user.tag} (${member.user.id})`, colors.warning);
}

export async function handleMessageDelete(message) {
  if (!message.guild || message.author?.bot) return;
  await sendLog(message.guild, 'Mensagem apagada', `Canal: ${message.channel}\nAutor: ${message.author?.tag || 'desconhecido'}\nConteúdo: ${safe(message.content || '[sem conteúdo textual]', 800)}`, colors.warning);
}

export async function handleMessageUpdate(oldMessage, newMessage) {
  if (!newMessage.guild || newMessage.author?.bot || oldMessage.content === newMessage.content) return;
  await sendLog(newMessage.guild, 'Mensagem editada', `Canal: ${newMessage.channel}\nAutor: ${newMessage.author?.tag || 'desconhecido'}\nAntes: ${safe(oldMessage.content || '[sem texto]', 400)}\nDepois: ${safe(newMessage.content || '[sem texto]', 400)}`, colors.warning);
}

export function startGiveawayScheduler(client) {
  const timer = setInterval(async () => {
    const due = db.prepare('SELECT message_id FROM giveaways WHERE ended=0 AND ends_at<=? LIMIT 20').all(Date.now());
    for (const row of due) await endGiveaway(client, row.message_id).catch(error => console.error('Falha ao encerrar sorteio:', error));
  }, 15_000);
  timer.unref();
}
