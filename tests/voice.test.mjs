import assert from 'node:assert/strict';
import {test} from 'node:test';
import '../v3/public/assets/voice51.js';
const V=globalThis.TGVoice;
test('resample speech to mono 16kHz with amplitude preserved',()=>{const c=Float32Array.from({length:48000},(_,i)=>Math.sin(i*.05)*.2);const out=V.prepare([c,c],48000);assert.equal(out.length,16000);assert.ok(out.some(x=>Math.abs(x)>.1));assert.ok(out.every(Number.isFinite))});
test('reject silence, empty, excessively long, invalid channels and sample rates',()=>{assert.throws(()=>V.prepare([new Float32Array(16000)],16000),/No audible/);assert.throws(()=>V.prepare([new Float32Array(1)],16000),/0.2 and 30/);assert.throws(()=>V.prepare([new Float32Array(16000*31)],16000),/0.2 and 30/);assert.throws(()=>V.prepare([new Float32Array(8000),new Float32Array(8001)],16000));assert.throws(()=>V.prepare([],0))});
test('language switching and precise browser failure instructions',()=>{assert.equal(V.language('hi-IN'),'hindi');assert.equal(V.language('ta-IN'),'tamil');assert.equal(V.language('auto'),null);assert.equal(V.language('or-IN'),null);assert.match(V.recognitionError('network'),/connect/);assert.match(V.recognitionError('not-allowed'),/permission denied/);assert.match(V.recognitionError('audio-capture'),/No microphone/)});
