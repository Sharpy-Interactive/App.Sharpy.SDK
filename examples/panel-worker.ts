import { Panels, type PanelTransport } from '@sharpichka/sdk/panels';

/** Supply the actual sandbox-provided Worker transport. */
export function startPanel(worker: PanelTransport) {
  return Panels.connect(worker, {
    permissions: ['profile:public:read', 'playlists:public:count:read'],
    network: { images: [], media: [], http: [] },
    onInit(context, panel) {
      panel.render(Panels.newStack()
        .addHeading(context.profile?.login ?? 'Guest')
        .addButton('refresh', 'Show playlist count'));
    },
    async onPress(id, panel) {
      if (id !== 'refresh') return;
      try {
        const { count } = await panel.getData('playlists:public:count:read');
        panel.render(Panels.newStack()
          .addHeading('Playlists')
          .addText(String(count))
          .addButton('refresh', 'Refresh'));
      } catch {
        panel.render(Panels.newStack().addText('Unavailable').addButton('refresh', 'Try again'));
      }
    },
  });
}
