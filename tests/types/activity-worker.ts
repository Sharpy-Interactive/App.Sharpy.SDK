import worker, { type ActivityWorkerTransport, type ActivityHostMessage, type ActivityNode, parseActivityHostMessage } from '@sharpichka/sdk/activity-worker';
declare const port: ActivityWorkerTransport;
const app = worker.createApp(port, {
  onInit(context, self) {
    self.render(worker.view().addText(context.view));
    // @ts-expect-error no account identity in context
    void context.ownerId;
  },
});
// @ts-expect-error no network API
void app.requestHttp('https://example.com');
// @ts-expect-error media not supported
app.render({type:'media',url:'https://example.com/file',label:'x'});
void parseActivityHostMessage({kind:'event',id:'go',action:'press'});

const host = worker.createViewSession({ activityId: 'demo', view: 'overview' });
const initialization: ActivityHostMessage = host.getInitMessage();
const event: ActivityHostMessage | null = host.press('go');
const render: ActivityNode | null = host.receive({kind:'render', view:{type:'text',text:'Hi'}});
void initialization.context.activityId;
void event; void render;
// @ts-expect-error no identity may enter host protocol context
worker.createViewSession({activityId:'demo',view:'overview',ownerId:'private'});
// @ts-expect-error no arbitrary event forwarding or delegated authority
host.requestHttp('https://example.com');
