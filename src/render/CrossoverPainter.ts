import type { Crossing } from '../geometry/WireRouter';
import type { Wire } from '../model/types';
import { strokeWire, wireOuterWidth } from './WireStroke';

/** Post-pass bridge painter. A crossing is insulated, never an implicit junction. */
export class CrossoverPainter {
  public draw(ctx:CanvasRenderingContext2D,crossings:readonly Crossing[],wires:readonly Wire[],paper:string):void {
    for(const crossing of crossings){
      const upper=wires.find(wire=>wire.id===crossing.wireId);
      const lower=wires.find(wire=>wire.id===crossing.verticalWireId);
      if(!upper||!lower)continue;
      this.paint(ctx,crossing,upper,lower,paper);
    }
  }
  private paint(ctx:CanvasRenderingContext2D,at:Crossing,upper:Wire,lower:Wire,paper:string):void {
    const radius=9;const direction=at.direction;
    ctx.save();ctx.setLineDash([]);ctx.lineCap='round';
    // Remove the horizontal segment beneath the arch and its intersecting vertical.
    ctx.strokeStyle=paper;ctx.lineWidth=Math.max(wireOuterWidth(upper),wireOuterWidth(lower))+5;
    ctx.beginPath();ctx.moveTo(at.x-radius*direction,at.y);ctx.lineTo(at.x+radius*direction,at.y);ctx.stroke();
    // Preserve the through conductor underneath the insulated bridge.
    const span=Math.max(12,wireOuterWidth(upper)/2+5);
    ctx.beginPath();ctx.moveTo(at.x,at.y-span);ctx.lineTo(at.x,at.y+span);strokeWire(ctx,lower);
    // White halo prevents the crossing being mistaken for an electrical junction in print.
    this.arch(ctx,at,radius);
    ctx.strokeStyle=paper;ctx.lineWidth=wireOuterWidth(upper)+5;ctx.stroke();
    this.arch(ctx,at,radius);
    strokeWire(ctx,upper);
    ctx.restore();
  }
  private arch(ctx:CanvasRenderingContext2D,at:Crossing,radius:number):void {
    const s=at.direction;
    ctx.beginPath();ctx.moveTo(at.x-radius*s,at.y);
    ctx.bezierCurveTo(at.x-radius*s,at.y-13,at.x+radius*s,at.y-13,at.x+radius*s,at.y);
  }
}
