import type {DrawingTable,CellEdge} from '../model/types';
import {autoFitTable,cellPosition,changeAxis,resizeGrid,resizeTable,setCellBorder,tableSize,MIN_CELL_SIZE} from '../geometry/TableGeometry';
import {mergeCells,splitCell} from '../geometry/TableMerges';
const edges:CellEdge[]=['top','right','bottom','left'];
const number=(raw:string,fallback:number,min:number,max:number):number=>{const value=Number(raw);return Number.isFinite(value)?Math.min(Math.max(min,max),Math.max(min,value)):fallback;};
export class TableInspector {
  public static change(table:DrawingTable,index:number,key:string,target:HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement):number {
    const {row,column}=cellPosition(table,index),size=tableSize(table);
    const value=target.value,cell=table.cells[row]?.[column];
    const checked=target instanceof HTMLInputElement&&target.checked;
    if(key==='rows')resizeGrid(table,Number(value),table.columns.length);
    if(key==='columns')resizeGrid(table,table.rows.length,Number(value));
    if(key==='width')resizeTable(table,number(value,size.width,1,100000),size.height);
    if(key==='height')resizeTable(table,size.width,number(value,size.height,1,100000));
    if(key==='fontSize')table.fontSize=number(value,table.fontSize,4,200);
    if(key==='lineColor')table.lineColor=value;
    if(key==='lineWidth')table.lineWidth=number(value,table.lineWidth,0,20);
    if(key==='rowHeight')table.rows[row]=number(value,table.rows[row]??32,MIN_CELL_SIZE,100000-size.height+(table.rows[row]??32));
    if(key==='columnWidth')table.columns[column]=number(value,table.columns[column]??100,MIN_CELL_SIZE,100000-size.width+(table.columns[column]??100));
    if(key==='text'&&cell)cell.text=value.slice(0,20000);
    if(key==='fill'&&cell)cell.fill=value;
    if(key==='color'&&cell)cell.color=value;
    if(key==='bold'&&cell)cell.bold=checked;
    if(key==='align'&&cell&&(value==='left'||value==='center'||value==='right'))cell.align=value;
    if(key==='verticalAlign'&&cell&&(value==='top'||value==='middle'||value==='bottom'))cell.verticalAlign=value;
    if(edges.includes(key as CellEdge))setCellBorder(table,row,column,key as CellEdge,checked);
    const r=key==='row'?Math.floor(number(value,row+1,1,table.rows.length))-1:Math.min(row,table.rows.length-1);
    const c=key==='column'?Math.floor(number(value,column+1,1,table.columns.length))-1:Math.min(column,table.columns.length-1);
    return r*table.columns.length+c;
  }
  public static action(table:DrawingTable,index:number,action:string):number {
    const {row,column}=cellPosition(table,index);
    if(action==='merge-right'||action==='merge-down')return mergeCells(table,row,column,action==='merge-right'?'right':'bottom')??index;
    if(action==='split-cell')splitCell(table,row,column);
    if(action==='autofit')this.fit(table);
    if(action==='insert-row')changeAxis(table,'row',row+1,true);
    if(action==='remove-row')changeAxis(table,'row',row,false);
    if(action==='insert-column')changeAxis(table,'column',column+1,true);
    if(action==='remove-column')changeAxis(table,'column',column,false);
    if(action==='show-grid'||action==='hide-grid')this.grid(table,action==='show-grid');
    return Math.min(row,table.rows.length-1)*table.columns.length+Math.min(column,table.columns.length-1);
  }
  private static fit(table:DrawingTable):void {
    const ctx=document.createElement('canvas').getContext('2d');
    if(!ctx)return;
    autoFitTable(table,(text,bold)=>{ctx.font=(bold?'bold ':'')+table.fontSize+'px Arial';return ctx.measureText(text).width;});
  }
  private static grid(table:DrawingTable,visible:boolean):void {
    for(const row of table.cells)for(const cell of row)for(const edge of edges)cell.borders[edge]=visible;
  }
}
