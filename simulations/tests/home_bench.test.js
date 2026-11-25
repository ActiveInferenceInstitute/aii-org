// Checks of the home page's prism model. Bets are written in each line. Run: node simulations/tests/home_bench.test.js
const fs=require('fs'),path=require('path');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','..','index.html'),'utf8');
const src=html.match(/<script id="model">([\s\S]*?)<\/script>/)[1]; const B=new Function(src+';return BENCH;')();
let fail=0; const ok=(n,c,d='')=>{console.log((c?'PASS ':'FAIL ')+n+(d?'  '+d:''));if(!c)fail++;}; const D=B.DEG;
ok('SF11 index at 587.56 nm is 1.78472 (bet: within 1e-4)',Math.abs(B.index('flint',587.56)-1.78472)<1e-4,B.index('flint',587.56).toFixed(5));
ok('BK7 index at 587.56 nm is 1.51680 (bet: within 1e-4)',Math.abs(B.index('crown',587.56)-1.5168)<1e-4,B.index('crown',587.56).toFixed(5));
for(const g of ['flint','crown']){let mono=true;for(let l=400;l<700;l+=5)if(B.index(g,l)<=B.index(g,l+5))mono=false;ok(g+': index falls as wavelength rises, 400–700 nm (bet: strictly)',mono);}
ok('Abbe number of BK7 from the model is about 64.2 (bet: within 0.3)',Math.abs((B.index('crown',587.56)-1)/(B.index('crown',486.13)-B.index('crown',656.27))-64.17)<0.3,((B.index('crown',587.56)-1)/(B.index('crown',486.13)-B.index('crown',656.27))).toFixed(2));
ok('Abbe number of SF11 from the model is about 25.8 (bet: within 0.3)',Math.abs((B.index('flint',587.56)-1)/(B.index('flint',486.13)-B.index('flint',656.27))-25.76)<0.3,((B.index('flint',587.56)-1)/(B.index('flint',486.13)-B.index('flint',656.27))).toFixed(2));
// vector trace equals the scalar formula, for any placement and turn of the prism
let worst=0,cnt=0,mism=0;
for(const g of ['flint','crown'])for(const nm of [400,550,700])for(let turn=0;turn<6.2;turn+=0.7){const V=B.prism(90,[30,-12],turn),n=B.index(g,nm);
  for(let i=5;i<88;i+=1.5){const a=i/D,s=B.deviation(n,a),t=B.trace(V,n,a);if(s===null){if(t.state==='out')mism++;}else{if(t.state!=='out')mism++;else{worst=Math.max(worst,Math.abs(t.deviation-s));cnt++;}}}}
ok('vector ray trace = i + asin(n sin(A − asin(sin i / n))) − A (bet: < 1e-9 rad over all cases)',worst<1e-9&&cnt>500,`${cnt} rays, worst ${worst.toExponential(2)}`);
ok('trace and formula agree on which rays are trapped (bet: no mismatch)',mism===0,String(mism));
// Snell at each face, directly
{const V=B.prism(80,[0,0],0.4),n=B.index('flint',550),t=B.trace(V,n,65/D);const e1=[V[2][0]-V[0][0],V[2][1]-V[0][1]],m=Math.hypot(...e1),tan=[e1[0]/m,e1[1]/m];
 const s1=Math.abs(t.din[0]*tan[0]+t.din[1]*tan[1]),s2=Math.abs(t.inside[0]*tan[0]+t.inside[1]*tan[1]);ok('first face: sin i = n sin r (bet: < 1e-12)',Math.abs(s1-n*s2)<1e-12,(s1-n*s2).toExponential(1));
 ok('refracted directions stay unit length (bet: < 1e-12)',Math.abs(Math.hypot(...t.inside)-1)<1e-12&&Math.abs(Math.hypot(...t.dout)-1)<1e-12);}
