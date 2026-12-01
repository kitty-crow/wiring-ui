import type {DrawingTable,CellEdge} from '../model/types';
import {cellPosition,cellRect,tableSize} from '../geometry/TableGeometry';
export function drawTable(ctx:CanvasRenderingContext2D,table:DrawingTable,selected:boolean,index:number|undefined,zoom:number):void {
  ctx.save();
  ctx.textBaseline='top';ctx.lineWidth=table.lineWidth;ctx.strokeStyle=table.lineColor;
  let y=table.y;
  for(const [r,row] of table.cells.entries()){
    let x=table.x;
    const height=table.rows[r]??0;
    for(const [c,cell] of row.entries()){
      const width=table.columns[c]??0;
      ctx.fillStyle=cell.fill;ctx.fillRect(x,y,width,height);
      ctx.save();ctx.beginPath();ctx.rect(x+2,y+2,Math.max(0,width-4),Math.max(0,height-4));ctx.clip();
      ctx.fillStyle=cell.color;ctx.font=(cell.bold?'bold ':'')+table.fontSize+'px Arial';
      cell.text.split('\n').forEach((line,i)=>ctx.fillText(line,x+6,y+6+i*table.fontSize*1.35));
      ctx.restore();x+=width;
    }
    y+=height;
  }
  if(table.lineWidth>0)drawBorders(ctx,table);
  if(selected){
    const size=tableSize(table);const handle=8/zoom;
    ctx.strokeStyle='#2563eb';ctx.lineWidth=1.5/zoom;ctx.setLineDash([5/zoom,3/zoom]);ctx.strokeRect(table.x,table.y,size.width,size.height);ctx.setLineDash([]);
    ctx.fillStyle='#2563eb';ctx.fillRect(table.x+size.width-handle/2,table.y+size.height-handle/2,handle,handle);
    const cell=cellPosition(table,index??0),rect=cellRect(table,cell.row,cell.column);
    ctx.strokeRect(rect.x+1,rect.y+1,Math.max(0,rect.width-2),Math.max(0,rect.height-2));
  }
  ctx.restore();
}
function drawBorders(ctx:CanvasRenderingContext2D,table:DrawingTable):void {
  const edges:CellEdge[]=['top','right','bottom','left'];
  let y=table.y;
  ctx.beginPath();
  for(const [r,row] of table.cells.entries()){
    let x=table.x;const height=table.rows[r]??0;
    for(const [c,cell] of row.entries()){
      const width=table.columns[c]??0;
      const coords:Record<CellEdge,[number,number,number,number]>={top:[x,y,x+width,y],right:[x+width,y,x+width,y+height],bottom:[x,y+height,x+width,y+height],left:[x,y,x,y+height]};
      for(const edge of edges){
        if(!cell.borders[edge]||edge==='top'&&r>0||edge==='left'&&c>0)continue;
        const [x1,y1,x2,y2]=coords[edge];ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);
      }
      x+=width;
    }
    y+=height;
  }
  ctx.stroke();
}
