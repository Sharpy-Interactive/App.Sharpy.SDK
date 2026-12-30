import {readdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const source=JSON.parse(await readFile('SOURCE.json','utf8'));
const files={};
for(const name of (await readdir('src',{recursive:true,withFileTypes:true})).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){
  if(name.isDirectory())continue;
  assert(name.isFile());
  const path=name.parentPath.replaceAll('\\','/')+'/'+name.name;
  files[path]=createHash('sha256').update(await readFile(path)).digest('hex');
}
if(process.argv[2]==='--write'){
  await writeFile('SOURCE.json',JSON.stringify({...source,files},null,2)+'\n');
}else assert.deepEqual(files,source.files);
