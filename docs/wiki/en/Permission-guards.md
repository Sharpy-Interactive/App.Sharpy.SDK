# Permission guards (0.3.0 source, unreleased)

[← Host bindings](Host-bindings.md) · [Русский](../ru/Permission-guards.md)

The SDK supplies generic authorization mechanics, not platform roles, grants, identities or policies. Build a policy using `permissions.create`, then bind it to a synchronous trusted host resolver. Decorators are supported with TypeScript's legacy `experimentalDecorators: true` option. They need no metadata package and do not require `emitDecoratorMetadata`.

```ts
import { sharpy, PermissionDeniedError } from '@sharpichka/sdk';
import type { RoleFacts } from '@sharpichka/sdk';

const { permissions } = sharpy;
const policy = permissions.create({
  roles: ['editor', 'member', 'suspended'],
  grants: {
    'document.read': ['member'],
    'document.write': ['editor'],
  },
});

type Role = 'editor' | 'member' | 'suspended';
const requestFacts = new WeakMap<object, RoleFacts<Role>>();
// Only the authenticated host populates requestFacts; never use request JSON as facts.
const guards = permissions.createGuards(policy, receiver => requestFacts.get(receiver));

@guards.class('document.read')
class Document {
  #text = '';

  @guards.method('document.write', permissions.rules.not('suspended'))
  save(text: string): string {
    this.#text = text;
    return this.#text;
  }

  @guards.accessor('document.write')
  get text(): string { return this.#text; }
  set text(value: string) { this.#text = value; }
}

// The host derives this snapshot from verified identity and document scope.
const document = new Document();
requestFacts.set(document, { member: true, editor: true });
document.save('Draft');
requestFacts.delete(document);
try { document.save('Another draft'); }
catch (error) {
  if (error instanceof PermissionDeniedError) {
    // Host maps the stable reason into its own transport error.
    console.log(error.code, error.reason);
  }
}
```

## API

| Method | Semantics |
| --- | --- |
| `permissions.createGuards(policy, resolveContext)` | An isolated factory; the resolver receives only the actual receiver. |
| `guards.method(action, rule?)` | Authorizes each instance/static method invocation before its original body; preserves receiver, arguments and return value. |
| `guards.accessor(action, rule?)` | Protects all getter/setter functions present in the descriptor; use the same permission for both, or separate independently guarded read/write methods. |
| `guards.class(action, rule?)` | Adds a required policy decision for every explicitly guarded method/accessor of the same factory on that class and descendants (including inherited and static members). Multiple declarations are conjunctive. |
| `guards.require(receiver, action, rule?)` | Imperative check for a transaction, request boundary or other non-decorated operation. Class defaults do not apply to this explicit check. |
| `permissions.rules.all(...rules)`, `any(...rules)`, `not(rule)` | Copy and freeze a bounded rule tree; check it using the exact same policy evaluator as literal rules. |

Each rule narrows the existing action grant; it cannot grant an action independently. Unknown roles in rules deny even under negation. Malformed declarations (including empty or cyclical branches) throw on construction, and later changes to the caller's rule object cannot weaken an installed guard.

Every guarded call asks the trusted resolver for a fresh plain record (or null-prototype object) of explicit own boolean facts. Missing context, invalid receiver, invalid context, resolver failure or policy denial produces `PermissionDeniedError` before the body runs. The error exposes only `code = 'permission_denied'`, action, and reason: `missing_context`, `invalid_context`, `invalid_receiver`, `context_error`, `unknown_action`, `disabled`, `missing_grant`, or `condition_failed`. A successful async method returns its original Promise; authorization denial is synchronous (call inside an async function or try/catch when awaiting).

## Security boundary

- Class declarations constrain explicitly guarded operations; they do **not** prevent construction, protect unannotated members, ordinary fields, or automatically protect an undecorated override. Annotate each sensitive overriding method explicitly.
- Use private backing fields such as `#text` and guarded accessors/methods, not bare property annotations. Legacy field decorators cannot intercept field reads/writes. Do not mix multiple isolated factories on a class expecting one factory's class defaults to apply to another.
- A public SDK, decorated browser class, or client-provided role payload is not an authoritative permission grant. Only a trusted backend should resolve facts from authenticated identity and resource ownership/scope. Use request-scoped receivers or request-local context; do not share mutable authorization facts between concurrent requests.
- Recheck authorization in the authoritative transaction/operation for long-running work if the subject's rights or resource state may have changed after an await. Decorators check entry, not future changes.
- JavaScript reflection or untrusted code running in the same realm is not a security sandbox. Do not expose the resolver, private maps, original sensitive implementation, or credentials to clients. No platform-specific role definitions or credentials are provided by this feature.
