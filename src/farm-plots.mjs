import {boundaryAreaHa,boundaryError} from '../shared/farm-boundary.mjs';

function plotArea(value){
 const area=Number(value);
 if(!Number.isFinite(area)||area<=0)throw new Error('Enter a plot area greater than zero.');
 return area;
}

function normalizedPlot(plot){
 if(!plot||typeof plot!=='object'||typeof plot.id!=='string'||!plot.id.trim())throw new Error('Each plot needs an identifier.');
 const name=String(plot.name||'').trim(),crop=String(plot.crop||'').trim();
 if(!name||name.length>60)throw new Error('Plot names must be between 1 and 60 characters.');
 if(!crop||crop.length>60)throw new Error('Crop names must be between 1 and 60 characters.');
 let boundary;
 if(plot.boundary!==undefined){if(boundaryError(plot.boundary)||plot.boundary.some(point=>Math.abs(point[0])>90||Math.abs(point[1])>180))throw new Error('The plot outline is not a valid map boundary.');boundary=plot.boundary;}
 return {id:plot.id,name,crop,areaHa:plotArea(plot.areaHa),...(boundary?{boundary,outlineAreaHa:boundaryAreaHa(boundary)}:{})};
}

function inside(point,polygon){let yes=false;for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){const a=polygon[i],b=polygon[j];if(((a[1]>point[1])!==(b[1]>point[1]))&&(point[0]<(b[0]-a[0])*(point[1]-a[1])/(b[1]-a[1])+a[0]))yes=!yes;}return yes;}
function orient(a,b,c){return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);}
function onSegment(a,b,p){return Math.abs(orient(a,b,p))<1e-10&&p[0]>=Math.min(a[0],b[0])-1e-10&&p[0]<=Math.max(a[0],b[0])+1e-10&&p[1]>=Math.min(a[1],b[1])-1e-10&&p[1]<=Math.max(a[1],b[1])+1e-10;}
function crosses(a,b,c,d){return orient(a,b,c)*orient(a,b,d)<0&&orient(c,d,a)*orient(c,d,b)<0;}
function withinParent(plot,parent){
 if(!Array.isArray(parent)||parent.length<3)return;
 if(plot.boundary.some(point=>!inside(point,parent)&&!parent.some((corner,index)=>onSegment(corner,parent[(index+1)%parent.length],point))))throw new Error('Every plot corner must stay inside the saved farm outline.');
 for(let i=0;i<plot.boundary.length;i++)for(let j=0;j<parent.length;j++)if(crosses(plot.boundary[i],plot.boundary[(i+1)%plot.boundary.length],parent[j],parent[(j+1)%parent.length]))throw new Error('The plot outline crosses the saved farm boundary.');
}
export function saveFarmPlot({plots=[],draft,farmArea,farmBoundary}){
 if(!Array.isArray(plots))throw new Error('Farm plots must be a list.');
 const parentArea=Number(farmArea);
 if(!Number.isFinite(parentArea)||parentArea<=0)throw new Error('The farm needs a valid area before plots can be assigned.');
 const plot=normalizedPlot(draft),existing=plots.map(normalizedPlot);
 if(plot.boundary)withinParent(plot,farmBoundary);
 const otherArea=existing.filter(item=>item.id!==plot.id).reduce((sum,item)=>sum+item.areaHa,0);
 if(otherArea+plot.areaHa>parentArea+1e-6)throw new Error('Plot areas cannot exceed the farm area.');
 return existing.some(item=>item.id===plot.id)?existing.map(item=>item.id===plot.id?plot:item):[...existing,plot];
}

export function withFarmPlotBoundary(farm,plotId,boundary){
 const plots=saveFarmPlot({plots:farm.plots||[],farmArea:farm.size,farmBoundary:farm.boundary,draft:{...((farm.plots||[]).find(plot=>plot.id===plotId)||{}),boundary}});
 return {...farm,plots};
}

export function removeFarmPlot(plots,plotId){
 if(!Array.isArray(plots)||typeof plotId!=='string')return plots;
 return plots.filter(plot=>plot.id!==plotId);
}

export function summarizeFarmPlots(plots,farmArea){
 const totalArea=(Array.isArray(plots)?plots:[]).reduce((sum,plot)=>sum+(Number(plot?.areaHa)||0),0);
 const parentArea=Number(farmArea)||0;
 return {totalArea,remainingArea:Math.max(0,parentArea-totalArea),count:Array.isArray(plots)?plots.length:0};
}

export function validateFarmPlots(plots){
 if(plots===undefined)return;
 if(!Array.isArray(plots))throw new Error('Farm plots must be a list.');
 const ids=new Set();
 for(const plot of plots){
  if(typeof plot?.name!=='string'||typeof plot.crop!=='string'||!Number.isFinite(plot.areaHa))throw new Error('Invalid farm plot details.');
  normalizedPlot(plot);
  if(ids.has(plot.id))throw new Error('Duplicate farm plot identifier.');
  ids.add(plot.id);
 }
}
