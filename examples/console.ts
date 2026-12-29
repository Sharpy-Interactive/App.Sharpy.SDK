import consoleSdk from '@sharpichka/sdk/console';

// A local tooling callback. The host interpreter still authenticates capabilities.
export const script = consoleSdk.newScript(context => {
  if (context.event?.name === 'onTrackStart' && context.track) context.bot?.log(context.track.title);
});
