/** Portable document schema. Coordinates are world-space CSS pixels. */
export type Point = { x: number; y: number };
export type PinSide = 'left' | 'right';
export type Dash = 'solid' | 'dash' | 'dot' | 'dashdot';
export type ShapeKind = 'rectangle' | 'ellipse' | 'triangle' | 'line' | 'polyline' | 'polygon';
export type SymbolKind = 'ground' | 'vcc' | 'vdd' | 'vss' | 'nc' | 'resistor' | 'capacitor' | 'inductor' | 'diode' | 'led' | 'fuse' | 'switch' | 'testpoint';
export interface Pin { id: string; number: string; label: string; side: PinSide }
export interface Component { id: string; name: string; detail: string; x: number; y: number; width: number; pins: Pin[]; rotation?: 0|90|180|270; mirrorX?: boolean; mirrorY?: boolean }
export interface FreeAnchor extends Point { id: string; kind: 'free' | 'junction' }
/** A wire's endpoints are permanent anchor IDs, even when disconnected from components. */
export interface Wire { id: string; from: string; to: string; points: Point[]; color: string; dash: Dash; width: number; label: string; borderColor?: string; borderWidth?: number }
export interface Annotation { id: string; text: string; x: number; y: number; size: number; font: string; color: string; bold: boolean }
export interface Shape { id: string; kind: ShapeKind; x: number; y: number; width: number; height: number; color: string; fill: string; stroke: number; dash: Dash; points?: Point[] }
export interface SymbolInstance extends Point { id: string; kind: SymbolKind; scale: number; rotation: number; color: string; label: string; value?: string; terminals?: string[] }
/** Embedded rasterised PDF or supplied image. No external resource URLs required. */
export interface Background { data: string; opacity: number; x: number; y: number; width: number; height: number }
export type CellEdge = 'top'|'right'|'bottom'|'left';
export type CellHorizontalAlign = 'left'|'center'|'right';
export type CellVerticalAlign = 'top'|'middle'|'bottom';
export interface TableCell {text:string;fill:string;color:string;bold:boolean;align?:CellHorizontalAlign;verticalAlign?:CellVerticalAlign;borders:Record<CellEdge,boolean>}
export interface CellMerge {row:number;column:number;rowSpan:number;columnSpan:number}
export interface DrawingTable extends Point {id:string;rows:number[];columns:number[];cells:TableCell[][];fontSize:number;lineColor:string;lineWidth:number;merges?:CellMerge[]}
export interface ObjectGroup { id:string; ids:string[] }
export interface Project { version: 1; name: string; width: number; height: number; components: Component[]; anchors: FreeAnchor[]; wires: Wire[]; annotations: Annotation[]; shapes: Shape[]; symbols: SymbolInstance[]; background: Background | null; groups?: ObjectGroup[]; tables?: DrawingTable[] }
export type Selection = { kind: 'component' | 'wire' | 'annotation' | 'shape' | 'waypoint' | 'anchor' | 'symbol' | 'table' | 'all' | 'multi'; id: string; index?: number; ids?: string[] } | null;
export const createId = (): string => {
  const bytes=new Uint8Array(16);crypto.getRandomValues(bytes);
  return 'w'+Array.from(bytes,byte=>byte.toString(16).padStart(2,'0')).join('');
};
export const componentHeight = (item: Component): number => 75 + item.pins.length * 31;
export const pointDistance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
