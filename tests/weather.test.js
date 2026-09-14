import test from 'node:test';
import assert from 'node:assert/strict';
import {observation,temperature,windText,isStale} from '../public/weather.js';
test('missing temperatures never become zero degrees',()=>{assert.equal(temperature(null,'F'),'—');assert.equal(temperature(0,'F'),'32');assert.equal(temperature(-40,'F'),'-40');assert.equal(temperature(NaN,'C'),'—');});
test('wind respects source units, direction and missing data',()=>{assert.equal(windText({wind:10,windUnit:'wmoUnit:m_s-1',direction:90},'F'),'E 22 mph');assert.equal(windText({wind:0,windUnit:'wmoUnit:km_h-1'},'F'),'Calm');assert.equal(windText({wind:null},'F'),'—');assert.equal(windText({wind:20,windUnit:'unknown'},'C'),'—');});
test('invalid and delayed observations are distinguished from current weather',()=>{assert.throws(()=>observation({properties:{}},'KSHV'));const o=observation({properties:{timestamp:'2026-09-14T00:00:00Z',temperature:{value:null}}},'KSHV');assert.equal(o.c,null);assert.equal(isStale(o,Date.parse('2026-09-14T01:00:00Z')),false);assert.equal(isStale(o,Date.parse('2026-09-14T03:00:00Z')),true);});
