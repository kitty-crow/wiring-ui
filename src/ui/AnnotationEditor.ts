import {createId,type Annotation,type Point} from '../model/types';
import {ProjectModel} from '../model/ProjectModel';
import {CanvasRenderer} from '../render/CanvasRenderer';

/** One canvas-local edit session; no placeholder or partial history entry is created. */
export class AnnotationEditor {
  private draft:Annotation|null=null;
  private existing=false;
  public constructor(private readonly field:HTMLTextAreaElement,private readonly canvas:HTMLCanvasElement,
    private readonly model:ProjectModel,private readonly renderer:CanvasRenderer,private readonly commit:()=>void) {
    field.addEventListener('input',()=>this.layout());
    field.addEventListener('blur',()=>this.finish(true,false));
    field.addEventListener('keydown',event=>this.keydown(event));
  }
  public open(point:Point,id?:string):void {
    this.finish(true,false);
    const note=this.model.project.annotations.find(item=>item.id===id);
    this.existing=Boolean(note);
    this.draft=note?{...note}:{id:createId(),text:'',...point,size:16,font:'Arial',
      color:this.renderer.dark?'#e1e9f2':'#182638',bold:false};
    this.model.selection=note?{kind:'annotation',id:note.id}:null;
    this.renderer.editingAnnotationId=note?.id??null;
    this.field.value=this.draft.text;
    this.field.hidden=false;
    this.layout();
    this.model.changed();
    this.field.focus({preventScroll:true});
    this.field.select();
  }
  private layout():void {
    const draft=this.draft;
    if(!draft)return;
    const zoom=this.renderer.zoom;
    const size=Math.max(10,draft.size*zoom);
    const point=this.renderer.toScreen(draft);
    const width=this.canvas.clientWidth,height=this.canvas.clientHeight;
    const desired=Math.max(180,...this.field.value.split('\n').map(line=>line.length*size*.8+20));
    const fieldWidth=Math.min(Math.max(1,width-4),desired);
    this.field.style.fontSize=size+'px';
    this.field.style.fontFamily=draft.font;
    this.field.style.fontWeight=draft.bold?'bold':'normal';
    this.field.style.lineHeight='1.35';
    this.field.style.color=draft.color;
    this.field.style.backgroundColor=this.renderer.dark?'#182333':'#ffffff';
    this.field.style.width=fieldWidth+'px';
    this.field.style.left=Math.max(0,Math.min(point.x-5,width-fieldWidth))+'px';
    this.field.style.height='auto';
    const fieldHeight=Math.min(Math.max(1,height-4),Math.max(size*1.35+8,this.field.scrollHeight+2));
    this.field.style.height=fieldHeight+'px';
    this.field.style.top=Math.max(0,Math.min(point.y-size-3,height-fieldHeight))+'px';
  }
  private keydown(event:KeyboardEvent):void {
    if(event.isComposing)return;
    const cancel=event.key==='Escape';
    const save=event.key==='Enter'&&(!event.shiftKey||event.ctrlKey||event.metaKey);
    if(!cancel&&!save)return;
    event.preventDefault();event.stopPropagation();
    this.finish(save,true);
  }
  private finish(save:boolean,refocus:boolean):void {
    const draft=this.draft;
    if(!draft)return;
    const value=this.field.value;
    const current=this.model.project.annotations.find(item=>item.id===draft.id);
    const existing=this.existing;
    this.draft=null;
    this.renderer.editingAnnotationId=null;
    this.field.hidden=true;
    this.field.value='';
    this.field.removeAttribute('style');
    if(save&&value.trim()&&current&&value!==current.text){
      current.text=value;
      this.model.selection={kind:'annotation',id:current.id};
      this.commit();
    }
    if(save&&value.trim()&&!existing){
      this.model.project.annotations.push({...draft,text:value});
      this.model.selection={kind:'annotation',id:draft.id};
      this.commit();
    }
    this.model.changed();
    if(refocus)this.canvas.focus({preventScroll:true});
  }
}
