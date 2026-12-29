import overlay, { type ActivityGesture, type ActivityEffectCommand, type ActivityGesturePoint } from '@sharpichka/sdk/activity-overlay';
const effect: ActivityEffectCommand = {kind:'effect',id:'notice',anchorId:'queue.header',effect:'pulse',durationMs:500,intensity:2};
const command: ActivityEffectCommand | null = overlay.parseEffect(effect);
const gesture: ActivityGesture | null = overlay.parseGesture({kind:'gesture',anchorId:'queue.header',action:'drag',sequence:1,stepX:0,stepY:15});
if (gesture?.action === 'drag') void gesture.stepX;
const point: ActivityGesturePoint | null = overlay.quantizePoint(0.15,0.7);
void command; void point;
// @ts-expect-error no registered anchor references are provided
void overlay.resolveAnchor('queue.header');
// @ts-expect-error no raw pointer coordinates in advisory event data
const raw: ActivityGesture = {kind:'gesture',anchorId:'queue.header',action:'drag',sequence:1,clientX:20,clientY:30};
// @ts-expect-error no arbitrary style or HTML
const style: ActivityEffectCommand = {...effect,effect:'css'};
void raw; void style;
