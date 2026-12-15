import {mkdirSync,copyFileSync,writeFileSync} from 'node:fs'
mkdirSync('dist/docs',{recursive:true})
for(const file of ['swagger-ui.css','swagger-ui-bundle.js'])copyFileSync('node_modules/swagger-ui-dist/'+file,'dist/docs/'+file)
copyFileSync('docs/openapi.json','dist/docs/openapi.json')
writeFileSync('dist/docs/index.html',`<!doctype html><meta charset="utf-8"><title>Job Tracker API</title><link rel="stylesheet" href="swagger-ui.css"><div id="api"></div><script src="swagger-ui-bundle.js"></script><script>SwaggerUIBundle({url:'./openapi.json',dom_id:'#api',validatorUrl:null,${process.argv.includes('--demo')?'supportedSubmitMethods:[],':''}})</script>`)
