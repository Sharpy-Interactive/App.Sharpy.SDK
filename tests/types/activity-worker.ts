import worker, { type ActivityWorkerTransport, parseActivityHostMessage } from '@sharpichka/sdk/activity-worker';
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
