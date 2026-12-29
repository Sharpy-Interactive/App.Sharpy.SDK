import { sharpy, PermissionDeniedError } from '@sharpichka/sdk';
import type { RoleFacts } from '@sharpichka/sdk';

const policy = sharpy.permissions.create({
  roles: ['editor', 'member'],
  grants: { 'document.write': ['editor'], 'document.read': ['member'] },
});
const contexts = new WeakMap<object, RoleFacts<'editor' | 'member'>>();
const guards = sharpy.permissions.createGuards(policy, receiver => contexts.get(receiver));

@guards.class('document.read')
class Document {
  #value = '';
  @guards.method('document.write', sharpy.permissions.rules.all('editor', 'member'))
  update(value: string) { this.#value = value; return this.#value; }
  @guards.accessor('document.read')
  get value() { return this.#value; }
  set value(value: string) { this.#value = value; }
  @guards.method('document.read')
  static async getVersion(): Promise<number> { return 1; }
  // @ts-expect-error unknown action
  @guards.method('document.delete')
  remove() {}
  // @ts-expect-error unknown role
  @guards.method('document.read', 'owner')
  invalidRole() {}
  // @ts-expect-error plain fields do not have a guarded accessor descriptor
  @guards.accessor('document.read')
  raw = '';
}
const document = new Document();
// @ts-expect-error no caller-provided authorization context
document.update('x', { editor: true });
const value: string = document.update('y');
const version: Promise<number> = Document.getVersion();
void [value, version, PermissionDeniedError];
