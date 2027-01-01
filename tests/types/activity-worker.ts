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

const imagePolicy={images:['https://cdn.example.org/image.png']};
const imageHost=worker.createViewSession({activityId:'demo',view:'overview'},imagePolicy);
void imageHost.receive({kind:'render',view:{type:'image',url:imagePolicy.images[0],alt:'x'}});
const imageView=worker.view('stack',imagePolicy).addImage('https://cdn.example.org/image.png','Illustration');
void imageView;
// @ts-expect-error a panel network policy is not an activity image declaration
worker.createViewSession({activityId:'demo',view:'overview'},{images:[],media:[],http:[]});

void app.achievements.listDefinitions(3, null);
void app.achievements.getDefinition('first');
void app.achievements.getState('first');
// @ts-expect-error a worker cannot choose another viewer
void app.achievements.getState('first', {kind:'authorized',reference:'other'});
// @ts-expect-error no achievement write capability exposed
void app.achievements.unlock('first');

void app.recap.getCurrentSeason();
// @ts-expect-error current season belongs to host, no account or year selector
void app.recap.getCurrentSeason(2027);
// @ts-expect-error playlist operations are unavailable in read-only worker
void app.recap.createTopTracksPlaylist();
// @ts-expect-error sharing is not granted through the read-only wire
void app.recap.prepareShareCard();
