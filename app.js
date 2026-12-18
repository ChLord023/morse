import {MORSE,Decoder,feature,projection} from './morse.js';
const $=id=>document.getElementById(id);
const video=$('video'),canvas=$('overlay'),ctx=canvas.getContext('2d');
let landmarker=null,loading=null,stream=null,active=false,busy=false,facing='environment',raf=0,lastVideo=-1,lastFrame=0,lastSeen=0,frames=0,frameStart=0;
let up=null,down=null,cal=null,ready=false,score=null,pending=null,pressed=false,source=null,manualPointer=null,demo=false,demoToken=0,audioCtx=null,osc=null,gain=null,tracking=false;
const decoder=new Decoder(200,render);
function render(){
 $('signal').textContent=decoder.code?decoder.code.replaceAll('.','·').replaceAll('-','−'):'—';
 $('candidate').textContent=decoder.code?(MORSE[decoder.code]?'可能字母：'+MORSE[decoder.code]:'等待更多訊號'):'等待輸入';
 if($('output').value!==decoder.text)$('output').value=decoder.text;
}
function status(message,type=''){$('statusText').textContent=message;$('status').className='status '+type;}
function notice(message){$('notice').textContent=message;}
function setupAudio(){if(!$('sound').checked)return;try{audioCtx??=new (window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});}catch{}}
function tone(on){if(!on){if(osc){try{osc.stop();}catch{}osc=null;gain=null;}return;}if(!$('sound').checked||!audioCtx||audioCtx.state!=='running'||osc)return;try{osc=audioCtx.createOscillator();gain=audioCtx.createGain();osc.frequency.value=650;gain.gain.value=.055;osc.connect(gain).connect(audioCtx.destination);osc.start();}catch{}}
function begin(kind,t){if(source)return false;source=kind;decoder.press(t);tone(true);$('manual').classList.toggle('active',kind==='manual');return true;}
function end(kind,t,cancel=false){if(source!==kind)return;source=null;if(cancel)decoder.cancel();else decoder.release(t);tone(false);$('manual').classList.remove('active');}
function manualStart(e){if(demo||source||e.button>0)return;e.preventDefault();setupAudio();if(begin('manual',performance.now())){manualPointer=e.pointerId;$('manual').setPointerCapture(e.pointerId);}}
$('manual').addEventListener('pointerdown',manualStart);
for(const event of ['pointerup','pointercancel','lostpointercapture'])$('manual').addEventListener(event,e=>{if(e.pointerId===manualPointer){manualPointer=null;end('manual',performance.now(),event!=='pointerup');}});
let space=false;
window.addEventListener('keydown',e=>{if(e.code!=='Space'||e.repeat||demo||/^(INPUT|TEXTAREA|BUTTON|SUMMARY|SELECT)$/.test(e.target.tagName))return;e.preventDefault();setupAudio();space=begin('manual',performance.now());});
window.addEventListener('keyup',e=>{if(e.code==='Space'&&space){space=false;e.preventDefault();end('manual',performance.now());}});
window.addEventListener('blur',()=>{space=false;manualPointer=null;end('manual',performance.now(),true);});
$('sound').onchange=()=>{if(!$('sound').checked)tone(false);else setupAudio();};
$('output').addEventListener('input',()=>{decoder.text=$('output').value;});
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('output').value);notice('已複製解碼文字。');}catch{$('output').select();notice('已選取文字，請使用系統複製功能。');}};
$('undo').onclick=()=>decoder.undo();
$('clear').onclick=()=>{cancelDemo();if(source)end(source,performance.now(),true);decoder.clear();};
function updateUnit(){decoder.unit=+$('unit').value;$('unitValue').textContent=decoder.unit+' ms';$('timing').textContent='長按 ≥ '+2*decoder.unit+' ms ・ 字母間隔 '+3*decoder.unit+' ms ・ 單字間隔 '+7*decoder.unit+' ms';}
$('unit').oninput=updateUnit;updateUnit();
function cancelDemo(){demoToken++;demo=false;$('demo').textContent='播放 SOS 範例';$('unit').disabled=false;end('demo',performance.now(),true);ready=false;}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
$('demo').onclick=async()=>{if(demo){cancelDemo();return;}if(source)return;setupAudio();demo=true;const token=++demoToken;$('demo').textContent='停止範例';$('unit').disabled=true;decoder.clear();const u=decoder.unit;for(const letter of ['...','---','...']){for(let i=0;i<letter.length;i++){if(token!==demoToken)return;begin('demo',performance.now());await sleep((letter[i]==='.'?1:3)*u);if(token!==demoToken)return;end('demo',performance.now());await sleep((i===letter.length-1?3.2:1)*u);} }if(token===demoToken){decoder.tick(performance.now());cancelDemo();}};
for(const [code,letter] of Object.entries(MORSE).sort((a,b)=>'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,?/!='.indexOf(a[1])-'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,?/!='.indexOf(b[1]))){const el=document.createElement('div');el.className='letter';const l=document.createElement('b'),c=document.createElement('code');l.textContent=letter;c.textContent=code.replaceAll('.','·').replaceAll('-','−');el.append(l,c);$('alphabet').append(el);}
async function getModel(){
 if(landmarker)return landmarker;
 if(!loading)loading=(async()=>{const version='0.10.21';const {FilesetResolver,HandLandmarker}=await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@'+version+'/+esm');const files=await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@'+version+'/wasm');return await HandLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',delegate:'CPU'},runningMode:'VIDEO',numHands:1,minHandDetectionConfidence:.55,minHandPresenceConfidence:.55,minTrackingConfidence:.55});})();
 try{landmarker=await loading;return landmarker;}catch(err){loading=null;throw err;}
}
function controls(){ $('start').disabled=active||busy;$('flip').disabled=!active||busy;$('stop').disabled=!active||busy;$('calUp').disabled=!active||!!cal;$('calDown').disabled=!active||!!cal||!up;$('resetCal').disabled=!active||(!up&&!down&&!cal);}
async function startCamera(){
 if(busy||active)return;
 if(!navigator.mediaDevices?.getUserMedia){status('鏡頭不可用','err');notice('請使用 HTTPS 網址或 localhost，並在 Safari / Chrome 中開啟。');return;}
 busy=true;controls();status('等待允許鏡頭');notice('請允許鏡頭權限。');setupAudio();
 try{
 stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:facing},width:{ideal:640},height:{ideal:480},frameRate:{ideal:30}},audio:false});
 video.srcObject=stream;await video.play();$('placeholder').hidden=true;$('liveLabel').hidden=false;$('stage').classList.toggle('mirror',(stream.getVideoTracks()[0].getSettings().facingMode||facing)==='user');
 status('載入辨識模型');notice('首次啟動需下載辨識模型，請稍候。');
 await getModel();active=true;lastVideo=-1;lastFrame=0;lastSeen=0;frames=0;frameStart=performance.now();
 status('鏡頭運作中','on');notice('先固定手機與手掌，從側面拍攝，再依序校準抬起和按下。');raf=requestAnimationFrame(loop);
 }catch(err){console.error(err);stopCamera();status('啟動失敗','err');notice(err.name==='NotAllowedError'?'鏡頭權限被拒絕，請在瀏覽器設定允許鏡頭。':err.name==='NotReadableError'?'鏡頭可能被其他 App 使用，請關閉後重試。':'無法啟動鏡頭或下載模型。請確認網路、鏡頭權限及瀏覽器支援，再重試。');}
 finally{busy=false;controls();}
}
function stopCamera(){
 active=false;cancelAnimationFrame(raf);stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;ctx.clearRect(0,0,canvas.width,canvas.height);$('placeholder').hidden=false;$('liveLabel').hidden=true;$('fps').textContent='等待畫面';resetCalibration();status('鏡頭未啟動');controls();
}
$('start').onclick=startCamera;$('stop').onclick=()=>{stopCamera();notice('鏡頭已停止。');};
$('flip').onclick=async()=>{if(!active)return;stopCamera();facing=facing==='environment'?'user':'environment';await startCamera();};
function resetCalibration(){cal=null;up=null;down=null;ready=false;score=null;pending=null;pressed=false;end('camera',performance.now(),true);$('calOverlay').hidden=true;$('calStatus').textContent='尚未校準';$('modeTag').textContent='手動測試可用';$('meterFill').style.width='0%';$('pressState').textContent='等待校準';controls();}
$('resetCal').onclick=()=>{resetCalibration();notice('已重設校準，請重新校準兩個姿勢。');};
function startCal(kind){
 if(!active||cal||demo)return;
 if(kind==='up'){up=null;down=null;}else down=null;
 ready=false;score=null;pending=null;pressed=false;end('camera',performance.now(),true);
 cal={kind,start:performance.now(),samples:[]};$('calOverlay').hidden=false;$('calTitle').textContent=kind==='up'?'抬起食指，保持不動':'食指按住桌面，保持不動';$('calTime').textContent='2';$('calStatus').textContent='校準中';controls();
}
$('calUp').onclick=()=>startCal('up');$('calDown').onclick=()=>startCal('down');
function median(a){const s=[...a].sort((a,b)=>a-b);return s[Math.floor(s.length/2)];}
function calibration(now,f){
 if(!cal)return;
 const elapsed=now-cal.start;$('calTime').textContent=String(Math.max(1,Math.ceil((2000-elapsed)/1000)));
 if(elapsed>=950&&elapsed<2000&&f)cal.samples.push(f);
 if(elapsed<2000)return;
 const {kind,samples}=cal;cal=null;$('calOverlay').hidden=true;
 if(samples.length<5){notice('校準失敗：取樣不足，請確保完整手掌和食指在畫面中。');$('calStatus').textContent=up?'已校準抬起':'尚未校準';controls();return;}
 const point=[median(samples.map(s=>s[0])),median(samples.map(s=>s[1]))];
 if(kind==='up'){up=point;$('calStatus').textContent='已校準抬起';notice('抬起校準完成，請再校準按住桌面的姿勢。');}
 else if(projection(point,up,point)===null){notice('兩個姿勢差異太小，請從側面拍攝，抬高食指後重新校準。');$('calStatus').textContent='請重試按下';}
 else{down=point;$('calStatus').textContent='校準完成';$('modeTag').textContent='視覺辨識模式';notice('校準完成！先抬起食指，再開始敲擊。');}
 controls();
}
const edges=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[17,0]];
function draw(lm){
 const w=video.videoWidth,h=video.videoHeight;if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 ctx.clearRect(0,0,w,h);if(!lm)return;ctx.strokeStyle='#7de1c4';ctx.lineWidth=2.3;
 for(const [a,b] of edges){ctx.beginPath();ctx.moveTo(lm[a].x*w,lm[a].y*h);ctx.lineTo(lm[b].x*w,lm[b].y*h);ctx.stroke();}
 for(let i=0;i<lm.length;i++){ctx.beginPath();ctx.arc(lm[i].x*w,lm[i].y*h,i===8?7:3,0,Math.PI*2);ctx.fillStyle=i===8?(pressed?'#ffbd81':'#7de1c4'):'#e8fff8';ctx.fill();}
}
function lost(now){if(now-lastSeen>230){ready=false;score=null;pending=null;pressed=false;end('camera',now,true);$('meterFill').style.width='0%';$('pressState').textContent=down?'追蹤中斷':'等待校準';}}
function detect(now,f){
 if(cal||!up||!down||demo||source==='manual'){ready=false;pending=null;return;}
 if(!f){lost(now);return;}
 const raw=projection(f,up,down);if(raw===null)return;
 score=score===null?raw:score*.25+raw*.75;
 $('meterFill').style.width=Math.round(Math.max(0,Math.min(1,score))*100)+'%';
 if(!ready){if(score<.34){ready=true;pressed=false;pending=null;}else{$('pressState').textContent='請先抬起';return;}}
 const proposed=pressed?score>.34:score>.62;
 if(proposed===pressed){pending=null;}else if(!pending||pending.value!==proposed){pending={value:proposed,time:now};}else if(now-pending.time>=30){const when=pending.time;pressed=proposed;pending=null;if(pressed){if(!begin('camera',when)){pressed=false;ready=false;}}else{end('camera',when);}}
 $('pressState').textContent=pressed?'按下':'抬起';
}
function loop(now){
 if(!active)return;raf=requestAnimationFrame(loop);
 if(video.readyState<2||video.currentTime===lastVideo||now-lastFrame<30){lost(now);return;}
 lastVideo=video.currentTime;lastFrame=now;
 try{const result=landmarker.detectForVideo(video,now);const lm=result.landmarks?.[0];const f=lm?feature(lm,video.videoWidth/video.videoHeight):null;tracking=!!f;if(f){lastSeen=now;}else lost(now);$('tracking').textContent=tracking?'已追蹤食指':'尋找手部';$('trackDot').classList.toggle('on',tracking);if(cal)calibration(now,f);else detect(now,f);draw(lm);frames++;if(now-frameStart>=1000){$('fps').textContent=Math.round(frames*1000/(now-frameStart))+' FPS';frames=0;frameStart=now;}}
 catch(err){console.error(err);stopCamera();status('辨識中斷','err');notice('辨識引擎發生錯誤，請重新啟動鏡頭。');}
}
function clock(now){decoder.tick(now);$('duration').textContent=decoder.downAt!==null?Math.round(now-decoder.downAt)+' ms':'0 ms';$('gapFill').style.width=decoder.downAt===null&&decoder.code&&decoder.lastUp!==null?Math.max(0,Math.min(100,100*(now-decoder.lastUp)/(decoder.unit*3)))+'%':'0%';requestAnimationFrame(clock);}
requestAnimationFrame(clock);
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelDemo();if(source)end(source,performance.now(),true);if(active)stopCamera();}});
window.addEventListener('pagehide',()=>{stream?.getTracks().forEach(t=>t.stop());});
render();controls();
