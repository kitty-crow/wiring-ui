import type {DrawingTable,CellMerge,CellEdge,TableCell} from '../model/types';

/** Physical cells remain in the rectangular grid; each logical cell has one top-left owner. */
export function mergeOwners(table:DrawingTable):Map<number,CellMerge> {
  const owners=new Map<number,CellMerge>(),columns=table.columns.length;
  for(const merge of table.merges??[])for(let r=merge.row;r<merge.row+merge.rowSpan;r++)for(let c=merge.column;c<merge.column+merge.columnSpan;c++)owners.set(r*columns+c,merge);
  return owners;
}
export function spanAt(table:DrawingTable,row:number,column:number,owners=mergeOwners(table)):CellMerge {
  return owners.get(row*table.columns.length+column)??{row,column,rowSpan:1,columnSpan:1};
}
export function mergeCandidate(table:DrawingTable,row:number,column:number,edge:CellEdge):CellMerge|null {
  const owners=mergeOwners(table),a=spanAt(table,row,column,owners);
  const r=edge==='top'?a.row-1:edge==='bottom'?a.row+a.rowSpan:a.row;
  const c=edge==='left'?a.column-1:edge==='right'?a.column+a.columnSpan:a.column;
  if(r<0||c<0||r>=table.rows.length||c>=table.columns.length)return null;
  const b=spanAt(table,r,c,owners);
  const horizontal=edge==='left'||edge==='right';
  if(horizontal&&(a.row!==b.row||a.rowSpan!==b.rowSpan))return null;
  if(!horizontal&&(a.column!==b.column||a.columnSpan!==b.columnSpan))return null;
  return {row:Math.min(a.row,b.row),column:Math.min(a.column,b.column),rowSpan:horizontal?a.rowSpan:a.rowSpan+b.rowSpan,columnSpan:horizontal?a.columnSpan+b.columnSpan:a.columnSpan};
}
const contains=(region:CellMerge,row:number,column:number):boolean=>row>=region.row&&row<region.row+region.rowSpan&&column>=region.column&&column<region.column+region.columnSpan;
export function mergeCells(table:DrawingTable,row:number,column:number,edge:CellEdge):number|null {
  const region=mergeCandidate(table,row,column,edge);
  if(!region)return null;
  const cells:TableCell[]=[];
  for(let r=region.row;r<region.row+region.rowSpan;r++)for(let c=region.column;c<region.column+region.columnSpan;c++){
    const cell=table.cells[r]?.[c];
    if(cell)cells.push(cell);
  }
  const first=cells[0];if(!first)return null;
  const text=cells.map(cell=>cell.text).filter(Boolean).join('\n');
  if(text.length>20000)return null;
  for(const cell of cells)cell.text='';
  first.text=text;
  table.merges=[...(table.merges??[]).filter(merge=>!contains(region,merge.row,merge.column)),region];
  return region.row*table.columns.length+region.column;
}
export function rawBorder(table:DrawingTable,row:number,column:number,edge:CellEdge,visible:boolean):void {
  const cell=table.cells[row]?.[column];if(!cell)return;
  cell.borders[edge]=visible;
  const offsets:Record<CellEdge,[number,number,CellEdge]>={top:[-1,0,'bottom'],right:[0,1,'left'],bottom:[1,0,'top'],left:[0,-1,'right']};
  const [dy,dx,other]=offsets[edge];
  const neighbour=table.cells[row+dy]?.[column+dx];
  if(neighbour)neighbour.borders[other]=visible;
}
export function splitCell(table:DrawingTable,row:number,column:number):boolean {
  const span=spanAt(table,row,column);
  if(span.rowSpan===1&&span.columnSpan===1)return false;
  table.merges=(table.merges??[]).filter(item=>item.row!==span.row||item.column!==span.column);
  for(let r=span.row;r<span.row+span.rowSpan;r++)for(let c=span.column;c<span.column+span.columnSpan;c++){
    if(r<span.row+span.rowSpan-1)rawBorder(table,r,c,'bottom',true);
    if(c<span.column+span.columnSpan-1)rawBorder(table,r,c,'right',true);
  }
  return true;
}
/** Update coordinates when grid rows/columns are inserted or removed. Preserve the
 * merged cell's owner when its first physical row or column is removed. */
export function shiftMerges(table:DrawingTable,axis:'row'|'column',index:number,insert:boolean):void {
  const startKey=axis==='row'?'row':'column',spanKey=axis==='row'?'rowSpan':'columnSpan';
  const updated:CellMerge[]=[];
  for(const original of table.merges??[]){
    const merge={...original},start=merge[startKey],length=merge[spanKey],end=start+length;
    if(insert){shiftInsert(merge,startKey,spanKey,index,start,end);updated.push(merge);continue;}
    if(index<start){merge[startKey]--;updated.push(merge);continue;}
    if(index>=end){updated.push(merge);continue;}
    if(length===1)continue;
    if(index===start)transferOwner(table,original,axis);
    merge[spanKey]--;
    if(merge.rowSpan>1||merge.columnSpan>1)updated.push(merge);
  }
  if(table.merges)table.merges=updated;
}
function shiftInsert(merge:CellMerge,startKey:'row'|'column',spanKey:'rowSpan'|'columnSpan',index:number,start:number,end:number):void {
  if(index<=start){merge[startKey]++;return;}
  if(index<end)merge[spanKey]++;
}
function transferOwner(table:DrawingTable,merge:CellMerge,axis:'row'|'column'):void {
  const owner=table.cells[merge.row]?.[merge.column];
  const target=table.cells[merge.row+(axis==='row'?1:0)]?.[merge.column+(axis==='column'?1:0)];
  if(!owner||!target)return;
  Object.assign(target,{text:owner.text,fill:owner.fill,color:owner.color,bold:owner.bold,align:owner.align??'left',verticalAlign:owner.verticalAlign??'top'});
}
/** A seam is internal to one logical cell and must not be rendered. */
export function sameOwner(owners:Map<number,CellMerge>,columns:number,row:number,column:number,otherRow:number,otherColumn:number):boolean {
  if(otherRow<0||otherColumn<0||otherColumn>=columns)return false;
  const owner=owners.get(row*columns+column);
  return Boolean(owner&&owner===owners.get(otherRow*columns+otherColumn));
}
