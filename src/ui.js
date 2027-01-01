import { ContainerBuilder, MessageFlags, SeparatorBuilder, SeparatorSpacingSize, TextDisplayBuilder } from 'discord.js';

const color = Number.parseInt(process.env.BOT_COLOR || '5865F2', 16);
export const V2 = MessageFlags.IsComponentsV2;
export const EPHEMERAL_V2 = MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral;

export function container(lines, children = [], accentColor = color) {
  const box = new ContainerBuilder().setAccentColor(accentColor);
  for (const line of lines) box.addTextDisplayComponents(new TextDisplayBuilder().setContent(String(line)));
  if (children.length) box.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));
  for (const child of children) box.addActionRowComponents(child);
  return box;
}

export function v2Reply(interaction, lines, options = {}) {
  const payload = { components: [container(lines, options.rows || [])], flags: options.ephemeral === false ? V2 : EPHEMERAL_V2, allowedMentions: { parse: [] } };
  if (interaction.deferred || interaction.replied) return interaction.editReply(payload);
  return interaction.reply(payload);
}

export function v2Message(lines, rows = [], accentColor = color) {
  return { components: [container(lines, rows, accentColor)], flags: V2, allowedMentions: { parse: [] } };
}
