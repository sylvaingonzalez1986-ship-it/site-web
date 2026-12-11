import type { KqDryerCell } from "@/lib/kq-dryer-plan-placement";
import styles from "./KqWarehousePostHarvest.module.css";

type Project = (x: number, y: number) => { x: number; y: number };
type FlowProps = { fan?: KqDryerCell; extractor?: KqDryerCell; extractorRunning: boolean; cells: KqDryerCell[]; project: Project; markerPrefix: string };
const arrows = [{ x: 2, y: 0 }, { x: -2, y: 0 }, { x: 0, y: 2 }, { x: 0, y: -2 }, { x: 1, y: 1 }, { x: -1, y: -1 }] as const;
const points = (project: Project, x: number, y: number) => {
  const p = project(x, y);
  return `${p.x},${p.y}`;
};

export function KqDryerFluxMarks({ fan, extractor, extractorRunning, cells, project, markerPrefix }: FlowProps) {
  const coverage = new Set(cells.map(cell => `${cell.x}:${cell.y}`));
  const blue = `${markerPrefix}-blue`;
  const violet = `${markerPrefix}-violet`;
  const hub = extractor && project(extractor.x + .5, extractor.y + .5);
  return <g aria-hidden="true" pointerEvents="none">
    <defs>
      <marker id={blue} markerWidth="5" markerHeight="5" viewBox="0 0 5 5" refX="4.25" refY="2.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L5 2.5L0 5Z" className={styles.dryerBrassageHead}/></marker>
      <marker id={violet} markerWidth="5" markerHeight="5" viewBox="0 0 5 5" refX="4.25" refY="2.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L5 2.5L0 5Z" className={styles.dryerExtractionHead}/></marker>
    </defs>
    {!!cells.length && <g data-dryer-flow="brassage">
      {cells.map(({x,y}) => <polygon key={`${x}:${y}`} data-dryer-reach-cell={`${x}:${y}`}
        points={`${points(project,x,y)} ${points(project,x+1,y)} ${points(project,x+1,y+1)} ${points(project,x,y+1)}`}
        className={styles.dryerBrassageCell} strokeWidth=".55"/>)}
      {fan && arrows.filter(delta => coverage.has(`${fan.x + delta.x}:${fan.y + delta.y}`)).map(delta => {
        const x = fan.x + .5, y = fan.y + .5;
        return <path key={`${delta.x}:${delta.y}`} className={styles.dryerBrassageMark}
          d={`M${points(project,x+delta.x*.34,y+delta.y*.34)}L${points(project,x+delta.x*.94,y+delta.y*.94)}`}
          markerEnd={`url(#${blue})`} />;
      })}
    </g>}
    {hub && <g data-dryer-flow="extraction" data-flow-running={extractorRunning}>
      {/* Reminds which appliance exhausts; not a local extraction reach or duct route. */}
      <ellipse cx={hub.x} cy={hub.y} rx="9" ry="5.1" fill={extractorRunning ? "#e1c0ee" : "none"} className={styles.dryerExtractionOutline}
        strokeWidth="1.45" strokeDasharray="2 2" opacity={extractorRunning ? 1 : .65}/>
      {extractorRunning && <path className={styles.dryerExtractionMark} markerEnd={`url(#${violet})`}
        d={`M${hub.x+9},${hub.y+3}q5,-4 5,-9v-10`}/>}
    </g>}
  </g>;
}
