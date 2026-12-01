import { WireRouter } from '../geometry/WireRouter';
import { HitTester, type Hit } from './HitTester';
import { createId, type Point, type Wire, type SymbolKind } from '../model/types';
import { ProjectModel } from '../model/ProjectModel';
import { CanvasRenderer } from '../render/CanvasRenderer';
import { PathDrawing } from './PathDrawing';
import { marqueeIds } from '../geometry/SelectionGeometry';
import { SymbolLibrary } from '../symbols/SymbolLibrary';
import { SymbolGeometry } from '../symbols/SymbolGeometry';
import { SymbolPlacement } from './SymbolPlacement';
import {createTable,resizeTable,tableSize} from '../geometry/TableGeometry';
import { shapeBounds, type DragShapeKind } from '../geometry/ShapeDrawingGeometry';
export type Tool = 'select' | 'pan' | 'wire' | 'component' | 'text' | 'table' | 'rectangle' | 'ellipse' | 'triangle' | 'line' | 'polyline' | 'polygon' | 'symbol' | 'junction';
type Drag = { hit: Hit | null; start: Point; prior: Point; screen: Point; moved: boolean; originalRoute: Point[]; groupIds: string[]; marquee: boolean; pan?:boolean; tableDrawing?:boolean; tableResize?:string; extend?:boolean; text?:boolean; drawing?: DragShapeKind };

