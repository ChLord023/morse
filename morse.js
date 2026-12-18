export const MORSE = Object.fromEntries(Object.entries({
 A:'.-',B:'-...',C:'-.-.',D:'-..',E:'.',F:'..-.',G:'--.',H:'....',I:'..',J:'.---',K:'-.-',L:'.-..',M:'--',N:'-.',O:'---',P:'.--.',Q:'--.-',R:'.-.',S:'...',T:'-',U:'..-',V:'...-',W:'.--',X:'-..-',Y:'-.--',Z:'--..',
 0:'-----',1:'.----',2:'..---',3:'...--',4:'....-',5:'.....',6:'-....',7:'--...',8:'---..',9:'----.', '.':'.-.-.-',',':'--..--','?':'..--..','/':'-..-.','!':'-.-.--','=':'-...-'
}).map(([letter,code])=>[code,letter]));
export class Decoder{
 constructor(unit=200,onChange=()=>{}){this.unit=unit;this.onChange=onChange;this.text='';this.code='';this.downAt=null;this.lastUp=null;this.wordDone=true;}
 tick(t){if(this.downAt!==null||this.lastUp===null)return;let changed=false;const elapsed=t-this.lastUp;if(elapsed>=3*this.unit&&this.code){this.text+=MORSE[this.code]||'�';this.code='';changed=true;}if(elapsed>=7*this.unit&&!this.wordDone){if(this.text&&!this.text.endsWith(' '))this.text+=' ';this.wordDone=true;changed=true;}if(changed)this.onChange();}
 press(t){if(this.downAt!==null)return;this.tick(t);this.downAt=t;this.onChange();}
 release(t){if(this.downAt===null)return;const duration=t-this.downAt;this.downAt=null;if(duration>=Math.max(40,this.unit*.22)){this.code+=duration<2*this.unit?'.':'-';this.lastUp=t;this.wordDone=false;}this.onChange();}
 cancel(){this.downAt=null;this.onChange();}
 clear(){this.text='';this.code='';this.downAt=null;this.lastUp=null;this.wordDone=true;this.onChange();}
 undo(){if(this.code)this.code=this.code.slice(0,-1);else this.text=this.text.trimEnd().slice(0,-1);this.onChange();}
}
export function feature(lm,aspect=1){
 const palm=lm[9],wrist=lm[0],tip=lm[8];
 const scale=Math.hypot((palm.x-wrist.x)*aspect,palm.y-wrist.y);
 if(scale<.02)return null;
 return [(tip.x-palm.x)*aspect/scale,(tip.y-palm.y)/scale];
}
export function projection(point,up,down){const v=down.map((n,i)=>n-up[i]);const den=v.reduce((s,n)=>s+n*n,0);return den<.0064?null:v.reduce((s,n,i)=>s+n*(point[i]-up[i]),0)/den;}
