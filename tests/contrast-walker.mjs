/* The contrast walker, in one place so the audit and the planted-case proof run
   the same code. Three conditions it used to skip are handled here:
   - text inside an element that also has element children (measured per text node)
   - a gradient between the text and its nearest painted background (every stop is
     measured and the worst pair is reported)
   - a colour with alpha below 0.99 (composited over what is behind it) */
export const MEASURE = `(()=>{
 const parse=c=>{const m=String(c).match(/rgba?\\(([\\d.]+),\\s*([\\d.]+),\\s*([\\d.]+)(?:,\\s*([\\d.]+))?\\)/);if(!m)return null;
  return {r:+m[1],g:+m[2],b:+m[3],a:m[4]===undefined?1:+m[4]}};
 const hex=c=>'#'+[c.r,c.g,c.b].map(n=>Math.round(n).toString(16).padStart(2,'0')).join('').toUpperCase();
 const ten=new Set(['#4169F5','#D7FF35','#111111','#FFFFFF','#F7F5F0','#9998A6','#EA87ED','#8EE5F0','#B6F5B9','#F9E99C','#000000']);
 const lum=c=>{const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)};return 0.2126*f(c.r)+0.7152*f(c.g)+0.0722*f(c.b)};
 const over=(fg,bg)=>({r:fg.a*fg.r+(1-fg.a)*bg.r,g:fg.a*fg.g+(1-fg.a)*bg.g,b:fg.a*fg.b+(1-fg.a)*bg.b,a:1});
 const ratio=(a,b)=>{const l1=lum(a),l2=lum(b);return (Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05)};
 let bgFrom='body';
 const bgsOf=el=>{let n=el;const stops=[];
  while(n&&n!==document.documentElement){const st=getComputedStyle(n);
   const bi=st.backgroundImage||'';
   if(bi.includes('gradient')){for(const m of bi.matchAll(/rgba?\\([^)]+\\)/g)){const c=parse(m[0]);if(c)stops.push(c)}}
   const bg=parse(st.backgroundColor);
   if(bg&&bg.a>0.001){bgFrom=(n.className||'').toString().split(' ')[0]||n.tagName;return {base:bg,stops}}
   n=n.parentElement}
  const body=parse(getComputedStyle(document.body).backgroundColor);
  bgFrom='body';return {base:body||{r:255,g:255,b:255,a:1},stops}};
 const off={},fails=[];
 for(const el of document.querySelectorAll('body *')){
  const st=getComputedStyle(el);
  for(const prop of ['color','backgroundColor','borderTopColor','outlineColor']){
   const c=parse(st[prop]);if(!c||c.a<0.99)continue;const h=hex(c);if(ten.has(h))continue;
   const k=h+' '+(el.className&&typeof el.className==='string'?el.className.split(' ')[0]:el.tagName);off[k]=(off[k]||0)+1}
  const own=Array.from(el.childNodes).filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();
  if(!own)continue;
  const fg=parse(st.color);if(!fg)continue;
  const {base,stops}=bgsOf(el);
  let worst=Infinity;
  for(const raw of [base,...stops.filter(x=>x.a>0.02)]){const bg=raw.a<0.99?over(raw,base):raw;worst=Math.min(worst,ratio(over(fg,bg),bg))}
  const px=parseFloat(st.fontSize),bold=Number(st.fontWeight)>=700,large=px>=24||(bold&&px>=18.66);
  if(worst<(large?3:4.5)){
   const bad=(()=>{let w=null;for(const raw of [base,...stops.filter(x=>x.a>0.02)]){const bg=raw.a<0.99?over(raw,base):raw;const r=ratio(over(fg,bg),bg);if(!w||r<w.r)w={r,bg,from:bgFrom}}return w})();
   fails.push({t:own.slice(0,20),cls:(el.className&&typeof el.className==='string'?el.className.split(' ')[0]:el.tagName),
    ratio:Number(worst.toFixed(2)),fg:hex(over(fg,bad.bg)),bg:hex(bad.bg),bgFrom:bad.from})}}
 fails.sort((a,b)=>a.ratio-b.ratio);
 return {off:Object.keys(off).length,offList:Object.keys(off).slice(0,6),fails:fails.length,worst:fails.slice(0,3),all:fails.slice(0,80),classes:[...new Set(fails.map(f=>f.cls))].slice(0,10)}})()`;
