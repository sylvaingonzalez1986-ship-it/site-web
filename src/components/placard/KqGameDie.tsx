import styles from "./KanabQuestDicePrototype.module.css";

const dieKind = (value: number | undefined) => value === 1 ? "danger" : value === 6 ? "spark" : value && value >= 4 ? "success" : value ? "neutral" : undefined;
const DIE_PIP_POSITIONS: Record<number, readonly number[]> = {
  1: [5],
  2: [1, 9],
  3: [1, 5, 9],
  4: [1, 3, 7, 9],
  5: [1, 3, 5, 7, 9],
  6: [1, 3, 4, 6, 7, 9],
};
const DIE_SIDES = ["front", "back", "right", "left", "top", "bottom"] as const;

const getDieFaceValues = (value: number | undefined) => {
  if (!value) return [undefined, 6, 3, 4, 2, 5];
  const opposite = 7 - value;
  const remainingPairs = [[1, 6], [2, 5], [3, 4]].filter((pair) => !pair.includes(value));
  return [value, opposite, remainingPairs[0][0], remainingPairs[0][1], remainingPairs[1][0], remainingPairs[1][1]];
};

export function KqGameDie({ value, index, validated = false }: { value: number | undefined; index: number; validated?: boolean }) {
  const faceValues = getDieFaceValues(value);

  return (
    <span
      className={styles.gameDie}
      data-kind={validated ? dieKind(value) : undefined}
      data-die-index={index + 1}
      aria-hidden="true"
    >
      <span className={styles.dieCube}>
        {DIE_SIDES.map((side, faceIndex) => {
          const faceValue = faceValues[faceIndex];
          const pips = faceValue ? DIE_PIP_POSITIONS[faceValue] ?? [] : [];
          return (
            <span key={side} className={styles.dieFace} data-side={side}>
              {pips.length > 0
                ? pips.map((position) => <i key={position} data-position={position} />)
                : <em className={styles.dieQuestion}>?</em>}
              <span className={styles.dieShine} />
            </span>
          );
        })}
      </span>
    </span>
  );
}
