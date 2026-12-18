import test from 'node:test';
import assert from 'node:assert/strict';
import {Decoder,projection,feature} from './morse.js';
test('SOS: dots, dashes, letter and word boundaries',()=>{
 const d=new Decoder(200);let t=100;
 for(const code of ['...','---','...']){for(const c of code){d.press(t);t+=c==='.'?200:600;d.release(t);t+=200;}t+=450;}
 d.tick(t);assert.equal(d.text,'SOS');d.tick(t+1500);assert.equal(d.text,'SOS ');d.tick(t+2000);assert.equal(d.text,'SOS ');
});
test('noise and cancelled press ignored',()=>{const d=new Decoder();d.press(100);d.release(130);d.press(300);d.cancel();d.tick(2000);assert.equal(d.text,'');});
test('threshold and unknown sequence',()=>{const d=new Decoder(200);d.press(0);d.release(400);d.tick(1000);assert.equal(d.text,'T');d.clear();for(let i=0;i<7;i++){d.press(i*300);d.release(i*300+100);}d.tick(3000);assert.equal(d.text,'�');});
test('calibration vector projection and minimum movement',()=>{assert.equal(projection([1,1],[0,0],[2,2]),.5);assert.equal(projection([0,0],[0,0],[.01,.01]),null);});
test('palm translation invariance',()=>{const p=Array.from({length:21},()=>({x:0,y:0}));p[9]={x:.2,y:.4};p[8]={x:.4,y:.6};const a=feature(p),b=feature(p.map(p=>({x:p.x+.2,y:p.y+.1})));assert.ok(a.every((x,i)=>Math.abs(x-b[i])<1e-9));});
