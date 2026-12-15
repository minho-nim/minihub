import test from 'node:test'
import assert from 'node:assert/strict'
import {catalog,search,series} from './catalog.js'
import release from './version.json' with {type:'json'}
import pkg from './package.json' with {type:'json'}
test('버전과 도감 통계',()=>{
 assert.equal(pkg.version,release.version)
 assert.equal(series.length,release.series)
 assert.equal(new Set(catalog.map(r=>r.name)).size,release.characters)
 assert.equal(catalog.length,release.characters)
})
test('작품별 이름과 별칭 검색',()=>{
 for(const row of catalog)assert(search(row.name,row.series).includes(row))
 assert.equal(search('동숲').length,13)
 assert.equal(search('키티')[0].name,'헬로키티')
 assert.equal(search('#0025')[0].name,'피카츄')
 assert.equal(search('딸기토끼').length,0)
})
