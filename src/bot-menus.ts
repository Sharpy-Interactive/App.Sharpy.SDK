/** Provider adapters authenticate the actor. The application owns action tokens and grants. */
export interface MenuButton {
  label: string;
  token?: string;
  url?: string;
  webAppUrl?: string;
  style?: 'primary' | 'success' | 'danger';
}
export interface Menu {
  title: string;
  lines: string[];
  rows: MenuButton[][];
  table?: { headers: string[]; rows: string[][] };
}
export interface MenuPort<Actor> {
  handle(actor: Actor, command: string, arg?: string, token?: string): Promise<Menu>;
}
export interface MenuRequest<Actor> {
  actor: Actor;
  command: string;
  arg?: string | undefined;
  token?: string | undefined;
}
export class MenuDispatcher<Actor> {
  readonly #port: MenuPort<Actor>;
  constructor(port: MenuPort<Actor>) {
    if (typeof port?.handle !== 'function') throw new TypeError('invalid_menu_port');
    this.#port = port;
  }
  async dispatch(request: MenuRequest<Actor>): Promise<Menu> {
    return this.#port.handle(request.actor, request.command, request.arg ?? '', request.token);
  }
}
