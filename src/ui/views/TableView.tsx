import type {DrawingTable,CellEdge} from '../../model/types';
import {cellPosition,tableSize} from '../../geometry/TableGeometry';
import {mergeCandidate,spanAt} from '../../geometry/TableMerges';

function borderVisible(table:DrawingTable,row:number,column:number,edge:CellEdge):boolean {
  const span=spanAt(table,row,column),horizontal=edge==='top'||edge==='bottom';
  const count=horizontal?span.columnSpan:span.rowSpan;
  return Array.from({length:count},(_,i)=>{
    const r=span.row+(horizontal?(edge==='bottom'?span.rowSpan-1:0):i);
    const c=span.column+(horizontal?i:(edge==='right'?span.columnSpan-1:0));
    return table.cells[r]?.[c]?.borders[edge]??false;
  }).every(Boolean);
}
function Field({label,name,value,type='number'}:{label:string;name:string;value:string|number;type?:string}){
  return <label className="field"><span>{label}</span><input data-table-key={name} type={type} defaultValue={value}/></label>;
}
export function TableView({table,index}:{table:DrawingTable;index:number}){
  const {row,column}=cellPosition(table,index),size=tableSize(table);
  const cell=table.cells[row]?.[column];
  const span=spanAt(table,row,column);
  return <>
    <div className="panel-title">Table</div>
    <div className="section-heading table-cell-heading">Cell {row+1}, {column+1} formatting</div>
    {span.rowSpan>1||span.columnSpan>1?<p className="help">Merged cell: {span.rowSpan} rows × {span.columnSpan} columns</p>:null}
    {cell&&<>
      <div className="table-cell-colours">
        <Field label="Text colour" name="color" value={cell.color} type="color"/>
        <Field label="Background colour" name="fill" value={cell.fill} type="color"/>
      </div>
      <label className="field"><span>Horizontal alignment</span><select data-table-key="align" defaultValue={cell.align??'left'}><option value="left">Left</option><option value="center">Centre</option><option value="right">Right</option></select></label>
      <label className="field"><span>Vertical alignment</span><select data-table-key="verticalAlign" defaultValue={cell.verticalAlign??'top'}><option value="top">Top</option><option value="middle">Middle</option><option value="bottom">Bottom</option></select></label>
      <label className="field table-border-field"><span>Bold text</span><input type="checkbox" data-table-key="bold" defaultChecked={cell.bold}/></label>
      <label className="field"><span>Cell text</span><textarea data-table-key="text" rows={3} maxLength={20000} defaultValue={cell.text}/></label>
      <div className="section-heading">Cell borders</div>
      <div className="table-cell-borders">
      {(['top','right','bottom','left'] as CellEdge[]).map(edge=><label className="field table-border-field" key={edge}><span>{edge}</span><input type="checkbox" data-table-key={edge} defaultChecked={borderVisible(table,row,column,edge)}/></label>)}
      </div>
    </>}
    <div className="section-heading">Table settings</div>
    <p className="help">Drag table to move; drag the blue bottom-right handle to resize. Double-click a cell to type. Right-click a divider to merge cells or hide/show the line.</p>
    <Field label="Rows" name="rows" value={table.rows.length}/>
    <Field label="Columns" name="columns" value={table.columns.length}/>
    <Field label="Width" name="width" value={Math.round(size.width*100)/100}/>
    <Field label="Height" name="height" value={Math.round(size.height*100)/100}/>
    <Field label="Font size" name="fontSize" value={table.fontSize}/>
    <Field label="Grid colour" name="lineColor" value={table.lineColor} type="color"/>
    <Field label="Grid thickness" name="lineWidth" value={table.lineWidth}/>
    <button className="wide" data-table-action="autofit">Auto-fit contents</button>
    <button className="wide" data-table-action="show-grid">Show all borders</button>
    <button className="wide" data-table-action="hide-grid">Hide all borders</button>
    <div className="section-heading">Cell structure</div>
    <button className="wide" data-table-action="merge-right" disabled={!mergeCandidate(table,row,column,'right')}>Merge with cell to right</button>
    <button className="wide" data-table-action="merge-down" disabled={!mergeCandidate(table,row,column,'bottom')}>Merge with cell below</button>
    <button className="wide" data-table-action="split-cell" disabled={span.rowSpan===1&&span.columnSpan===1}>Split merged cell</button>
    <Field label="Selected row" name="row" value={row+1}/>
    <Field label="Selected column" name="column" value={column+1}/>
    <Field label="Row height" name="rowHeight" value={table.rows[row]??32}/>
    <Field label="Column width" name="columnWidth" value={table.columns[column]??100}/>
    <button className="wide" data-table-action="insert-row">Insert row after</button>
    <button className="wide" data-table-action="remove-row">Remove selected row</button>
    <button className="wide" data-table-action="insert-column">Insert column after</button>
    <button className="wide" data-table-action="remove-column">Remove selected column</button>
    <div className="property-actions"><button data-action="duplicate">Duplicate</button><button data-action="delete" className="danger">Delete</button></div>
  </>;
}
