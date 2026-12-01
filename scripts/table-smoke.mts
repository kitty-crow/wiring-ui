import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
import type {Project} from '../src/model/types';

const markup=await readFile('dist/index.html','utf8');
const server=Bun.serve({hostname:'127.0.0.1',port:0,fetch:()=>new Response(markup,{headers:{'content-type':'text/html; charset=utf-8'}})});
const browser=await chromium.launch({headless:true});
try{
  const page=await browser.newPage({viewport:{width:1450,height:960},acceptDownloads:true});
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('http://127.0.0.1:'+server.port+'/',{waitUntil:'load'});
  const canvas=page.locator('#editor-canvas');
  await canvas.waitFor({state:'visible'});
  await page.waitForFunction(()=>document.querySelector('#status')?.textContent?.includes('blocks'));
  await page.locator('#snap').uncheck();
  const area=await canvas.boundingBox();if(!area)throw Error('Canvas absent');
  const drag=async(x1:number,y1:number,x2:number,y2:number,button:'left'|'middle'='left')=>{
    await page.mouse.move(area.x+x1,area.y+y1);await page.mouse.down({button});
    await page.mouse.move(area.x+x2,area.y+y2,{steps:8});await page.mouse.up({button});
  };
  const save=async():Promise<Project>=>{
    await canvas.focus();
    const pending=page.waitForEvent('download');
    await page.keyboard.press('Control+s');
    const file=await (await pending).path();if(!file)throw Error('Save failed');
    return JSON.parse(await readFile(file,'utf8'));
  };
  await page.getByRole('button',{name:'Rectangle',exact:true}).click();
  const before=await save();
  await drag(200,220,280,260,'middle');
  const after=await save();
  if(JSON.stringify(before)!==JSON.stringify(after))throw Error('Middle-button pan mutated document');
  if(!(await page.locator('[data-tool="rectangle"]').getAttribute('class'))?.includes('active'))throw Error('Pan switched active tool');
  // Drawing after release confirms left pointer events return to the active tool.
  await drag(400,70,460,105);
  const shapes=(await save()).shapes;
  if(shapes.length!==1||shapes[0]?.kind!=='rectangle')throw Error('Left drag after pan did not draw');
  await page.getByRole('button',{name:'Table',exact:true}).click();
  await page.locator('#table-rows').fill('3');
  await page.locator('#table-columns').fill('4');
  await page.getByRole('button',{name:'Draw table',exact:true}).click();
  await drag(510,140,810,320);
  const first=(await save()).tables?.[0];
  if(!first||first.rows.length!==3||first.columns.length!==4)throw Error('Table placement failed');
  const cellEditor=page.locator('#table-cell-editor');
  await canvas.dblclick({position:{x:540,y:160}});
  await cellEditor.waitFor({state:'visible'});
  await cellEditor.fill('SONAR RS-422');await cellEditor.press('Enter');
  await canvas.dblclick({position:{x:620,y:160}});
  await cellEditor.fill('TxB');await cellEditor.press('Enter');
  let saved=(await save()).tables?.[0];
  if(saved?.cells[0]?.[0]?.text!=='SONAR RS-422'||saved.cells[0]?.[1]?.text!=='TxB')throw Error('Cell text did not persist');
  // Resize with the selected corner handle.
  const oldWidth=saved.columns.reduce((sum,v)=>sum+v,0);
  await drag(810,320,860,350);
  saved=(await save()).tables?.[0];
  if(!saved||saved.columns.reduce((sum,v)=>sum+v,0)<=oldWidth)throw Error('Table corner resize failed');
  await canvas.click({position:{x:540,y:160}});
  await page.locator('#inspector-edge').focus();await page.keyboard.press('Enter');
  await page.locator('[data-table-key="fill"]').waitFor({state:'visible'});
  const field=async(key:string,value:string)=>page.locator('[data-table-key="'+key+'"]').evaluate((input:HTMLInputElement,newValue:string)=>{
    input.value=newValue;input.dispatchEvent(new Event('change',{bubbles:true}));
  },value);
  await field('fill','#ffee00');
  await page.locator('[data-table-key="right"]').evaluate((input:HTMLInputElement)=>{
    input.checked=false;input.dispatchEvent(new Event('change',{bubbles:true}));
  });
  await page.locator('[data-table-action="insert-row"]').evaluate((button:HTMLButtonElement)=>button.click());
  await page.locator('[data-table-action="insert-column"]').evaluate((button:HTMLButtonElement)=>button.click());
  await field('row','2');
  await page.locator('[data-table-action="remove-row"]').evaluate((button:HTMLButtonElement)=>button.click());
  await field('row','1');
  await page.locator('[data-table-action="autofit"]').evaluate((button:HTMLButtonElement)=>button.click());
  saved=(await save()).tables?.[0];
  if(!saved||saved.rows.length!==3||saved.columns.length!==5)throw Error('Row/column editing failed');
  if(saved.cells[0]?.[0]?.text!=='SONAR RS-422'||saved.cells[0]?.[2]?.text!=='TxB')throw Error('Structural changes did not preserve retained cells');
  if(saved?.cells[0]?.[0]?.fill!=='#ffee00'||saved.cells[0]?.[0]?.borders.right!==false||saved.cells[0]?.[1]?.borders.left!==false)throw Error('Cell colours or shared border not persisted');
  if(errors.length)throw Error('Browser runtime errors: '+errors.join('; '));
  console.log('Temporary pan, table creation, inline text, resize, grid editing and auto-fit passed.');
}finally{await browser.close();server.stop(true);}
