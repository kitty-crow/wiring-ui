import type { Wire } from '../model/types';

export function wireOuterWidth(wire:Wire):number {
  return wire.width+2*Math.max(0,wire.borderWidth??0);
}

/** Stroke the existing path twice, keeping the cable's dash pattern on both layers. */
export function strokeWire(ctx:CanvasRenderingContext2D,wire:Wire):void {
  const outer=wireOuterWidth(wire);
  if(outer>wire.width){
    ctx.strokeStyle=wire.borderColor??'#263348';
    ctx.lineWidth=outer;
    ctx.lineCap='round';
    ctx.lineJoin='round';
    ctx.stroke();
  }
  ctx.strokeStyle=wire.color;
  ctx.lineWidth=wire.width;
  ctx.stroke();
}
