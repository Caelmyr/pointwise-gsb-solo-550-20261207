const colors={balance:[220,214,192],strong:[226,183,247],amber:[235,178,102],teal:[105,226,208],neutral:[203,216,217]};
export function paint(canvas,frame,legacy=false){
  const ctx=canvas.getContext('2d');ctx.fillStyle='#1d272a';ctx.fillRect(0,0,468,290);
  ctx.textAlign='center';ctx.font='600 17px system-ui';
  ctx.fillStyle='#e6eddf';ctx.fillText(legacy?'Balance exposure':frame?`${frame.key[0].toUpperCase()+frame.key.slice(1)} · ${frame.power} incident`:'Exposure tray',234,31);
  for(let i=0;i<8;i++){
    const x=25+107*(i%4),y=50+105*Math.floor(i/4);
    const count=frame?.raw[i],value=count==null?0:Math.pow(count/frame.power,.56);
    ctx.fillStyle=`rgb(${(colors[frame?.key??'balance']).map(n=>Math.round(19+value*(n-19))).join(',')})`;
    ctx.fillRect(x,y,97,94);ctx.strokeStyle='#82968c';ctx.strokeRect(x+.5,y+.5,96,93);
    ctx.fillStyle=value>.45?'#142426':'#e1e9df';ctx.font='14px system-ui';ctx.fillText(String(i+1),x+48,y+22);
    if(count!=null){ctx.font='700 27px system-ui';ctx.fillText(String(count),x+48,y+61);}
  }
}
