import {expect,test} from 'bun:test';
import {createTable,cellRect,changeAxis} from '../src/geometry/TableGeometry';
import {cellTextLayout} from '../src/geometry/TableTextLayout';
import {mergeCells} from '../src/geometry/TableMerges';
import {DemoProject} from '../src/model/DemoProject';
import {ProjectCodec} from '../src/io/ProjectCodec';

test('text alignment changes the actual canvas text origin, including multiline and merged cells',()=>{
  const table=createTable({x:10,y:20},2,2,200,100);
  const cell=table.cells[0]![0]!;
  cell.text='A\nB';cell.align='center';cell.verticalAlign='middle';
  let layout=cellTextLayout(cell,cellRect(table,0,0),10);
  expect(layout.x).toBe(60);expect(layout.y).toBeCloseTo(31.5);
  expect(layout.align).toBe('center');
  cell.align='right';cell.verticalAlign='bottom';
  layout=cellTextLayout(cell,cellRect(table,0,0),10);
  expect(layout.x).toBe(104);expect(layout.y).toBe(37);
  mergeCells(table,0,0,'right');
  layout=cellTextLayout(cell,cellRect(table,0,1),10);
  expect(layout.x).toBe(204);expect(layout.align).toBe('right');
  expect(table.cells[1]?.[0]?.align).toBe('left');
});
test('cell formatting persists and merged owner removal retains alignment',()=>{
  const p=new DemoProject().create(),t=createTable({x:0,y:0},2,3);
  p.tables=[t];const cell=t.cells[0]![0]!;
  Object.assign(cell,{text:'Heading',align:'right',verticalAlign:'middle',color:'#ff0000',fill:'#eeeeee'});
  mergeCells(t,0,0,'right');mergeCells(t,0,0,'right');
  changeAxis(t,'column',0,false);
  const codec=new ProjectCodec(),restored=codec.parse(codec.encode(p));
  expect(restored.tables?.[0]?.cells[0]?.[0]).toMatchObject({text:'Heading',align:'right',verticalAlign:'middle',color:'#ff0000',fill:'#eeeeee'});
  const legacy=t.cells[1]![0]!;delete legacy.align;delete legacy.verticalAlign;
  expect(codec.parse(codec.encode(p)).tables?.[0]?.cells[1]?.[0]?.align).toBeUndefined();
  Object.assign(legacy,{align:'invalid'});expect(()=>codec.parse(codec.encode(p))).toThrow('Invalid drawing tables');
});
