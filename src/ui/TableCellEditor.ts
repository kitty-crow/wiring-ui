import type {DrawingTable} from '../model/types';
import {ProjectModel} from '../model/ProjectModel';
import {CanvasRenderer} from '../render/CanvasRenderer';
import {cellPosition,cellRect} from '../geometry/TableGeometry';
import {verticalTextOffset,CELL_LINE_HEIGHT} from '../geometry/TableTextLayout';

export class TableCellEditor {
  private active:{id:string;index:number}|null=null;
  public constructor(private readonly field:HTMLTextAreaElement,private readonly canvas:HTMLCanvasElement,
    private readonly model:ProjectModel,private readonly renderer:CanvasRenderer,private readonly record:()=>void){
    field.addEventListener('input',()=>this.alignText());
    field.addEventListener('blur',()=>this.finish(true,false));
    field.addEventListener('keydown',event=>this.keydown(event));
  }
  public open(id:string,index:number):void {
    this.finish(true,false);
    const table=this.model.project.tables?.find(item=>item.id===id);
    if(!table)return;
    const {row,column}=cellPosition(table,index);
    const cell=table.cells[row]?.[column];if(!cell)return;
    this.active={id,index:row*table.columns.length+column};
    this.model.selection={kind:'table',id,index:this.active.index};this.model.changed();
    const rect=cellRect(table,row,column),point=this.renderer.toScreen(rect),zoom=this.renderer.zoom;
    this.field.value=cell.text;this.field.hidden=false;
    const x=Math.max(0,Math.min(point.x,this.canvas.clientWidth-40));
    const y=Math.max(0,Math.min(point.y,this.canvas.clientHeight-24));
    this.field.style.left=x+'px';this.field.style.top=y+'px';
    this.field.style.width=Math.min(Math.max(40,rect.width*zoom),this.canvas.clientWidth-x)+'px';
    this.field.style.height=Math.min(Math.max(24,rect.height*zoom),this.canvas.clientHeight-y)+'px';
    this.field.style.fontSize=Math.max(10,table.fontSize*zoom)+'px';this.field.style.fontWeight=cell.bold?'bold':'normal';
    this.field.style.color=cell.color;this.field.style.backgroundColor=cell.fill;
    this.field.style.textAlign=cell.align??'left';
    this.field.wrap='off';this.alignText();
    this.field.focus({preventScroll:true});this.field.select();
  }
  private alignText():void {
    const active=this.active;
    const table=this.model.project.tables?.find(item=>item.id===active?.id);
    if(!active||!table)return;
    const {row,column}=cellPosition(table,active.index),cell=table.cells[row]?.[column];
    const font=Math.max(10,table.fontSize*this.renderer.zoom);
    const height=this.field.clientHeight;
    const textHeight=this.field.value.split('\n').length*font*CELL_LINE_HEIGHT;
    this.field.style.paddingTop=verticalTextOffset(height,textHeight,cell?.verticalAlign,4)+'px';
  }
  private keydown(event:KeyboardEvent):void {
    if(event.isComposing)return;
    const cancel=event.key==='Escape',save=event.key==='Enter'&&!event.shiftKey;
    if(!cancel&&!save)return;
    event.preventDefault();event.stopPropagation();this.finish(save,true);
  }
  private finish(save:boolean,focus:boolean):void {
    const active=this.active;if(!active)return;
    const value=this.field.value;
    this.active=null;this.field.hidden=true;this.field.value='';this.field.removeAttribute('style');
    const table=this.model.project.tables?.find(item=>item.id===active.id);
    if(save&&table)this.save(table,active.index,value);
    if(focus)this.canvas.focus({preventScroll:true});
  }
  private save(table:DrawingTable,index:number,value:string):void {
    const {row,column}=cellPosition(table,index);
    const cell=table.cells[row]?.[column];
    if(!cell||cell.text===value)return;
    cell.text=value;this.record();
  }
}
