import { createId, type Point, type Project } from './types';
import { ProjectModel } from './ProjectModel';

type Items = Pick<Project, 'components' | 'anchors' | 'wires' | 'annotations' | 'shapes' | 'symbols'> & {groups:NonNullable<Project['groups']>;tables:NonNullable<Project['tables']>};
const empty = (): Items => ({ components: [], anchors: [], wires: [], annotations: [], shapes: [], symbols: [], groups:[], tables:[] });
const shifted = (point: Point, distance: number): void => { point.x += distance; point.y += distance; };

/** In-memory drawing clipboard: portable copies have no references to original component IDs. */
export class ClipboardService {
  private clipboard: Items | null = null;
  private copies = 0;
  public constructor(private readonly model: ProjectModel) {}
  public copy(): boolean {
    const selected = this.model.selection;
    if (!selected) return false;
    const project = this.model.project;
    const items = empty();
    const chosen=new Set(this.model.selectedIds());
    items.components=structuredClone(project.components.filter(item=>chosen.has(item.id)));
    items.anchors=structuredClone(project.anchors.filter(item=>chosen.has(item.id)));
    items.annotations=structuredClone(project.annotations.filter(item=>chosen.has(item.id)));
    items.shapes=structuredClone(project.shapes.filter(item=>chosen.has(item.id)));
    items.tables=structuredClone((project.tables??[]).filter(item=>chosen.has(item.id)));
    items.symbols=structuredClone(project.symbols.filter(item=>chosen.has(item.id)));
    const terminals=new Set([...items.components.flatMap(item=>item.pins.map(pin=>pin.id)),...items.symbols.flatMap(item=>item.terminals??[]),...items.anchors.map(item=>item.id)]);
    items.wires=structuredClone(project.wires.filter(wire=>chosen.has(wire.id)||(terminals.has(wire.from)&&terminals.has(wire.to))));
    items.groups=structuredClone((project.groups??[]).filter(group=>group.ids.every(id=>chosen.has(id))));
    const detachedIds=new Map<string,string>();
    for(const wire of items.wires)for(const endpoint of ['from','to'] as const){
      const id=wire[endpoint];
      if(terminals.has(id))continue;
      const point=this.model.anchor(id);
      if(!point)continue;
      const existing=detachedIds.get(id);
      const detached=existing??createId();
      if(!existing)items.anchors.push({id:detached,...point,kind:'free'});
      detachedIds.set(id,detached);wire[endpoint]=detached;
    }
    const count = Object.values(items).reduce((sum, group) => sum + group.length, 0);
    if (count === 0) return false;
    this.clipboard = items;
    this.copies = 0;
    return true;
  }
  public cut(): boolean {
    if (!this.copy()) return false;
    this.model.removeSelected();
    return true;
  }
  public duplicate(): boolean {
    const existing = this.clipboard;
    const count = this.copies;
    if (!this.copy()) return false;
    const made = this.paste();
    this.clipboard = existing;
    this.copies = count;
    return made;
  }
  public paste(): boolean {
    const source = this.clipboard;
    if (!source) return false;
    const data = structuredClone(source);
    const ids = new Map<string, string>();
    const newId = (id: string): string => {
      const old = ids.get(id);
      if (old) return old;
      const generated = createId();
      ids.set(id, generated);
      return generated;
    };
    const distance = 24 * ++this.copies;
    for (const component of data.components) {
      component.id = newId(component.id);
      shifted(component, distance);
      component.pins = component.pins.map(pin => ({ ...pin, id: newId(pin.id) }));
    }
    for (const anchor of data.anchors) { anchor.id = newId(anchor.id); shifted(anchor, distance); }
    for (const wire of data.wires) {
      wire.id = newId(wire.id);
      wire.from = newId(wire.from);
      wire.to = newId(wire.to);
      for (const waypoint of wire.points) shifted(waypoint, distance);
    }
    for (const note of data.annotations) { note.id = newId(note.id); shifted(note, distance); }
    for (const symbol of data.symbols) { symbol.id = newId(symbol.id); shifted(symbol, distance); if(symbol.terminals)symbol.terminals=symbol.terminals.map(newId); }
    for (const shape of data.shapes) { shape.id = newId(shape.id); shifted(shape, distance); shape.points?.forEach(vertex=>shifted(vertex,distance)); }
    for(const table of data.tables){table.id=newId(table.id);shifted(table,distance);}
    const project = this.model.project;
    project.tables=[...(project.tables??[]),...data.tables];
    project.components.push(...data.components);
    project.anchors.push(...data.anchors);
    project.wires.push(...data.wires);
    project.annotations.push(...data.annotations);
    project.shapes.push(...data.shapes);
    project.symbols.push(...data.symbols);
    if(data.groups.length)project.groups=[...(project.groups??[]),...data.groups.map(group=>({id:createId(),ids:group.ids.map(newId)}))];
    const candidates=[...data.components,...data.wires,...data.annotations,...data.shapes,...data.symbols,...data.anchors,...data.tables].map(item=>item.id);
    const singleWire=source.wires.length===1&&!source.components.length&&!source.shapes.length&&!source.annotations.length&&!source.symbols.length&&!source.groups.length&&!source.tables.length;
    this.model.selectObjects(singleWire?data.wires.map(wire=>wire.id):candidates);
    return true;
  }
  public selectAll(): boolean {
    const project = this.model.project;
    const total = project.components.length + project.wires.length + project.anchors.length +
      project.annotations.length + project.shapes.length + project.symbols.length+(project.tables?.length??0);
    if (total === 0) return false;
    this.model.selection = { kind: 'all', id: '*' };
    this.model.changed();
    return true;
  }
  public nudge(dx: number, dy: number): boolean {
    const selection = this.model.selection;
    if (!selection) return false;
    if(selection.kind==='waypoint')return this.nudgeWaypoint(selection.id,selection.index??-1,dx,dy);
    return this.model.moveObjects(this.model.selectedIds(),dx,dy);
  }
  private nudgeWaypoint(id:string,index:number,dx:number,dy:number):boolean {
    const point=this.model.project.wires.find(item=>item.id===id)?.points[index];
    if(!point)return false;
    point.x+=dx;point.y+=dy;this.model.changed();return true;
  }
}
