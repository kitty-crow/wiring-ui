import type {Point} from '../model/types';
import type {ProjectModel} from '../model/ProjectModel';
import {ComponentGeometry,type Bounds} from './ComponentGeometry';
import {WireRouter} from './WireRouter';
import {tableSize} from './TableGeometry';

function box(points:readonly Point[],padding=0):Bounds {
  return {left:Math.min(...points.map(p=>p.x))-padding,right:Math.max(...points.map(p=>p.x))+padding,
    top:Math.min(...points.map(p=>p.y))-padding,bottom:Math.max(...points.map(p=>p.y))+padding};
}
export function objectBounds(model:ProjectModel,router:WireRouter):Array<{id:string;bounds:Bounds}> {
  const p=model.project;
  return [
    ...(p.tables??[]).map(item=>{const size=tableSize(item);return {id:item.id,bounds:box([item,{x:item.x+size.width,y:item.y+size.height}],item.lineWidth/2)};}),
    ...p.components.map(item=>({id:item.id,bounds:ComponentGeometry.bounds(item)})),
    ...p.shapes.map(item=>({id:item.id,bounds:box([item,{x:item.x+item.width,y:item.y+item.height}],item.stroke/2)})),
    ...p.annotations.map(item=>({id:item.id,bounds:{left:item.x-5,right:item.x+Math.max(1,...item.text.split('\n').map(line=>line.length))*item.size*.75,
      top:item.y-item.size,bottom:item.y+(item.text.split('\n').length-1)*item.size*1.35+item.size*.35}})),
    ...p.symbols.map(item=>({id:item.id,bounds:box([item],42*Math.abs(item.scale))})),
    ...p.anchors.map(item=>({id:item.id,bounds:box([item],6)})),
    ...p.wires.flatMap(item=>{const path=router.path(item);return path.length?[{id:item.id,bounds:box(path,item.width/2+(item.borderWidth??0))}]:[];})
  ];
}
export function marqueeIds(model:ProjectModel,router:WireRouter,start:Point,end:Point):string[] {
  const region=box([start,end]);
  const crossing=end.x<start.x;
  return objectBounds(model,router).filter(({bounds:b})=>crossing?
    b.right>=region.left&&b.left<=region.right&&b.bottom>=region.top&&b.top<=region.bottom:
    b.left>=region.left&&b.right<=region.right&&b.top>=region.top&&b.bottom<=region.bottom).map(item=>item.id);
}
