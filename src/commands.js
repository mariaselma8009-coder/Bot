import {
  SlashCommandBuilder, ChannelType,
} from 'discord.js';

const command = (name, description) => new SlashCommandBuilder().setName(name).setDescription(description);
const targetChannel = (name = 'canal', description = 'Canal de destino') => (o) => o.setName(name).setDescription(description).addChannelTypes(ChannelType.GuildText).setRequired(false);

export const commands = [
  command('ajuda', 'Ver os comandos e recursos do bot'),
  command('ping', 'Verificar latência do bot'),
  command('configurar', 'Configurar os recursos deste servidor')
    .addRoleOption(o => o.setName('verificado').setDescription('Cargo dado ao clicar em Verificar').setRequired(false))
    .addRoleOption(o => o.setName('autorole').setDescription('Cargo automático para novos membros').setRequired(false))
    .addRoleOption(o => o.setName('moderador').setDescription('Cargo de moderador reconhecido pelo bot').setRequired(false))
    .addChannelOption(o => o.setName('categoria_tickets').setDescription('Categoria onde criar tickets').addChannelTypes(ChannelType.GuildCategory).setRequired(false))
    .addChannelOption(o => o.setName('logs').setDescription('Canal de registros e transcrições').addChannelTypes(ChannelType.GuildText).setRequired(false))
    .addChannelOption(o => o.setName('boas_vindas').setDescription('Canal de boas-vindas').addChannelTypes(ChannelType.GuildText).setRequired(false))
    .addBooleanOption(o => o.setName('automod').setDescription('Ativar proteção anti-spam básica').setRequired(false)),
  command('painel_verificacao', 'Publicar painel de verificação com botão').addChannelOption(targetChannel()),
  command('painel_tickets', 'Publicar painel para abrir tickets').addChannelOption(targetChannel()),
  command('sorteio', 'Criar sorteio com entrada por botão')
    .addStringOption(o => o.setName('premio').setDescription('O que será sorteado').setMaxLength(150).setRequired(true))
    .addIntegerOption(o => o.setName('duracao_segundos').setDescription('Duração: 30 a 604800 segundos (7 dias)').setMinValue(30).setMaxValue(604800).setRequired(true))
    .addIntegerOption(o => o.setName('vencedores').setDescription('Quantidade de vencedores').setMinValue(1).setMaxValue(20).setRequired(false))
    .addChannelOption(targetChannel()),
  command('sortear_encerrar', 'Encerrar um sorteio antes do prazo e sortear vencedores')
    .addStringOption(o => o.setName('mensagem_id').setDescription('ID da mensagem do sorteio').setRequired(true)),
  command('banir', 'Banir um membro do servidor')
    .addUserOption(o => o.setName('membro').setDescription('Membro a banir').setRequired(true))
    .addStringOption(o => o.setName('motivo').setDescription('Motivo do banimento').setMaxLength(500).setRequired(false)),
  command('expulsar', 'Expulsar um membro do servidor')
    .addUserOption(o => o.setName('membro').setDescription('Membro a expulsar').setRequired(true))
    .addStringOption(o => o.setName('motivo').setDescription('Motivo da expulsão').setMaxLength(500).setRequired(false)),
  command('timeout', 'Aplicar ou remover timeout de um membro')
    .addUserOption(o => o.setName('membro').setDescription('Membro alvo').setRequired(true))
    .addIntegerOption(o => o.setName('minutos').setDescription('Duração em minutos; 0 remove o timeout').setMinValue(0).setMaxValue(40320).setRequired(true))
    .addStringOption(o => o.setName('motivo').setDescription('Motivo').setMaxLength(500).setRequired(false)),
  command('aviso', 'Registrar um aviso para um membro')
    .addUserOption(o => o.setName('membro').setDescription('Membro que receberá o aviso').setRequired(true))
    .addStringOption(o => o.setName('motivo').setDescription('Motivo do aviso').setMaxLength(500).setRequired(true)),
  command('avisos', 'Consultar avisos de um membro')
    .addUserOption(o => o.setName('membro').setDescription('Membro (padrão: você)').setRequired(false)),
  command('limpar', 'Apagar de 1 a 100 mensagens recentes')
    .addIntegerOption(o => o.setName('quantidade').setDescription('Quantidade de mensagens').setMinValue(1).setMaxValue(100).setRequired(true)),
  command('travar', 'Impedir membros de enviar mensagens neste canal'),
  command('destravar', 'Restaurar envio de mensagens neste canal'),
  command('perfil', 'Consultar informações de um membro')
    .addUserOption(o => o.setName('membro').setDescription('Membro (padrão: você)').setRequired(false)),
  command('servidor', 'Ver informações deste servidor'),
  command('avatar', 'Ver o avatar de um membro')
    .addUserOption(o => o.setName('membro').setDescription('Membro (padrão: você)').setRequired(false)),
  command('bola8', 'Pergunte algo à bola 8'),
  command('moeda', 'Jogar cara ou coroa'),
  command('dado', 'Rolar um dado de 1 a 100')
    .addIntegerOption(o => o.setName('lados').setDescription('Número de lados (2 a 100)').setMinValue(2).setMaxValue(100).setRequired(false)),
  command('ship', 'Calcular compatibilidade divertida entre dois membros')
    .addUserOption(o => o.setName('membro1').setDescription('Primeiro membro').setRequired(true))
    .addUserOption(o => o.setName('membro2').setDescription('Segundo membro').setRequired(true)),
].map(item => item);
