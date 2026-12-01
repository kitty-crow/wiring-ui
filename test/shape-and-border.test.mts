import {expect,test} from 'bun:test';
import {shapeBounds} from '../src/geometry/ShapeDrawingGeometry';
import {wireOuterWidth,strokeWire} from '../src/render/WireStroke';
import {ProjectCodec} from '../src/io/ProjectCodec';
import {DemoProject} from '../src/model/DemoProject';
import {ProjectModel} from '../src/model/ProjectModel';

test('Shift constrains dimensions in all four drag quadrants',()=>{
  const start={x:100,y:100};
  for(const dx of [-30,30])for(const dy of [-80,80]){
    for(const kind of ['rectangle','ellipse','triangle'] as const){
      const b=shapeBounds(kind,start,{x:start.x+dx,y:start.y+dy},true);
      expect(b.height/b.width).toBeCloseTo(kind==='triangle'?Math.sqrt(3)/2:1,10);
      expect(b.x+(dx<0?b.width:0)).toBeCloseTo(start.x);
      expect(b.y+(dy<0?b.height:0)).toBeCloseTo(start.y);
      if(kind==='triangle')expect(Math.hypot(b.width/2,b.height)).toBeCloseTo(b.width,10);
    }
  }
  expect(shapeBounds('ellipse',start,{x:130,y:180},false)).toEqual({x:100,y:100,width:30,height:80});
  expect(shapeBounds('line',start,{x:70,y:180},true)).toEqual({x:100,y:100,width:-30,height:80});
});

test('wire border is optional, independent, and persisted through project codec',()=>{
  const project=new DemoProject().create();
  const wire=project.wires[0]!;
  const codec=new ProjectCodec();
  expect(wireOuterWidth(wire)).toBe(wire.width);
  expect(codec.parse(codec.encode(project)).wires[0]?.borderWidth).toBeUndefined();
  wire.color='#ffffff';wire.borderColor='#000000';wire.borderWidth=1.5;
  expect(wireOuterWidth(wire)).toBe(wire.width+3);
  const strokes:{color:string;width:number}[]=[];
  const ctx={strokeStyle:'',lineWidth:0,stroke(){strokes.push({color:this.strokeStyle,width:this.lineWidth});}};
  strokeWire(ctx as unknown as CanvasRenderingContext2D,wire);
  expect(strokes).toEqual([{color:'#000000',width:wire.width+3},{color:'#ffffff',width:wire.width}]);
  project.shapes.push({id:'triangle-test',kind:'triangle',x:0,y:0,width:20,height:10*Math.sqrt(3),color:'#000000',fill:'transparent',stroke:2,dash:'solid'});
  const loaded=codec.parse(codec.encode(project));
  expect(loaded.wires[0]).toMatchObject({borderColor:'#000000',borderWidth:1.5});
  expect(loaded.shapes.at(-1)?.kind).toBe('triangle');
  const model=new ProjectModel(loaded,()=>{});
  expect(model.project.wires[0]?.borderWidth).toBe(1.5);
  wire.borderWidth=-1;
  expect(()=>codec.parse(codec.encode(project))).toThrow();
});
