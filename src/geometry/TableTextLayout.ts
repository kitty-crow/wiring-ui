import type {TableCell,CellHorizontalAlign} from '../model/types';
export const CELL_TEXT_PADDING=6;
export const CELL_LINE_HEIGHT=1.35;
export function verticalTextOffset(height:number,textHeight:number,alignment:TableCell['verticalAlign'],padding=CELL_TEXT_PADDING):number {
  const free=Math.max(0,height-2*padding-textHeight);
  return padding+(alignment==='bottom'?free:alignment==='middle'?free/2:0);
}
export function cellTextLayout(cell:TableCell,rect:{x:number;y:number;width:number;height:number},fontSize:number):{x:number;y:number;align:CellHorizontalAlign;lines:string[];lineHeight:number} {
  const align=cell.align??'left',lines=cell.text.split('\n'),lineHeight=fontSize*CELL_LINE_HEIGHT;
  const x=rect.x+(align==='center'?rect.width/2:align==='right'?rect.width-CELL_TEXT_PADDING:CELL_TEXT_PADDING);
  const y=rect.y+verticalTextOffset(rect.height,lines.length*lineHeight,cell.verticalAlign);
  return {x,y,align,lines,lineHeight};
}
