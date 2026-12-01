import {createId,type Point,type DrawingTable,type TableCell,type CellEdge} from '../model/types';
import {mergeOwners,spanAt,rawBorder,shiftMerges,sameOwner} from './TableMerges';
export const MAX_TABLE_AXIS=100;
export const MIN_CELL_SIZE=16;
const MAX_SIZE=100000;
export const tableCount=(value:number):number=>Math.max(1,Math.min(MAX_TABLE_AXIS,Math.floor(value)||1));
const sum=(values:readonly number[]):number=>values.reduce((total,value)=>total+value,0);
const emptyCell=():TableCell=>({text:'',fill:'#ffffff',color:'#263348',bold:false,align:'left',verticalAlign:'top',borders:{top:true,right:true,bottom:true,left:true}});
export const tableSize=(table:DrawingTable):{width:number;height:number}=>({width:sum(table.columns),height:sum(table.rows)});
export function createTable(point:Point,rows:number,columns:number,width?:number,height?:number):DrawingTable {
  const r=tableCount(rows),c=tableCount(columns);
  const result:DrawingTable={id:createId(),...point,rows:Array.from({length:r},()=>32),columns:Array.from({length:c},()=>100),
    cells:Array.from({length:r},()=>Array.from({length:c},emptyCell)),fontSize:14,lineColor:'#263348',lineWidth:1};
  resizeTable(result,width??c*100,height??r*32);
  return result;
}
function scaleAxis(values:number[],size:number):number[] {
  const target=Math.max(MIN_CELL_SIZE*values.length,Math.min(MAX_SIZE,Number.isFinite(size)?size:sum(values)));
  const available=target-MIN_CELL_SIZE*values.length;
  const extra=sum(values.map(value=>Math.max(0,value-MIN_CELL_SIZE)));
  return values.map(value=>MIN_CELL_SIZE+available*(extra>0?Math.max(0,value-MIN_CELL_SIZE)/extra:1/values.length));
}
export function resizeTable(table:DrawingTable,width:number,height:number):void {
  table.columns=scaleAxis(table.columns,width);table.rows=scaleAxis(table.rows,height);
}
export function cellPosition(table:DrawingTable,index:number):{row:number;column:number} {
  const safe=Math.min(table.rows.length*table.columns.length-1,Math.max(0,Math.floor(index)||0));
  const span=spanAt(table,Math.floor(safe/table.columns.length),safe%table.columns.length);
  return {row:span.row,column:span.column};
}
export function cellRect(table:DrawingTable,row:number,column:number):{x:number;y:number;width:number;height:number} {
  const span=spanAt(table,row,column);
  return {x:table.x+sum(table.columns.slice(0,span.column)),y:table.y+sum(table.rows.slice(0,span.row)),width:sum(table.columns.slice(span.column,span.column+span.columnSpan)),height:sum(table.rows.slice(span.row,span.row+span.rowSpan))};
}
function axisIndex(values:number[],offset:number):number {
  if(offset<0||offset>sum(values))return -1;
  let edge=0;
  for(const [index,size] of values.entries()){edge+=size;if(offset<=edge)return index;}
  return -1;
}
export function cellAt(table:DrawingTable,point:Point):number|null {
  const row=axisIndex(table.rows,point.y-table.y),column=axisIndex(table.columns,point.x-table.x);
  if(row<0||column<0)return null;
  const owner=spanAt(table,row,column);
  return owner.row*table.columns.length+owner.column;
}
export type TableDivider={row:number;column:number;edge:'right'|'bottom';visible:boolean};
/** Find an individual internal grid segment, not an entire row or column. */
export function dividerAt(table:DrawingTable,point:Point,tolerance:number):TableDivider|null {
  const x=point.x-table.x,y=point.y-table.y;
  const row=axisIndex(table.rows,y),column=axisIndex(table.columns,x);
  if(row<0||column<0)return null;
  const owners=mergeOwners(table),c=table.columns.length;
  const candidates: Array<TableDivider&{distance:number}>=[];
  const right=sum(table.columns.slice(0,column+1)),bottom=sum(table.rows.slice(0,row+1));
  for(const [r,k,edge,distance] of [[row,column,'right',Math.abs(x-right)],[row,column-1,'right',Math.abs(x-right+(table.columns[column]??0))],[row,column,'bottom',Math.abs(y-bottom)],[row-1,column,'bottom',Math.abs(y-bottom+(table.rows[row]??0))]] as const){
    const cell=table.cells[r]?.[k];
    const nr=r+(edge==='bottom'?1:0),nc=k+(edge==='right'?1:0);
    if(!cell||nr>=table.rows.length||nc>=c||distance>tolerance||sameOwner(owners,c,r,k,nr,nc))continue;
    candidates.push({row:r,column:k,edge,visible:cell.borders[edge],distance});
  }
  return candidates.sort((a,b)=>a.distance-b.distance)[0]??null;
}
export function setCellBorder(table:DrawingTable,row:number,column:number,edge:CellEdge,visible:boolean):void {
  const span=spanAt(table,row,column);
  const horizontal=edge==='top'||edge==='bottom';
  const count=horizontal?span.columnSpan:span.rowSpan;
  for(let i=0;i<count;i++){
    const r=span.row+(horizontal?(edge==='bottom'?span.rowSpan-1:0):i);
    const c=span.column+(horizontal?i:(edge==='right'?span.columnSpan-1:0));
    rawBorder(table,r,c,edge,visible);
  }
}
function normaliseBorders(table:DrawingTable):void {
  for(const [r,row] of table.cells.entries())for(const [c,cell] of row.entries()){
    const above=table.cells[r-1]?.[c],left=row[c-1];
    if(above)cell.borders.top=above.borders.bottom;
    if(left)cell.borders.left=left.borders.right;
  }
}
export function changeAxis(table:DrawingTable,axis:'row'|'column',index:number,insert:boolean):boolean {
  const sizes=axis==='row'?table.rows:table.columns;
  if(insert&&sizes.length>=MAX_TABLE_AXIS||!insert&&sizes.length<=1)return false;
  const at=Math.max(0,Math.min(sizes.length-(insert?0:1),Math.floor(index)));
  shiftMerges(table,axis,at,insert);
  if(axis==='row')changeRow(table,at,insert);else changeColumn(table,at,insert);
  const size=tableSize(table);resizeTable(table,size.width,size.height);
  normaliseBorders(table);return true;
}
function changeRow(table:DrawingTable,index:number,insert:boolean):void {
  if(insert){table.rows.splice(index,0,32);table.cells.splice(index,0,Array.from({length:table.columns.length},emptyCell));return;}
  table.rows.splice(index,1);table.cells.splice(index,1);
}
function changeColumn(table:DrawingTable,index:number,insert:boolean):void {
  if(insert){table.columns.splice(index,0,100);for(const row of table.cells)row.splice(index,0,emptyCell());return;}
  table.columns.splice(index,1);for(const row of table.cells)row.splice(index,1);
}
export function resizeGrid(table:DrawingTable,rows:number,columns:number):void {
  const r=tableCount(rows),c=tableCount(columns);
  while(table.rows.length<r)changeAxis(table,'row',table.rows.length,true);
  while(table.rows.length>r)changeAxis(table,'row',table.rows.length-1,false);
  while(table.columns.length<c)changeAxis(table,'column',table.columns.length,true);
  while(table.columns.length>c)changeAxis(table,'column',table.columns.length-1,false);
}
export function autoFitTable(table:DrawingTable,measure:(text:string,bold:boolean)=>number):void {
  const widths=table.columns.map(()=>MIN_CELL_SIZE),heights=table.rows.map(()=>MIN_CELL_SIZE);
  const owners=mergeOwners(table);
  for(const [r,row] of table.cells.entries())for(const [c,cell] of row.entries()){
    if(owners.has(r*table.columns.length+c))continue;
    const lines=cell.text.split('\n');
    widths[c]=lines.reduce((max,line)=>Math.max(max,measure(line,cell.bold)+12),widths[c]??MIN_CELL_SIZE);
    heights[r]=Math.max(heights[r]??MIN_CELL_SIZE,lines.length*table.fontSize*1.35+12);
  }
  for(const span of table.merges??[]){
    const cell=table.cells[span.row]?.[span.column];
    if(!cell)continue;
    const lines=cell.text.split('\n');
    const required=lines.reduce((max,line)=>Math.max(max,measure(line,cell.bold)+12),MIN_CELL_SIZE);
    growSpan(widths,span.column,span.columnSpan,required);
    growSpan(heights,span.row,span.rowSpan,lines.length*table.fontSize*1.35+12);
  }
  table.columns=scaleAxis(widths,sum(widths));table.rows=scaleAxis(heights,sum(heights));
}

function growSpan(values:number[],start:number,count:number,required:number):void {
  const extra=Math.max(0,required-sum(values.slice(start,start+count)))/count;
  for(let i=start;i<start+count;i++)values[i]=(values[i]??MIN_CELL_SIZE)+extra;
}