/** Pointer input: moving components never modifies endpoint IDs; wire routes follow them. */
export class PointerController {
  public tool: Tool = 'select';
  public symbol: SymbolKind = 'resistor';
  public snap = true;
  public tableRows=3;
  public tableColumns=3;
  private readonly tester: HitTester;
  private readonly router: WireRouter;
  private readonly paths: PathDrawing;
  private readonly placement:SymbolPlacement;
  private drag: Drag | null = null;
  private pending: string | null = null;
  public constructor(private readonly canvas: HTMLCanvasElement, private readonly model: ProjectModel, private readonly renderer: CanvasRenderer, private readonly commit: () => void, private readonly editAnnotation:(point:Point,id?:string)=>void,private readonly editCell:(id:string,index:number)=>void,private readonly tableCreated:()=>void) {
    this.tester=new HitTester(model);this.router=new WireRouter(model);
    this.paths=new PathDrawing(model,commit);
    this.placement=new SymbolPlacement(model);
    canvas.addEventListener('pointerdown',event=>this.down(event));
    canvas.addEventListener('pointermove',event=>this.move(event));
    canvas.addEventListener('pointerup',event=>this.up(event));
    canvas.addEventListener('pointercancel',()=>this.cancel());
    canvas.addEventListener('dblclick',event=>this.doubleClick(event));
    canvas.addEventListener('auxclick',event=>{if(event.button===1)event.preventDefault();});
    canvas.addEventListener('lostpointercapture',()=>this.endPan());
    canvas.addEventListener('wheel',event=>this.wheel(event),{passive:false});
    window.addEventListener('keydown',event=>this.updateConstraint(event));
    window.addEventListener('keyup',event=>this.updateConstraint(event));
    window.addEventListener('blur',()=>{this.endPan();this.discardShape();});
  }
  public setTool(next: Tool): void {this.discardShape();this.paths.finish();this.tool=next;this.pending=null;this.renderer.invalidate();}
  private pos(event: PointerEvent | MouseEvent | WheelEvent): { screen: Point; world: Point } {
    const rect=this.canvas.getBoundingClientRect();const screen={x:event.clientX-rect.left,y:event.clientY-rect.top};
    return {screen,world:this.renderer.toWorld(screen.x,screen.y)};
  }
  private grid(point: Point): Point {return this.snap?{x:Math.round(point.x/10)*10,y:Math.round(point.y/10)*10}:point;}
  private down(event: PointerEvent): void {
    if (event.button!==0 && event.button!==1) return;
    if (event.button===0) this.canvas.focus();
    if(event.button===1)event.preventDefault();
    const {screen,world}=this.pos(event);
    const hit=(this.tool==='select'?(this.tester.annotationAt(world)??this.tester.tableAt(world)):null)??this.tester.at(world,11/this.renderer.zoom);
    this.drag={hit,start:world,prior:world,screen,moved:false,originalRoute:[],groupIds:[],marquee:false};
    this.canvas.setPointerCapture(event.pointerId);
    if (event.button===1||this.tool==='pan') {
      event.preventDefault();this.drag.pan=true;this.canvas.style.cursor='grabbing';return;
    }
    if(this.tool==='table'){this.drag.tableDrawing=true;this.renderer.marquee={start:world,end:world};this.renderer.invalidate();return;}
    if(this.tool==='select'&&this.beginTableResize(world))return;
    if (this.tool==='wire') {this.wireClick(world,hit);this.drag=null;return;}
    if (this.tool==='junction') {this.joinAt(world,hit);this.drag=null;return;}
    if (this.tool==='component') {this.model.addComponent(this.grid(world));this.commit();this.drag=null;return;}
    if (this.tool==='text') {
      event.preventDefault();
      this.drag.text=true;
      return;
    }
    if (this.tool==='symbol') {
      const count=this.model.project.symbols.filter(item=>item.kind===this.symbol).length+1;
      const item={id:createId(),kind:this.symbol,...this.grid(world),scale:1,rotation:0,color:this.renderer.dark?'#e1e9f2':'#162638',
        label:new SymbolLibrary().labelFor(this.symbol,count),value:'',terminals:SymbolGeometry.createTerminals(this.symbol)};
      this.model.project.symbols.push(item);
      this.placement.place(item,world,12/this.renderer.zoom);
      this.model.selection={kind:'symbol',id:item.id};
      this.model.changed();this.commit();this.drag=null;return;
    }
    if (this.tool==='polyline'||this.tool==='polygon') {
      this.paths.vertex(this.tool,this.grid(world));this.drag=null;return;
    }
    if (this.tool==='rectangle'||this.tool==='ellipse'||this.tool==='triangle'||this.tool==='line') {this.startShape(world,this.tool);return;}
    const wire=hit?.kind==='segment'?this.model.project.wires.find(item=>item.id===hit.id):undefined;
    if (wire&&this.drag)this.drag.originalRoute=this.router.path(wire);
    this.beginSelection(hit,event.shiftKey,world);
  }
  private beginTableResize(world:Point):boolean {
    const selection=this.model.selection;
    const table=selection?.kind==='table'?this.model.project.tables?.find(item=>item.id===selection.id):undefined;
    if(!table||!this.drag)return false;
    const size=tableSize(table),radius=10/this.renderer.zoom;
    if(Math.abs(world.x-table.x-size.width)>radius||Math.abs(world.y-table.y-size.height)>radius)return false;
    this.drag.tableResize=table.id;return true;
  }
  private updateTableResize(id:string,world:Point):void {
    const table=this.model.project.tables?.find(item=>item.id===id);
    if(!table)return;
    resizeTable(table,world.x-table.x,world.y-table.y);this.model.changed();
  }
  private finishTable(start:Point,end:Point,moved:boolean):void {
    const a=this.grid(start),b=this.grid(end);
    const point=moved?{x:Math.min(a.x,b.x),y:Math.min(a.y,b.y)}:a;
    const table=createTable(point,this.tableRows,this.tableColumns,moved?Math.abs(b.x-a.x):undefined,moved?Math.abs(b.y-a.y):undefined);
    (this.model.project.tables??=[]).push(table);
    this.model.selection={kind:'table',id:table.id,index:0};
    this.renderer.marquee=null;this.commit();this.tableCreated();
  }
  /** Empty-space drag begins a marquee; Shift-click extends the object set. */
  private beginSelection(hit:Hit|null,extend:boolean,point:Point):void {
    const drag=this.drag;
    if(!drag)return;
    const old=this.model.selectedIds();
    if(this.tool==='select'&&!hit) {
      drag.marquee=true;drag.extend=extend;drag.groupIds=extend?old:[];
      this.renderer.marquee={start:point,end:point};
      this.model.selectObjects(extend?old:[]);
      return;
    }
    const id=hit?.id;
    const members=id?this.model.groupMembers(id):[];
    if(id&&extend&&this.model.kindOf(id)){
      drag.extend=true;
      this.model.selectObjects(old.includes(id)?old.filter(value=>!members.includes(value)):[...old,...members]);
      drag.groupIds=this.model.selectedIds();return;
    }
    if(id&&old.includes(id)&&old.length>1){drag.groupIds=old;return;}
    if(members.length>1){this.model.selectObjects(members);drag.groupIds=members;return;}
    const kind=hit?.kind==='segment'?'wire':hit?.kind==='pin'?'anchor':hit?.kind;
    this.model.selection=hit&&kind?(hit.index===undefined?{kind,id:hit.id}:{kind,id:hit.id,index:hit.index}):null;
    this.model.changed();
  }
  private startShape(point:Point, kind:DragShapeKind): void {
    const p=this.grid(point);
    const item={id:createId(),kind,x:p.x,y:p.y,width:1,height:1,color:'#263348',fill:'transparent',stroke:2,dash:'solid' as const};
    this.model.project.shapes.push(item);this.model.selection={kind:'shape',id:item.id};
    if (this.drag)Object.assign(this.drag,{hit:{kind:'shape',id:item.id},drawing:kind});
    this.model.changed();
  }
  private resizeShape(drag:Drag,world:Point,constrain:boolean):void {
    const shape=this.model.project.shapes.find(item=>item.id===drag.hit?.id);
    if(!shape||!drag.drawing)return;
    Object.assign(shape,shapeBounds(drag.drawing,this.grid(drag.start),world,constrain));
    this.model.changed();
  }
  private updateConstraint(event:KeyboardEvent):void {
    const drag=this.drag;
    if(event.key!=='Shift'||!drag?.drawing||!drag.moved)return;
    this.resizeShape(drag,drag.prior,event.shiftKey);
  }
  private discardShape():void {
    const drag=this.drag;
    if(!drag?.drawing)return;
    this.drag=null;
    this.model.project.shapes=this.model.project.shapes.filter(shape=>shape.id!==drag.hit?.id);
    this.model.selection=null;
    this.model.changed();
  }
  private wireClick(point:Point,hit:Hit|null):void {
    const end=hit?.kind==='pin'||hit?.kind==='anchor'?hit.id:this.model.createAnchor(this.grid(point)).id;
    if (!this.pending) {this.pending=end;this.model.changed();return;}
    this.model.addWire(this.pending,end);this.pending=null;this.commit();
  }
  private joinAt(point:Point,hit:Hit|null):void {
    if (hit?.kind!=='segment') return;
    const wire=this.model.project.wires.find(item=>item.id===hit.id);
    if (!wire) return;
    const nearest=this.router.nearestSegment(wire,point);
    if (!nearest) return;
    const other=this.model.project.wires
      .filter(item=>item.id!==wire.id)
      .map(item=>({wire:item,location:this.router.intersection(wire,item,nearest.point)}))
      .find(item=>item.location!==null);
    const joined=other?.location
      ? this.router.join(wire,other.wire,other.location)
      : this.router.split(wire,nearest.point);
    if (joined) this.commit();
  }
  private move(event:PointerEvent):void {
    const drag=this.drag;
    if (!drag) return;
    const {screen,world}=this.pos(event);const dx=world.x-drag.prior.x;const dy=world.y-drag.prior.y;
    drag.moved=drag.moved||Math.hypot(screen.x-drag.screen.x,screen.y-drag.screen.y)>2;
    if (event.buttons===0) return;
    if (drag.pan) {this.renderer.offset.x+=screen.x-drag.screen.x;this.renderer.offset.y+=screen.y-drag.screen.y;drag.screen=screen;drag.prior=world;this.renderer.invalidate();return;}
    if(drag.tableDrawing){this.renderer.marquee={start:drag.start,end:world};this.renderer.invalidate();return;}
    if(drag.tableResize){this.updateTableResize(drag.tableResize,world);return;}
    if(drag.text)return;
    if(drag.drawing) {this.resizeShape(drag,world,event.shiftKey);drag.prior=world;return;}
    if(drag.marquee) {this.renderer.marquee={start:drag.start,end:world};this.renderer.invalidate();return;}
    if(drag.groupIds.length>1) {
      this.moveGroup(drag.groupIds,dx,dy);
      drag.prior=world;drag.screen=screen;this.model.changed();return;
    }
    let hit=drag.hit;
    if (!hit) return;
    if (hit.kind==='pin' && drag.moved) hit=this.pullPin(hit,drag);
    const c=this.model.component(hit.id);
    if (hit.kind==='component' && c) {c.x+=dx;c.y+=dy;}
    const free=this.model.project.anchors.find(item=>item.id===hit.id);
    if ((hit.kind==='anchor'||hit.kind==='pin') && free) {free.x+=dx;free.y+=dy;}
    const wire=this.model.project.wires.find(item=>item.id===hit.id);
    if (hit.kind==='waypoint' && wire && hit.index!==undefined) this.shiftPoint(wire,hit.index,dx,dy);
    if (hit.kind==='segment' && wire) this.slideSegment(wire,hit.index??0,drag,world);
    const table=this.model.project.tables?.find(item=>item.id===hit.id);
    if(hit.kind==='table'&&table){table.x+=dx;table.y+=dy;}
    const annotation=this.model.project.annotations.find(item=>item.id===hit.id);
    if (hit.kind==='annotation'&&annotation) {annotation.x+=dx;annotation.y+=dy;}
    const symbol=this.model.project.symbols.find(item=>item.id===hit.id);
    if (hit.kind==='symbol'&&symbol) {symbol.x+=dx;symbol.y+=dy;}
    const shape=this.model.project.shapes.find(item=>item.id===hit.id);
    if (hit.kind==='shape'&&shape) {
      shape.x+=dx;shape.y+=dy;
      shape.points?.forEach(point=>{point.x+=dx;point.y+=dy;});
    }
    drag.prior=world;drag.screen=screen;this.model.changed();
  }
  private moveGroup(ids:readonly string[],dx:number,dy:number):void {this.model.moveObjects(ids,dx,dy);}
  private slideSegment(wire:Wire,index:number,drag:Drag,world:Point):void {
    const a=drag.originalRoute[index];
    const b=drag.originalRoute[index+1];
    if (!a || !b) return;
    const horizontal=Math.abs(a.y-b.y)<.01;
    const delta=horizontal?world.y-drag.start.y:world.x-drag.start.x;
    this.router.slideLeg(wire,index,delta,drag.originalRoute);
  }
  private up(event:PointerEvent):void {
    const drag=this.drag;
    if(drag?.drawing&&!drag.moved)this.discardShape();
    this.drag=null;
    if (this.canvas.hasPointerCapture(event.pointerId))this.canvas.releasePointerCapture(event.pointerId);
    if(drag?.pan){this.canvas.style.cursor='';return;}
    if(drag?.tableDrawing){this.finishTable(drag.start,this.pos(event).world,drag.moved);return;}
    if(drag?.tableResize){this.commit();return;}
    if(drag?.text){this.editAnnotation(this.grid(drag.start),this.tester.annotationAt(drag.start)?.id);return;}
    if(drag?.marquee) {this.completeMarquee(drag,this.pos(event).world);return;}
    if(drag&&!drag.moved&&!drag.extend&&drag.groupIds.length>1&&drag.hit)this.model.selectObjects([drag.hit.id]);
    if (!drag||!drag.moved) return;
    if(drag.groupIds.length>1){this.commit();return;}
    const {world}=this.pos(event);
    if(drag.drawing){this.resizeShape(drag,world,event.shiftKey);this.commit();return;}const target=this.tester.at(world,12/this.renderer.zoom,drag.hit?.id);
    const hit=drag.hit;
    if(hit?.kind==='symbol')this.spliceMovedSymbol(hit.id);
    if (hit?.kind==='anchor' && target?.kind==='segment') this.connectOnCable(hit.id,target.id,world);
    if (hit?.kind==='anchor' && (target?.kind==='pin'||target?.kind==='anchor') && hit.id!==target.id)
      this.model.connectAnchor(hit.id,target.id);
    this.commit();
  }
  private spliceMovedSymbol(id:string):void {
    const symbol=this.model.project.symbols.find(item=>item.id===id);
    if(!symbol)return;
    // Use symbol centre, not mouse release position, to preserve the user's grab offset.
    this.placement.place(symbol,{x:symbol.x,y:symbol.y},12/this.renderer.zoom);
  }
  private completeMarquee(drag:Drag,end:Point):void {
    this.renderer.marquee=null;
    if(!drag.moved){this.model.selectObjects(drag.extend?drag.groupIds:[]);return;}
    this.model.selectObjects([...drag.groupIds,...marqueeIds(this.model,this.router,drag.start,end)]);
  }
  private pullPin(hit:Hit,drag:Drag):Hit {
    const current=this.model.anchor(hit.id);
    if (!current)return hit;
    const free=this.model.createAnchor(current);
    for (const wire of this.model.project.wires) {
      if (wire.from===hit.id)wire.from=free.id;
      if (wire.to===hit.id)wire.to=free.id;
    }
    const moved:Hit={kind:'anchor',id:free.id};drag.hit=moved;
    return moved;
  }
  private shiftPoint(wire:Wire,index:number,dx:number,dy:number):void {
    const point=wire.points[index];if(!point)return;
    point.x+=dx;point.y+=dy;
  }
  /** A dropped loose end creates an explicit junction on a different cable. */
  private connectOnCable(sourceId:string,wireId:string,point:Point):void {
    const wire=this.model.project.wires.find(item=>item.id===wireId);
    if (!wire || wire.from===sourceId || wire.to===sourceId)return;
    const nearest=this.router.nearestSegment(wire,point);
    if (!nearest || nearest.distance>12/this.renderer.zoom)return;
    const junction=this.router.split(wire,nearest.point);
    if (!junction)return;
    this.model.connectAnchor(sourceId,junction);
  }
  private doubleClick(event:MouseEvent):void {
    if (this.paths.isDrawing){this.paths.finish();return;}
    const world=this.pos(event).world;
    const note=this.tool==='select'?this.tester.annotationAt(world):null;
    if(note){this.editAnnotation(world,note.id);return;}
    const table=this.tool==='select'?this.tester.tableAt(world):null;
    if(table){this.editCell(table.id,table.index??0);return;}
    const hit=this.tester.at(world,12/this.renderer.zoom);
    if (hit?.kind!=='segment') return;
    const wire=this.model.project.wires.find(item=>item.id===hit.id);
    if (!wire) return;
    const nearest=this.router.nearestSegment(wire,world);
    if (!nearest) return;
    if (!this.router.addBend(wire,nearest.point))return;
    this.model.selection={kind:'wire',id:wire.id};this.commit();
  }
  private wheel(event:WheelEvent):void {event.preventDefault();const screen=this.pos(event).screen;this.renderer.zoomAt(event.deltaY<0?1.12:1/1.12,screen);}
  public cancelPending():void {this.endPan();this.discardShape();this.paths.cancel();this.pending=null;this.drag=null;this.renderer.marquee=null;this.renderer.invalidate();}
  private endPan():void {if(!this.drag?.pan)return;this.drag=null;this.canvas.style.cursor='';}
  private cancel():void {this.endPan();this.cancelPending();}
}
