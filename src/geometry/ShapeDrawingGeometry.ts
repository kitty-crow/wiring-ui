import type { Point, ShapeKind } from '../model/types';

export type DragShapeKind = Extract<ShapeKind,'rectangle'|'ellipse'|'triangle'|'line'>;
type Bounds = Point & {width:number;height:number};

/** Size from the initial corner, retaining the drag quadrant and exact proportions. */
export function shapeBounds(kind:DragShapeKind,start:Point,end:Point,constrain:boolean):Bounds {
  const dx=end.x-start.x,dy=end.y-start.y;
  if(kind==='line')return {...start,width:dx,height:dy};
  const ratio=kind==='triangle'?Math.sqrt(3)/2:1;
  const width=constrain?Math.max(Math.abs(dx),Math.abs(dy)/ratio):Math.abs(dx);
  const height=constrain?width*ratio:Math.abs(dy);
  return {x:start.x-(dx<0?width:0),y:start.y-(dy<0?height:0),width,height};
}