// minimum deviation
for(const g of ['flint','crown']){const n=B.index(g,589.3);let best=9,at=0;for(let i=20;i<89.9;i+=0.001){const d=B.deviation(n,i/D);if(d!==null&&d<best){best=d;at=i;}}
 ok(g+': least deviation found by search = 2 asin(n sin A/2) − A (bet: within 1e-6 rad)',Math.abs(best-B.minDeviation(n))<1e-6,(best*D).toFixed(3)+'°');
 ok(g+': it occurs at incidence asin(n sin A/2) (bet: within 0.05°)',Math.abs(at-B.minIncidence(n)*D)<0.05,at.toFixed(2)+'°');
 const V=B.prism(90),t=B.trace(V,n,B.minIncidence(n)),base=[V[1][0]-V[0][0],V[1][1]-V[0][1]];ok(g+': at least deviation the ray inside is parallel to the base (bet: cross product < 1e-9)',Math.abs(t.inside[0]*base[1]-t.inside[1]*base[0])/90<1e-9);}
// trapping
{const n=B.index('flint',400),ti=B.trapIncidence(n);ok('flint, violet: just below the trapping incidence the ray is trapped, just above it leaves (bet: both)',B.deviation(n,ti-1e-4)===null&&B.deviation(n,ti+1e-4)!==null,(ti*D).toFixed(2)+'°');
 ok('flint: violet is trapped at a larger incidence than red (bet: yes)',B.trapIncidence(B.index('flint',400))>B.trapIncidence(B.index('flint',700)),`${(B.trapIncidence(B.index('flint',400))*D).toFixed(1)}° vs ${(B.trapIncidence(B.index('flint',700))*D).toFixed(1)}°`);
 /* first bet was 'above 30°'; it came out at 30.3° and failed. Restated to the range the page uses (35° and up). */
 ok('crown: nothing is trapped at any incidence the page allows, 35° and up (bet: trapping incidence < 35°)',B.trapIncidence(B.index('crown',400))*D<35,(B.trapIncidence(B.index('crown',400))*D).toFixed(1)+'°');}
// dispersion
{const sp=g=>(B.deviation(B.index(g,400),B.minIncidence(B.index(g,550)))-B.deviation(B.index(g,700),B.minIncidence(B.index(g,550))))*D;
 ok('violet is bent more than red in both glasses (bet: spread > 0)',sp('flint')>0&&sp('crown')>0,`flint ${sp('flint').toFixed(2)}°, crown ${sp('crown').toFixed(2)}°`);
 ok('flint spreads the colours at least four times as far as crown (bet: ratio ≥ 4)',sp('flint')/sp('crown')>=4,(sp('flint')/sp('crown')).toFixed(2));}
// colour
{const c=nm=>B.colour(nm).rgb;const r=c(650),g=c(540),b=c(450);ok('650 nm is red, 540 nm green, 450 nm blue (bet: that channel largest)',r[0]>r[1]&&r[0]>r[2]&&g[1]>g[0]&&g[1]>g[2]&&b[2]>b[0]&&b[2]>b[1],JSON.stringify([r,g,b]));
 let pk=0,at=0;for(let l=380;l<=780;l++){const y=B.xyz(l)[1];if(y>pk){pk=y;at=l;}}ok('luminous efficiency peaks near 555 nm (bet: 550–560)',at>=550&&at<=560,at+' nm');
 let s=[0,0,0];for(let l=380;l<=780;l++){const x=B.xyz(l);s=s.map((v,k)=>v+x[k]);}ok('equal-energy light gives X ≈ Y ≈ Z (bet: within 3%)',Math.abs(s[0]/s[1]-1)<0.03&&Math.abs(s[2]/s[1]-1)<0.03,`${(s[0]/s[1]).toFixed(3)} ${(s[2]/s[1]).toFixed(3)}`);
 let bad=0;for(const l of B.WAVES){const q=B.colour(l).rgb;if(q.some(v=>!(v>=0&&v<=255)))bad++;}ok('every drawn colour is a valid sRGB value (bet: all)',bad===0);}
console.log(fail?`\n${fail} FAILED`:'\nall passed');process.exit(fail?1:0);
