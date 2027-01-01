import { copyJson, exact, record } from './core.js';

/** Portable panel package v1 metadata only. The parser does NOT verify file
 * digests, execute source, establish authorship, grant permission or approve
 * network destinations. Host validation and review remain authoritative. */
export const MAX_PANEL_METADATA_BYTES = 64 * 1024;
export const PANEL_PACKAGE_FILES = Object.freeze(['sharpy.panel.json', 'artifact.json', 'panel.js'] as const);
const digest = /^[a-f0-9]{64}$/;
const version = /^(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})$/;
const localeKey = /^[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})?$/;

function text(value: unknown, maximum: number): value is string {
  return typeof value === 'string' && value === value.trim() && value.length > 0 &&
    value.length <= maximum && !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value);
}
function localized(value: unknown, maximum: number): value is Record<string, string> {
  const item = record(value);
  if (!item) return false;
  const entries = Object.entries(item);
  return entries.length > 0 && entries.length <= 32 &&
    new Set(entries.map(([key]) => key.toLowerCase())).size === entries.length &&
    entries.every(([key, data]) => localeKey.test(key) && text(data, maximum));
}
function list(value: unknown): value is string[] {
  return Array.isArray(value) && value.length <= 64 &&
    value.every(item => text(item, 100)) && new Set(value).size === value.length;
}
function safeJson(source: string): unknown {
  if (typeof source !== 'string' || source.length === 0 || source.length > MAX_PANEL_METADATA_BYTES ||
      new TextEncoder().encode(source).length > MAX_PANEL_METADATA_BYTES) throw new Error('invalid_panel_metadata');
  try {
    return copyJson(JSON.parse(source), MAX_PANEL_METADATA_BYTES);
  } catch {
    // Do not leak arbitrary input or parser excerpts to callers.
    throw new Error('invalid_panel_metadata');
  }
}

/** Deterministic locale fallback; never look up inherited object properties. */
export function panelLocale(value: Record<string, string>, requested: string): string {
  if (!localized(value, 1500) || typeof requested !== 'string' || requested.length > 32) {
    throw new Error('invalid_panel_locale');
  }
  const entries = Object.entries(value);
  const key = requested.toLowerCase();
  const translation = (name: string) => entries.find(([locale]) => locale.toLowerCase() === name)?.[1];
  return translation(key) ?? translation(key.split('-')[0]!) ??
    translation('en') ?? translation('ru') ?? entries[0]![1];
}

export type PortablePanelMetadata = {
  id: string;
  version: string;
  title: Record<string, string>;
  description: Record<string, string>;
  permissions: string[];
  /** Declarative partition only; neither list is an effective grant. */
  requiredPermissions?: string[];
  optionalPermissions?: string[];
  sensitiveRationales: unknown;
  network: unknown;
  panelHeights: { list: number; grid: number };
  sdkPackageVersion: string;
  manifestSha256: string;
  sourceSha256: string;
  manifestSize: number;
  sourceSize: number;
};

