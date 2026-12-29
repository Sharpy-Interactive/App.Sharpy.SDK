import operations, {type ActivityOperationsClient, type ActivityOperationHandlers} from '@sharpichka/sdk/activity-operations';
interface DemoContracts { status:{input:undefined;output:{ready:boolean}}; submit:{input:{score:number};output:boolean} }
const bindings: ActivityOperationHandlers<DemoContracts> = {status:()=>({ready:true}),submit:async input=>input.score>0};
const client: ActivityOperationsClient<DemoContracts> = operations.bind<DemoContracts>('demo',bindings);
const status: Promise<{ready:boolean}> = client.invoke('status',undefined);
const submitted: Promise<boolean> = client.invoke('submit',{score:1});
void status;void submitted;
// @ts-expect-error input type must match exact selected operation
void client.invoke('submit',{score:'bad'});
// @ts-expect-error unbound operation cannot be called
void client.invoke('delete',undefined);
// @ts-expect-error all declared operations need a binding
operations.bind<DemoContracts>('demo',{status:()=>({ready:true})});
// @ts-expect-error clients cannot register unreviewed host binding
client.register('status',()=>1);
