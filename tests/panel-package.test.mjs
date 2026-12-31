import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import { MAX_PANEL_METADATA_BYTES, PANEL_PACKAGE_FILES, panelLocale, parsePanelPackageMetadata } from '@sharpichka/sdk/panel-package';

const sha256=value=>createHash('sha256').update(value,'utf8').digest('hex');
function fixture(overrides={},artifactOverrides={}){
  const manifest={
    schemaVersion:1,id:'my-fork',version:'1.0.0',title:{ru:'Тест',en:'Demo','en-US':'Regional demo'},
    description:{en:'Demo panel'},sdkVersion:'1',runtimeKind:'hosted-worker-v1',entrypoint:'dist/panel.js',
    permissions:['ui:locale:read'],runtime:{network:{images:[],media:[],http:[]},panelHeights:{list:360,grid:560}},
    sdkPackageVersion:'0.11.0',...overrides,
  };
  const manifestText=JSON.stringify(manifest),source='self.onmessage = () => {};';
  const manifestSha256=sha256(manifestText),sourceSha256=sha256(source),size=Buffer.byteLength(source);
  const artifact={
    schemaVersion:1,id:manifest.id,version:manifest.version,sdkPackageVersion:manifest.sdkPackageVersion,
    kind:'hosted-worker-v1',entrypoint:'dist/panel.js',size,sourceSha256,manifestSha256,
    files:[
      {path:'sharpy.panel.json',mime:'application/json',size:Buffer.byteLength(manifestText),sha256:manifestSha256},
      {path:'dist/panel.js',mime:'text/javascript',size,sha256:sourceSha256},
    ],
    ...artifactOverrides,
  };
  return [manifestText,JSON.stringify(artifact)];
}

test('reads exact standalone package metadata; official IDs and declared scopes are not host grants',()=>{
  const parsed=parsePanelPackageMetadata(...fixture({id:'sharpy-official',author:'unverified claimant',permissions:['arbitrary:declared:scope']}));
  assert.equal(parsed.id,'sharpy-official');
  assert.deepEqual(parsed.permissions,['arbitrary:declared:scope']);
  assert.ok(!Object.hasOwn(parsed,'author'));assert.ok(!Object.hasOwn(parsed,'grants'));
  assert.ok(!Object.hasOwn(parsed,'verified'));
  assert.equal(panelLocale(parsed.title,'ru-RU'),'Тест');
  assert.equal(panelLocale(parsed.title,'EN-us'),'Regional demo');
  assert.equal(panelLocale(parsed.title,'__proto__'),'Demo');
  assert.equal(panelLocale(parsed.title,'constructor'),'Demo');
  assert.equal(panelLocale({ru:'Тест'},'en'),'Тест');
  assert.deepEqual(PANEL_PACKAGE_FILES,['sharpy.panel.json','artifact.json','panel.js']);
  assert(Object.isFrozen(PANEL_PACKAGE_FILES));
});

test('partition and locale bounds, exact metadata, identifiers and heights',()=>{
  const partitioned=parsePanelPackageMetadata(...fixture({
    permissions:['a','b'],requiredPermissions:['a'],optionalPermissions:['b'],
  }));
  assert.deepEqual(partitioned.permissions,['a','b']);
  assert.deepEqual(partitioned.requiredPermissions,['a']);
  assert.deepEqual(partitioned.optionalPermissions,['b']);
  const legacy=parsePanelPackageMetadata(...fixture());
  assert.equal(Object.hasOwn(legacy,'requiredPermissions'),false);
  assert.equal(Object.hasOwn(legacy,'optionalPermissions'),false);
  const optionalOnly=parsePanelPackageMetadata(...fixture({permissions:['b'],optionalPermissions:['b']}));
  assert.deepEqual(optionalOnly.requiredPermissions,[]);
  assert.deepEqual(optionalOnly.optionalPermissions,['b']);
  const invalid=[
    {id:'../bad'},{scopeGrant:true},{permissions:['duplicate','duplicate']},
    {permissions:['a','b'],requiredPermissions:['a'],optionalPermissions:['a']},
    {permissions:['a'],optionalPermissions:['b']},{permissions:['a'],requiredPermissions:null,optionalPermissions:['a']},{title:{'en-US':'One','en-us':'Two'}},
    {title:{'en':'x'.repeat(81)}},{entrypoint:'runtime.js'},
    {runtime:{network:{},panelHeights:{list:199,grid:720}}},
  ];
  for(const override of invalid)assert.throws(()=>parsePanelPackageMetadata(...fixture(override)));
});

test('rejects artifact mismatch, wrong sizes, duplicate/empty file inventory, unsafe JSON and oversize inputs',()=>{
  const [manifest,artifact]=fixture();
  const valid=JSON.parse(artifact);
  for(const change of [
    {id:'other'},{version:'1.0.1'},{sdkPackageVersion:'0.10.0'},
    {sourceSha256:'not-a-sha'},{size:0},{size:256*1024+1},
    {files:[valid.files[0],valid.files[0]]},
    {files:[{...valid.files[0],size:valid.files[0].size+1},valid.files[1]]},
    {files:[{...valid.files[0],private:true},valid.files[1]]},
  ])assert.throws(()=>parsePanelPackageMetadata(manifest,JSON.stringify({...valid,...change})));
  assert.throws(()=>parsePanelPackageMetadata('x'.repeat(MAX_PANEL_METADATA_BYTES+1),artifact),/invalid_panel_metadata/);
  assert.throws(()=>parsePanelPackageMetadata(manifest.replace('"images":[]','"__proto__":{},"images":[]'),artifact),/invalid_panel_metadata/);
  assert.throws(()=>parsePanelPackageMetadata('not JSON',artifact),/invalid_panel_metadata/);
});

test('digest syntax is metadata only; host must verify source and manifest bytes, scopes and network',()=>{
  const [manifest,artifact]=fixture({runtime:{network:{http:['unverified']},panelHeights:{list:360,grid:560}}});
  const declared=JSON.parse(artifact),fake='b'.repeat(64);
  declared.manifestSha256=fake;declared.files[0].sha256=fake;
  const parsed=parsePanelPackageMetadata(manifest,JSON.stringify(declared));
  assert.equal(parsed.manifestSha256,fake);
  assert.notEqual(parsed.manifestSha256,sha256(manifest));
  assert.deepEqual(parsed.network,{http:['unverified']});
});
