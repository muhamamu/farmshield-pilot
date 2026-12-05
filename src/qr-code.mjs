// QR versions 5 and 6, level L. Version 6 interleaves two equal blocks.
const V5={size:37,data:108,ecc:26,blocks:1,alignment:30,maxBytes:106};
const V6={size:41,data:136,ecc:18,blocks:2,alignment:34,maxBytes:134};
const mul=(x,y)=>{let z=0;for(let i=7;i>=0;i--){z=(z<<1)^((z>>>7)*0x11d);if((y>>>i)&1)z^=x;}return z;};
function generator(degree){let p=[1];for(let i=0;i<degree;i++){const next=Array(p.length+1).fill(0);let a=1;for(let j=0;j<i;j++)a=mul(a,2);for(let j=0;j<p.length;j++){next[j]^=mul(p[j],a);next[j+1]^=p[j];}p=next;}return p;}
function errorCorrection(data,degree){const poly=generator(degree),remainder=Array(degree).fill(0);for(const byte of data){const factor=byte^remainder[0];remainder.shift();remainder.push(0);for(let i=0;i<degree;i++)remainder[i]^=mul(poly[degree-1-i],factor);}return remainder;}
function appendBits(bits,value,count){for(let i=count-1;i>=0;i--)bits.push((value>>>i)&1);}
function codewords(bytes,version){const bits=[];appendBits(bits,4,4);appendBits(bits,bytes.length,8);for(const byte of bytes)appendBits(bits,byte,8);const capacity=version.data*8;for(let i=0;i<Math.min(4,capacity-bits.length);i++)bits.push(0);while(bits.length%8)bits.push(0);const data=[];for(let i=0;i<bits.length;i+=8)data.push(bits.slice(i,i+8).reduce((value,bit)=>(value<<1)|bit,0));for(let pad=0;data.length<version.data;pad++)data.push(pad%2?0x11:0xec);const blockSize=version.data/version.blocks,blocks=Array.from({length:version.blocks},(_,i)=>data.slice(i*blockSize,(i+1)*blockSize)),ecc=blocks.map(block=>errorCorrection(block,version.ecc));return [...Array.from({length:blockSize},(_,i)=>blocks.map(block=>block[i])).flat(),...Array.from({length:version.ecc},(_,i)=>ecc.map(block=>block[i])).flat()];}
function bch(value,poly){let v=value;const degree=x=>31-Math.clz32(x);while(degree(v)>=degree(poly))v^=poly<<(degree(v)-degree(poly));return v;}
function matrixFor(bytes,version,mask=0){const SIZE=version.size;const modules=Array.from({length:SIZE},()=>Array(SIZE).fill(null));const set=(x,y,value)=>{if(x>=0&&x<SIZE&&y>=0&&y<SIZE)modules[y][x]=Boolean(value);};
 const finder=(cx,cy)=>{for(let dy=-1;dy<=7;dy++)for(let dx=-1;dx<=7;dx++){const x=cx+dx,y=cy+dy;if(x<0||y<0||x>=SIZE||y>=SIZE)continue;const inside=dx>=0&&dx<=6&&dy>=0&&dy<=6;set(x,y,inside&&(dx===0||dx===6||dy===0||dy===6||(dx>=2&&dx<=4&&dy>=2&&dy<=4)));}};
 finder(0,0);finder(SIZE-7,0);finder(0,SIZE-7);
 for(const cy of [6,version.alignment])for(const cx of [6,version.alignment])if(modules[cy][cx]===null)for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(cx+dx,cy+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1);
 for(let i=8;i<SIZE-8;i++){if(modules[6][i]===null)set(i,6,i%2===0);if(modules[i][6]===null)set(6,i,i%2===0);}
 // Reserve both format-information tracks before placing data.
 for(let i=0;i<15;i++){if(i<6)set(8,i,false);else if(i<8)set(8,i+1,false);else if(i===8)set(7,8,false);else set(14-i,8,false);if(i<8)set(SIZE-1-i,8,false);else set(8,SIZE-15+i,false);}set(8,SIZE-8,true);
 const data=bytes.flatMap(byte=>Array.from({length:8},(_,i)=>(byte>>(7-i))&1));let bit=0,up=true;
 for(let right=SIZE-1;right>=1;right-=2){if(right===6)right--;for(let vert=0;vert<SIZE;vert++){const y=up?SIZE-1-vert:vert;for(let offset=0;offset<2;offset++){const x=right-offset;if(modules[y][x]!==null)continue;let value=bit<data.length?data[bit++]:0;if((x+y)%2===0)value^=1;set(x,y,value);}}up=!up;}
 const formatData=(1<<3)|mask,format=(formatData<<10)|bch(formatData<<10,0x537),encoded=format^0x5412;for(let i=0;i<15;i++){const value=((encoded>>i)&1)!==0;if(i<6)set(8,i,value);else if(i<8)set(8,i+1,value);else if(i===8)set(7,8,value);else set(14-i,8,value);if(i<8)set(SIZE-1-i,8,value);else set(8,SIZE-15+i,value);}set(8,SIZE-8,true);
 return modules.map(row=>row.map(value=>Boolean(value)));
}
export function qrCodeMatrix(text){if(typeof text!=='string'||!/^https?:\/\//.test(text))throw Error('A verification link is required.');const bytes=[...new TextEncoder().encode(text)],version=bytes.length<=V5.maxBytes?V5:V6;if(bytes.length>version.maxBytes)throw Error('The verification link is too long for a QR code.');return matrixFor(codewords(bytes,version),version);}
export function qrCodeSvg(text){const matrix=qrCodeMatrix(text),SIZE=matrix.length,quiet=4,cells=[];for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++)if(matrix[y][x])cells.push(`M${x+quiet} ${y+quiet}h1v1h-1z`);const view=SIZE+quiet*2;return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${view} ${view}" shape-rendering="crispEdges" role="img" aria-label="QR code for FarmShield verification link"><rect width="100%" height="100%" fill="#fff"/><path d="${cells.join('')}" fill="#173c29"/></svg>`;}
export function optionalQrCodeSvg(text){try{return qrCodeSvg(text);}catch{return null;}}
