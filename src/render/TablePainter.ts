import type {DrawingTable,CellEdge} from '../model/types';
import {cellPosition,cellRect,tableSize} from '../geometry/TableGeometry';
import {mergeOwners,sameOwner} from '../geometry/TableMerges';
import {cellTextLayout} from '../geometry/TableTextLayout';
export function drawTable(ctx:CanvasRenderingContext2D,table:DrawingTable,selected:boolean,index:number|undefined,zoom:number):void {
  ctx.save();
  ctx.textBaseline='top';ctx.lineWidth=table.lineWidth;ctx.strokeStyle=table.lineColor;
  const owners=mergeOwners(table),columns=table.columns.length;
  const xs=[table.x],ys=[table.y];
  for(const width of table.columns)xs.push((xs.at(-1)??table.x)+width);
  for(const height of table.rows)ys.push((ys.at(-1)??table.y)+height);
  for(const [r,row] of table.cells.entries())for(const [c,cell] of row.entries()){
    const span=owners.get(r*columns+c);
    if(span&&(span.row!==r||span.column!==c))continue;
    const x=xs[c]??table.x,y=ys[r]??table.y;
    const width=(xs[c+(span?.columnSpan??1)]??x)-x,height=(ys[r+(span?.rowSpan??1)]??y)-y;
    ctx.fillStyle=cell.fill;ctx.fillRect(x,y,width,height);
    ctx.save();ctx.beginPath();ctx.rect(x+2,y+2,Math.max(0,width-4),Math.max(0,height-4));ctx.clip();
    ctx.fillStyle=cell.color;ctx.font=(cell.bold?'bold ':'')+table.fontSize+'px Arial';
    const layout=cellTextLayout(cell,{x,y,width,height},table.fontSize);
    ctx.textAlign=layout.align;
    layout.lines.forEach((line,i)=>ctx.fillText(line,layout.x,layout.y+i*layout.lineHeight));
    ctx.restore();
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
  const owners=mergeOwners(table),columns=table.columns.length;
  let y=table.y;
  ctx.beginPath();
  for(const [r,row] of table.cells.entries()){
    let x=table.x;const height=table.rows[r]??0;
    for(const [c,cell] of row.entries()){
      const width=table.columns[c]??0;
      const coords:Record<CellEdge,[number,number,number,number]>={top:[x,y,x+width,y],right:[x+width,y,x+width,y+height],bottom:[x,y+height,x+width,y+height],left:[x,y,x,y+height]};
      for(const edge of edges){
        if(!cell.borders[edge]||edge==='top'&&r>0||edge==='left'&&c>0)continue;
        if(edge==='right'&&sameOwner(owners,columns,r,c,r,c+1)||edge==='bottom'&&sameOwner(owners,columns,r,c,r+1,c))continue;
        const [x1,y1,x2,y2]=coords[edge];ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);
      }
      x+=width;
    }
    y+=height;
  }
  ctx.stroke();
}
