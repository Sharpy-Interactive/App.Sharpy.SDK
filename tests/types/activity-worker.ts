import { sharpy, type ActivityWorkerTransport } from '@sharpichka/sdk/activities';
import { parseActivityHostMessage } from '@sharpichka/sdk/activities';
declare const port: ActivityWorkerTransport;
const app = sharpy.activities.worker.createApp(port, {
  onInit(context, self) {
    self.render(sharpy.activities.worker.view().addText(context.view));
    // @ts-expect-error no account identity in context
    void context.ownerId;
  },
});
// @ts-expect-error no network API
void app.requestHttp('https://example.com');
// @ts-expect-error media not supported
app.render({type:'media',url:'https://example.com/file',label:'x'});
void parseActivityHostMessage({kind:'event',id:'go',action:'press'});