export function parsePanelPackageMetadata(manifestText: string, artifactText: string): PortablePanelMetadata {
  const manifest = record(safeJson(manifestText));
  const artifact = record(safeJson(artifactText));
  const moduleFields = [
    'schemaVersion', 'id', 'version', 'title', 'description', 'sdkVersion',
    'runtimeKind', 'entrypoint', 'permissions', 'runtime', 'sdkPackageVersion',
  ];
  if (!manifest || !exact(manifest, moduleFields, [
      'requiredPermissions', 'optionalPermissions', 'sensitiveRationales', 'author',
    ]) || manifest['schemaVersion'] !== 1 || typeof manifest['id'] !== 'string' ||
      !/^[a-z0-9][a-z0-9_-]{1,79}$/.test(manifest['id']) ||
      typeof manifest['version'] !== 'string' || !version.test(manifest['version']) ||
      manifest['sdkVersion'] !== '1' || manifest['runtimeKind'] !== 'hosted-worker-v1' ||
      manifest['entrypoint'] !== 'dist/panel.js' || typeof manifest['sdkPackageVersion'] !== 'string' ||
      !version.test(manifest['sdkPackageVersion']) || !localized(manifest['title'], 80) ||
      !localized(manifest['description'], 1500) || !list(manifest['permissions']) ||
      (manifest['author'] !== undefined && !text(manifest['author'], 128))) {
    throw new Error('invalid_panel_manifest');
  }

  const permissions = manifest['permissions'];
  let partition: Pick<PortablePanelMetadata, 'requiredPermissions' | 'optionalPermissions'> = {};
  if (manifest['requiredPermissions'] !== undefined || manifest['optionalPermissions'] !== undefined) {
    const required = manifest['requiredPermissions'] === undefined ? [] : manifest['requiredPermissions'];
    const optional = manifest['optionalPermissions'] === undefined ? [] : manifest['optionalPermissions'];
    if (!list(required) || !list(optional)) throw new Error('invalid_panel_scope_partition');
    const combined = [...required, ...optional];
    if (combined.length !== permissions.length || new Set(combined).size !== permissions.length ||
        !combined.every(scope => permissions.includes(scope))) throw new Error('invalid_panel_scope_partition');
    partition = { requiredPermissions: required, optionalPermissions: optional };
  }

  const runtime = record(manifest['runtime']);
  const heights = record(runtime?.['panelHeights']);
  if (!runtime || !exact(runtime, ['network', 'panelHeights']) || !heights ||
      !exact(heights, ['list', 'grid'])) throw new Error('invalid_panel_runtime');
  const validHeight = (value: unknown): value is number =>
    typeof value === 'number' && Number.isInteger(value) && value >= 200 && value <= 720;
  if (!validHeight(heights['list']) || !validHeight(heights['grid'])) throw new Error('invalid_panel_heights');

  const artifactFields = [
    'schemaVersion', 'id', 'version', 'sdkPackageVersion', 'kind', 'entrypoint',
    'size', 'sourceSha256', 'manifestSha256', 'files',
  ];
  if (!artifact || !exact(artifact, artifactFields) || artifact['schemaVersion'] !== 1 ||
      artifact['id'] !== manifest['id'] || artifact['version'] !== manifest['version'] ||
      artifact['sdkPackageVersion'] !== manifest['sdkPackageVersion'] ||
      artifact['kind'] !== 'hosted-worker-v1' || artifact['entrypoint'] !== 'dist/panel.js' ||
      typeof artifact['manifestSha256'] !== 'string' || !digest.test(artifact['manifestSha256']) ||
      typeof artifact['sourceSha256'] !== 'string' || !digest.test(artifact['sourceSha256']) ||
      typeof artifact['size'] !== 'number' || !Number.isInteger(artifact['size']) ||
      artifact['size'] < 1 || artifact['size'] > 256 * 1024 ||
      !Array.isArray(artifact['files']) || artifact['files'].length !== 2) throw new Error('invalid_panel_artifact');

  const manifestSize = new TextEncoder().encode(manifestText).length;
  const expectedFiles = [
    { path: 'sharpy.panel.json', mime: 'application/json', size: manifestSize, sha256: artifact['manifestSha256'] },
    { path: 'dist/panel.js', mime: 'text/javascript', size: artifact['size'], sha256: artifact['sourceSha256'] },
  ];
  const actualFiles = artifact['files'];
  if (!expectedFiles.every(expected => actualFiles.filter(value => {
    const file = record(value);
    return file && exact(file, Object.keys(expected)) &&
      Object.entries(expected).every(([key, data]) => file[key] === data);
  }).length === 1)) throw new Error('invalid_panel_artifact_files');

  return {
    id: manifest['id'], version: manifest['version'], title: manifest['title'],
    description: manifest['description'], permissions, ...partition,
    sensitiveRationales: manifest['sensitiveRationales'] ?? [],
    network: runtime['network'], panelHeights: { list: heights['list'], grid: heights['grid'] },
    sdkPackageVersion: manifest['sdkPackageVersion'], manifestSha256: artifact['manifestSha256'],
    sourceSha256: artifact['sourceSha256'], manifestSize, sourceSize: artifact['size'],
  };
}
