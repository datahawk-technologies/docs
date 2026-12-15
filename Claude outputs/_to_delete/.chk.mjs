import {compile} from '@mdx-js/mdx'; import fs from 'fs';
for (const f of process.argv.slice(2)) { const s=fs.readFileSync(f,'utf8').replace(/^---[\s\S]*?---/,''); try{await compile(s); console.log('OK',f)}catch(e){console.log('ERR',f,e.message)} }
