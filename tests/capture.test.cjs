const {test}=require('node:test');const assert=require('node:assert/strict');
const {requestCapture,stopCapture}=require('../lib/capture.ts');
test('capture is never requested until requestCapture is called',async()=>{let calls=0;const stream={};const devices={getDisplayMedia:async options=>{calls++;assert.equal(options.audio,false);return stream;}};assert.equal(calls,0);assert.equal(await requestCapture(devices),stream);assert.equal(calls,1);});
test('permission rejection is propagated without retrying or capturing another source',async()=>{let calls=0;await assert.rejects(requestCapture({getDisplayMedia:async()=>{calls++;throw new Error('Permission denied');}}),/Permission denied/);assert.equal(calls,1);});
test('unsupported capture gives an actionable error',async()=>{await assert.rejects(requestCapture(undefined),/Electron/);});
test('stop instantly stops every video and audio track',()=>{let stops=0;stopCapture({getTracks:()=>[{stop:()=>stops++},{stop:()=>stops++}]});assert.equal(stops,2);stopCapture(null);});
