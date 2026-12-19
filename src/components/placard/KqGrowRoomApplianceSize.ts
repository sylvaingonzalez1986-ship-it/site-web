/** Visual envelopes in metres, including the stand for free-standing instruments.
 * The simulation reserves one floor cell per unit. The largest air handler,
 * mobile cart and workbench have compact versions to stay inside that cell.
 */
export function getGrowRoomApplianceSize(code: string) {
  switch (code) {
    case "SIM-CLIMATE-UNIT-01": return { width: .366, depth: .272, height: .618 };
    case "SIM-CLIMATE-UNIT-02": return { width: .535, depth: .420, height: .792 };
    case "SIM-CLIMATE-UNIT-03": return { width: .94, depth: .72, height: 1.18 };
    case "SIM-CONTROL-UNIT-01": return { width: .24, depth: .21, height: .87 };
    case "SIM-CONTROL-UNIT-02": return { width: .32, depth: .26, height: 1.01 };
    case "SIM-CONTROL-UNIT-03": return { width: .38, depth: .30, height: 1.14 };
    case "SIM-LOGISTICS-01": return { width: .96, depth: .56, height: .96 };
    case "SIM-LOGISTICS-02": return { width: .46, depth: .43, height: 1.02 };
    case "SIM-LOGISTICS-03": return { width: .97, depth: .55, height: .86 };
    case "TCO-11L": return { width: .334, depth: .37, height: .36 };
    default: return { width: .4, depth: .32, height: .58 };
  }
}
