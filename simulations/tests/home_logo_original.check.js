// Checks of the existing index.html logo animation against its own comments.
const A=1,B=0.018, div=[0.16,0.13,0.11,0.09,0.07,0.05,0.04];
const n=div.map(d=>A+B/d); console.log('Cauchy indices red→violet:',n.map(x=>x.toFixed(4)).join(' '));
console.log('index range',(n[6]-n[0]).toFixed(3),' (real glasses: about 0.01–0.07 across the visible; n from 1.45 to 1.9)');
// what Snell would give for a 60° prism at 50° incidence with those indices
const Aang=Math.PI/3,i=50*Math.PI/180;
const dev=n.map(x=>{const r1=Math.asin(Math.sin(i)/x),r2=Aang-r1,s=x*Math.sin(r2);return s>1?NaN:(i+Math.asin(s)-Aang)*180/Math.PI});
console.log('Snell deviations (deg) for those indices:',dev.map(x=>x.toFixed(1)).join(' '));
console.log('code draws rays at equal steps:',div.map((_,k)=>((-0.35+k/6*0.7)*180/Math.PI).toFixed(1)).join(' '),'deg (not from Snell)');
console.log('successive Snell gaps:',dev.slice(1).map((x,k)=>(x-dev[k]).toFixed(1)).join(' '),' vs equal gap 6.7');
const f=[220,277,330,392,494,587,698];console.log('sound: top/bottom pitch ratio',(f[6]/f[0]).toFixed(2),'; visible light 700→400 nm ratio',(700/400).toFixed(2));
console.log('light transposed 40 octaves down: 700 nm →',(299792458/700e-9/2**40).toFixed(1),'Hz, 400 nm →',(299792458/400e-9/2**40).toFixed(1),'Hz');
console.log('clock: logoT += 0.016 per frame → intro lasts',(4.9/0.016/60).toFixed(1),'s at 60 Hz,',(4.9/0.016/120).toFixed(1),'s at 120 Hz');
console.log('breath period π² =',(Math.PI**2).toFixed(2),'s; wave lag sign: higher n arrives later →',n[6]>n[0]?'violet lags red (correct for normal dispersion)':'wrong');
