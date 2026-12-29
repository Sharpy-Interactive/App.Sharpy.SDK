import botSdk from '@sharpichka/sdk/bot';

export async function publishPresence(botId: string, credential: string, joinedChannels: readonly string[]) {
  const bot = botSdk.connect({ botId, credential });
  const assignments = await bot.getAssignments();
  const allowed = new Set(assignments.channels.map(item => item.channel));
  return bot.updatePresence(joinedChannels.filter(channel => allowed.has(channel)));
}
